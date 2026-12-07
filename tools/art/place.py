"""Where each painted outfit sits on the master bunny (master pixel coordinates, 1024 x 1536)."""
from PIL import Image

# The bunny art canvas: the master is pasted at OFFSET, leaving room for wings, capes and tall hats.
CANVAS = (1280, 1600)
OFFSET = (128, 64)

# id: (centre x, centre y, width, rotation in degrees, layer)
OUTFITS = {
    'scarf': (512, 1180, 680, 0, 'front'),
    'bow': (690, 460, 420, -18, 'front'),
    'sunhat': (512, 440, 780, 0, 'front'),
    'headphones': (512, 450, 960, 0, 'front'),
    'flower': (300, 500, 440, 20, 'front'),
    'glasses': (507, 735, 620, 0, 'front'),
    'crown': (512, 380, 480, 0, 'front'),
    'cape': (512, 1000, 1240, 0, 'back'),
    'bandana': (512, 1120, 600, 0, 'front'),
    'beret': (570, 430, 560, 12, 'front'),
    'party-hat': (512, 260, 470, 0, 'front'),
    'sunglasses': (507, 735, 640, 0, 'front'),
    'rain-hat': (512, 430, 700, 0, 'front'),
    'flower-crown': (512, 470, 700, 0, 'front'),
    'snorkel': (520, 700, 720, 0, 'front'),
    'unicorn': (512, 350, 560, 0, 'front'),
    'wizard': (512, 270, 700, 0, 'front'),
    'astronaut': (512, 540, 1150, 0, 'front'),
    'wings': (512, 960, 1400, 0, 'back'),
}


def sticker(path: str, spec) -> Image.Image:
    """The outfit on a transparent canvas, ready to stack over (front) or under (back) the bunny."""
    x, y, width, angle, _ = spec
    img = Image.open(path).convert('RGBA')
    img = img.crop(img.getbbox())
    img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS).rotate(angle, Image.BICUBIC, expand=True)
    layer = Image.new('RGBA', CANVAS)
    layer.alpha_composite(img, (OFFSET[0] + x - img.width // 2, OFFSET[1] + y - img.height // 2))
    return layer


def on_canvas(img: Image.Image) -> Image.Image:
    layer = Image.new('RGBA', CANVAS)
    layer.alpha_composite(img, OFFSET)
    return layer
