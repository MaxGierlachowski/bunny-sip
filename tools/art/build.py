"""Turns the raw paintings into the app's WebP assets and writes app/src/components/bunny/art.ts.
Run after batch.py and moods.py: python3 build.py"""
import os
import sys
from PIL import Image, ImageChops, ImageOps
from furs import FURS, recolor
from moods import EYES, faces, region
from place import CANVAS, OFFSET, OUTFITS, on_canvas, sticker
from prompts import COMPANIONS, SCENES, SPRITES

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'app')
ASSETS = os.path.join(ROOT, 'assets', 'art')
WEAR = os.path.join(os.path.dirname(__file__), '..', '..', 'wear', 'app', 'src', 'main')
WEAR_SIZE = (256, 320)
SCALE = 0.5
SCENE_IDS = {'snow': 'winter'}  # the snowy scene is called winter, 'snow' is the weather


def save(img: Image.Image, path: str, size=None, quality=86):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if size:
        img = img.resize(size, Image.LANCZOS)
    img.save(path, 'WEBP', quality=quality, method=6)


def fit(img: Image.Image, box: int) -> Image.Image:
    img = img.crop(img.getbbox())
    k = box / max(img.size)
    return img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)


def build():
    size = (round(CANVAS[0] * SCALE), round(CANVAS[1] * SCALE))
    moods = faces()
    blink = moods.pop('blink')
    eyes = region(EYES, blink.size)
    furs = {'snow': None, **FURS}
    for fur, colours in furs.items():
        paint = (lambda img: recolor(img, *colours)) if colours else (lambda img: img)
        for mood, img in moods.items():
            save(on_canvas(paint(img)), f'{ASSETS}/bunny/{fur}-{mood}.webp', size)
        lids = paint(blink)
        lids.putalpha(Image.composite(lids.getchannel('A'), Image.new('L', lids.size, 0), eyes))
        save(on_canvas(lids), f'{ASSETS}/bunny/{fur}-blink.webp', size)
        for mood, img in [*moods.items(), ('blink', lids)]:
            save(on_canvas(img if mood == 'blink' else paint(img)), f'{WEAR}/res/drawable-nodpi/bunny_{fur}_{mood}.webp', WEAR_SIZE)
    for name, spec in OUTFITS.items():
        layer = sticker(f'raw/outfit-{name}.png', spec)
        save(layer, f'{ASSETS}/outfits/{name}.webp', size)
        save(layer, f'{WEAR}/res/drawable-nodpi/outfit_{name.replace("-", "_")}.webp', WEAR_SIZE)
    for name in COMPANIONS:
        save(fit(Image.open(f'raw/companion-{name}.png').convert('RGBA'), 256), f'{ASSETS}/companions/{name}.webp')
    for name in SPRITES:
        box = 384 if name in ('cloud', 'sun') else 96
        save(fit(Image.open(f'raw/sprite-{name}.png').convert('RGBA'), box), f'{ASSETS}/weather/{name}.webp')
    for name in SCENES:
        save(Image.open(f'raw/scene-{name}.png').convert('RGB'), f'{ASSETS}/scenes/{SCENE_IDS.get(name, name)}.webp', (768, 1152), 80)
    write_index(furs, moods)
    icons()
    write_wear_index(furs, moods)


def fit(img: Image.Image, height: int) -> Image.Image:
    return img.resize((round(img.width * height / img.height), height), Image.LANCZOS)


