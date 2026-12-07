"""The shared art canvas: every bunny, mood and outfit image is this size, so the layers stack exactly."""
from PIL import Image

# The bunny art canvas: the master is pasted at OFFSET, leaving room for wings, capes and tall hats.
CANVAS = (1280, 1600)
OFFSET = (128, 64)

def on_canvas(img: Image.Image) -> Image.Image:
    layer = Image.new('RGBA', CANVAS)
    layer.alpha_composite(img, OFFSET)
    return layer
