"""Outfits as real overlays: OpenAI dresses the master bunny, then only the pixels that changed become the outfit layer.
Every outfit therefore fits the bunny exactly (around the neck, between the ears, behind the body).
Usage: python3 dress.py [id ...]   (skips edits that exist in raw/, writes raw/dress-{id}.png and raw/shape-{id}.png)"""
import concurrent.futures as cf
import os
import sys
import numpy as np
from PIL import Image, ImageChops, ImageFilter
from openai import edit
from place import CANVAS, on_canvas

MODEL = 'gpt-image-2.6-sunburst'
SIZE = (1024, 1536)
# The whole art canvas, scaled to the edit size with room above and below, so wings and tall hats fit.
SCALE = SIZE[0] / CANVAS[0]
TOP = (SIZE[1] - round(CANVAS[1] * SCALE)) // 2

KEEP = (
    ' Change nothing else: the bunny keeps exactly the same pose, size, position, face, eyes, smile, fur, colours and outline, '
    'pixel for pixel. Same painted picture-book style. Transparent background, no shadow on the ground.'
)
OUTFITS = {
    'scarf': 'Wrap a cozy knitted coral and cream striped scarf snugly around the bunny\'s neck, below the chin, one fringed end hanging down over the chest.',
    'bow': 'Put a big glossy pastel pink satin bow at the base of the bunny\'s right ear (viewer\'s right), the bow about as wide as the ear.',
    'sunhat': 'Put a wide brim straw sun hat with a mint green ribbon on the bunny\'s head, the ears poking up through the hat.',
    'headphones': 'Put pastel lilac over ear headphones on the bunny: the band arches over the top of the head between the ears, one cushion cup on each side of the head.',
    'flower': 'Tuck a big pink cosmos flower with a yellow centre and two leaves at the base of the bunny\'s left ear (viewer\'s left), the flower about as wide as the ear.',
    'glasses': 'Put round thin gold rimmed glasses on the bunny\'s face, the clear lenses around its eyes, the eyes still fully visible through the lenses.',
    'crown': 'Put a golden crown with pink and blue gems on top of the bunny\'s head, filling the space between the ears, about half as wide as the head.',
    'cape': 'Give the bunny a flowing red hero cape tied at the neck with a small gold clasp, the cape spreading out behind the body and peeking out on both sides.',
    'bandana': 'Tie a blue bandana with tiny white polka dots around the bunny\'s neck, below the chin, the triangle hanging over the chest.',
    'beret': 'Put a soft red french beret on the bunny\'s head, tilted to one side, the ears still visible.',
    'party-hat': 'Put a tall cone shaped party hat with bright pink and mint stripes, golden dots and a fluffy white pompom on top of the bunny\'s head, between the ears, as tall as the ears.',
    'sunglasses': 'Put heart shaped pink sunglasses with dark tinted lenses on the bunny\'s eyes.',
    'rain-hat': 'Put a yellow rain sou\'wester hat on the bunny\'s head, the ears poking up through it.',
    'flower-crown': 'Put a flower crown of small pink roses, daisies, blue forget me nots and green leaves on the bunny\'s head, in front of the ears.',
    'snorkel': 'Put a cute diving mask with a turquoise rim over the bunny\'s eyes and an orange snorkel tube rising up on the right side of its head.',
    'unicorn': 'Put a unicorn headband on the bunny\'s head between the ears: a golden spiral horn with a small pastel rainbow mane tuft and two tiny flowers.',
    'wizard': 'Put a tall purple wizard hat with golden stars and a crescent moon on the bunny\'s head, the long ears poking out at the sides of the hat.',
    'astronaut': 'Put a round transparent glass space helmet bubble over the bunny\'s whole head and ears, with a white and grey collar ring at the neck and a small blue light. The glass is clear, the bunny stays fully visible inside.',
    'wings': 'Give the bunny big fluffy white angel wings with soft pastel pink and gold tips, growing from its back and spreading out on both sides behind the body.',
}

