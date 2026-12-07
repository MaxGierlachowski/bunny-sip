"""Mood faces: masked edits of the master bunny (raw/bunny-master.png), then only the eye and mouth parts are pasted back
onto the master so every mood lines up exactly. Usage: python3 moods.py (skips edits that exist in raw/)."""
import concurrent.futures as cf
import os
from PIL import Image, ImageDraw, ImageFilter
from openai import edit

KEEP = ' Keep the small pink nose, the cheeks, the fur, the outline and everything else exactly as it is. Same style.'
EDITS = {
    'sleepy': 'Make the bunny sleepy: both eyes peacefully closed as soft downward curved lines with little lashes, a tiny relaxed smile.',
    'thirsty2': 'Make the bunny a little thirsty. Keep both eyes the same. Replace the smile with a small round open mouth showing a tiny pink tongue tip.',
    'celebrating2': 'Make the bunny overjoyed: a happy open smile with a little pink tongue, only slightly wider than the current smile.',
    'blink': 'Make the bunny blink happily: both eyes closed as gentle upward curved lines exactly where the eyes are, keep the same small smile.',
}
EYES = [(240, 628, 440, 806), (580, 628, 784, 806)]
MOUTH = [(418, 782, 614, 900)]
# mood: list of (edit, regions) pasted in order onto the master
RECIPES = {
    'sleepy': [('sleepy', EYES + MOUTH)],
    'thirsty': [('thirsty2', MOUTH)],
    'celebrating': [('blink', EYES), ('celebrating2', MOUTH)],
    'blink': [('blink', EYES)],
}


def mask():
    m = Image.new('RGBA', (1024, 1536), (0, 0, 0, 255))
    d = ImageDraw.Draw(m)
    for box in EYES + MOUTH:
        d.ellipse(box, fill=(0, 0, 0, 0))
    m.save('raw/mask-face.png')


def region(boxes, size):
    r = Image.new('L', size, 0)
    d = ImageDraw.Draw(r)
    for box in boxes:
        d.rounded_rectangle(box, 36, fill=255)
    return r.filter(ImageFilter.GaussianBlur(4))


def faces() -> dict[str, Image.Image]:
    master = Image.open('raw/bunny-master.png').convert('RGBA')
    out = {'happy': master}
    for mood, steps in RECIPES.items():
        img = master
        for src, boxes in steps:
            img = Image.composite(Image.open(f'raw/mood-{src}.png').convert('RGBA'), img, region(boxes, master.size))
        out[mood] = img
    return out


if __name__ == '__main__':
    mask()
    todo = [k for k in EDITS if not os.path.exists(f'raw/mood-{k}.png')]
    run = lambda k: edit(EDITS[k], ['raw/bunny-master.png'], f'raw/mood-{k}.png', 'gpt-image-2.6-sunburst', mask='raw/mask-face.png')
    with cf.ThreadPoolExecutor(4) as ex:
        list(ex.map(run, todo))
