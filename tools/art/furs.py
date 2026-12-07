"""Fur colours: recolours the light, unsaturated fur (and the cream belly) of the painted bunny. Pink parts stay."""
import numpy as np
from PIL import Image

FURS = {  # light, shadow
    'caramel': ((246, 206, 158), (196, 138, 92)),
    'cloud': ((228, 232, 242), (160, 168, 188)),
    'cocoa': ((178, 128, 98), (104, 68, 52)),
}


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def recolor(img, light, shadow):
    a = np.asarray(img.convert('RGBA')).astype(float)
    rgb = a[..., :3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1)
    lum = rgb @ [0.3, 0.59, 0.11]
    w = (1 - smooth(sat, 0.2, 0.3)) * smooth(lum, 110, 170)
    pink = smooth(rgb[..., 0] - rgb[..., 1], 30, 50)
    w = w * (1 - pink)
    cream = smooth(rgb[..., 1] - rgb[..., 2], 5, 10)
    t = np.clip((lum - 150) / 105, 0, 1)[..., None]
    light, shadow = np.array(light, float), np.array(shadow, float)
    top = light + (255 - light) * 0.68 * cream[..., None]
    new = shadow + (top - shadow) * t
    a[..., :3] = rgb + (new - rgb) * w[..., None]
    return Image.fromarray(a.round().astype(np.uint8))