NAMES = {
    'scarf': 'scarf', 'bow': 'bow', 'sunhat': 'sun hat', 'headphones': 'headphones', 'flower': 'flower', 'glasses': 'glasses frame',
    'crown': 'crown', 'cape': 'cape', 'bandana': 'bandana', 'beret': 'beret', 'party-hat': 'party hat', 'sunglasses': 'sunglasses',
    'rain-hat': 'rain hat', 'flower-crown': 'flower crown', 'snorkel': 'diving mask rim, strap and snorkel', 'unicorn': 'unicorn headband and horn',
    'wizard': 'wizard hat', 'astronaut': 'helmet collar ring', 'wings': 'wings',
}


def shape_prompt(oid: str) -> str:
    """Second edit: the outfit filled flat magenta gives its exact silhouette, even where it is as pale as the fur."""
    return (
        f'Fill every part of the {NAMES[oid]} with flat solid magenta (#FF00FF), including all its stripes, dots and details, '
        'no shading, no outline left. Keep the bunny and everything else exactly as it is, pixel for pixel. Transparent background.'
    )


def base() -> Image.Image:
    """The master bunny on the art canvas, scaled and padded to the edit size."""
    canvas = on_canvas(Image.open('raw/bunny-master.png').convert('RGBA'))
    img = Image.new('RGBA', SIZE)
    img.alpha_composite(canvas.resize((SIZE[0], round(CANVAS[1] * SCALE)), Image.LANCZOS), (0, TOP))
    return img


def overlay(oid: str) -> Image.Image:
    """Pixels that the dressed bunny changed, back on the full art canvas."""
    before = np.asarray(base(), float)
    dressed = Image.open(f'raw/dress-{oid}.png').convert('RGBA')
    after = np.asarray(dressed, float)
    # White fur the edit painted over the item (a paw on the scarf) belongs to the bunny, so other furs keep their colour.
    rgb = after[..., :3]
    sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1)
    fur = (sat < 0.08) & (rgb @ [0.3, 0.59, 0.11] > 210) & (before[..., 3] > 200)
    # Clear changes (minus repainting specks), plus faint ones inside the magenta silhouette, such as cream on white fur.
    change = np.abs(after - before).max(-1)
    changed = gray((change > 28) & ~fur).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    shape = np.asarray(Image.open(f'raw/shape-{oid}.png').convert('RGB'), float)
    silhouette = gray((shape[..., 0] > 180) & (shape[..., 1] < 110) & (shape[..., 2] > 180)).filter(ImageFilter.MaxFilter(9))
    mask = ImageChops.lighter(changed, ImageChops.multiply(silhouette, gray((change > 8) & ~fur)))
    # Close tiny holes (polka dots, glints) and soften the edge.
    mask = mask.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(1.2))
    dressed.putalpha(ImageChops.multiply(dressed.getchannel('A'), mask))
    return dressed.crop((0, TOP, SIZE[0], TOP + round(CANVAS[1] * SCALE))).resize(CANVAS, Image.LANCZOS)


def gray(flags: np.ndarray) -> Image.Image:
    return Image.fromarray(np.where(flags, 255, 0).astype(np.uint8))


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    base().save('raw/dress-base.png')
    ids = sys.argv[1:] or list(OUTFITS)
    with cf.ThreadPoolExecutor(6) as ex:
        dress = lambda k: edit(OUTFITS[k] + KEEP, ['raw/dress-base.png'], f'raw/dress-{k}.png', MODEL)
        list(ex.map(dress, [k for k in ids if not os.path.exists(f'raw/dress-{k}.png')]))
        shape = lambda k: edit(shape_prompt(k), [f'raw/dress-{k}.png'], f'raw/shape-{k}.png', MODEL)
        list(ex.map(shape, [k for k in ids if not os.path.exists(f'raw/shape-{k}.png')]))