def peeking(size: int, height: int, bottom: int, background=None) -> Image.Image:
    """The painted head and ears rising from `bottom`, as if the bunny peeks into the icon."""
    head = fit(Image.open('raw/bunny-master.png').convert('RGBA').crop((40, 0, 984, 965)), height)
    out = Image.open(background).convert('RGBA').resize((size, size)) if background else Image.new('RGBA', (size, size))
    out.alpha_composite(head, ((size - head.width) // 2, bottom - height))
    return out


def icons():
    """Launcher icons for phone and watch plus the splash bunny. Launchers show the middle 72 of the adaptive icon's 108 dp."""
    images = os.path.join(ROOT, 'assets', 'images')
    foreground = peeking(432, 270, bottom=372)
    save(foreground, f'{WEAR}/res/drawable-nodpi/ic_launcher_art.webp', quality=90)
    foreground.save(f'{images}/android-icon-foreground.png')
    ink = ImageOps.grayscale(foreground.convert('RGB')).point(lambda v: max(0, min(255, (170 - v) * 4)))
    monochrome = Image.new('RGBA', foreground.size, 'white')
    monochrome.putalpha(ImageChops.multiply(ink, foreground.getchannel('A')))
    monochrome.save(f'{images}/android-icon-monochrome.png')
    icon = peeking(1024, 860, bottom=1024, background=f'{images}/android-icon-background.png')
    icon.convert('RGB').save(f'{images}/icon.png', optimize=True)
    icon.resize((48, 48), Image.LANCZOS).save(f'{images}/favicon.png')
    bunny = Image.open('raw/bunny-master.png').convert('RGBA')
    bunny = fit(bunny.crop(bunny.getbbox()), 1000)
    splash = Image.new('RGBA', (1024, 1024))
    splash.alpha_composite(bunny, ((1024 - bunny.width) // 2, 12))
    splash.resize((640, 640), Image.LANCZOS).save(f'{images}/splash-icon.png', optimize=True)


def write_wear_index(furs, moods):
    res = lambda name: f'R.drawable.{name}'
    pairs = lambda fur: ', '.join(f'Mood.{m.capitalize()} to {res(f"bunny_{fur}_{m}")}' for m in moods)
    bunny = ''.join(f'    "{fur}" to mapOf({pairs(fur)}),\n' for fur in furs)
    blink = ''.join(f'    "{fur}" to {res(f"bunny_{fur}_blink")},\n' for fur in furs)
    outfits = ''.join(f'    "{k}" to {res("outfit_" + k.replace("-", "_"))},\n' for k in OUTFITS)
    back = ', '.join(f'"{k}"' for k, v in OUTFITS.items() if v[4] == 'back')
    text = f'''// Generated by tools/art/build.py from the painted art. Do not edit by hand.
package app.bunnysip.wear

/** Painted bunny per fur and mood; every image shares one canvas, so they stack exactly. */
val bunnyArt: Map<String, Map<Mood, Int>> = mapOf(
{bunny})

val blinkArt: Map<String, Int> = mapOf(
{blink})

val outfitArt: Map<String, Int> = mapOf(
{outfits})

/** Outfits drawn behind the bunny. */
val backOutfits = setOf({back})
'''
    with open(f'{WEAR}/java/app/bunnysip/wear/PaintedArt.kt', 'w') as f:
        f.write(text)


def write_index(furs, moods):
    req = lambda path: f"require('../../../assets/art/{path}.webp')"
    key = lambda k: k if k.isidentifier() else f"'{k}'"
    entries = lambda keys, folder: ''.join(f"  {key(k)}: {req(f'{folder}/{k}')},\n" for k in keys)
    bunny = ''.join(
        f"  {fur}: {{ {', '.join(f'{m}: {req(f'bunny/{fur}-{m}')}' for m in [*moods, 'blink'])} }},\n" for fur in furs
    )
    scenes = [SCENE_IDS.get(k, k) for k in SCENES]
    lines = [
        '// Generated by tools/art/build.py from the painted art. Do not edit by hand.',
        '',
        '/** Size of every bunny and outfit image; all of them line up on this canvas. */',
        f'export const ART_CANVAS = {{ width: {CANVAS[0]}, height: {CANVAS[1]} }}',
        '/** Where the master bunny sits on the canvas (for placing extras). */',
        f'export const ART_OFFSET = {{ x: {OFFSET[0]}, y: {OFFSET[1]} }}',
        '',
        f'export const bunnyArt = {{\n{bunny}}}',
        '',
        f'export const outfitArt: Record<string, number> = {{\n{entries(OUTFITS, "outfits")}}}',
        '',
        '/** Outfits drawn behind the bunny. */',
        f"export const BACK_OUTFITS = [{', '.join(repr(k) for k, v in OUTFITS.items() if v[4] == 'back')}]",
        '',
        f'export const companionArt: Record<string, number> = {{\n{entries(COMPANIONS, "companions")}}}',
        '',
        f'export const weatherArt = {{\n{entries(SPRITES, "weather")}}}',
        '',
        f'export const sceneArt: Record<string, number> = {{\n{entries(scenes, "scenes")}}}',
        '',
    ]
    with open(os.path.join(ROOT, 'src', 'components', 'bunny', 'art.ts'), 'w') as f:
        f.write('\n'.join(lines))


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    if 'icons' in sys.argv:
        icons()
    elif 'index' in sys.argv:
        write_index({'snow': None, **FURS}, ['happy', 'sleepy', 'thirsty', 'celebrating'])
    else:
        build()
