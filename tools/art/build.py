"""Turns the raw paintings into the app's WebP assets and writes app/src/components/bunny/art.ts.
Run after batch.py, moods.py and dress.py: python3 build.py
python3 build.py index only rewrites art.ts and PaintedArt.kt, python3 build.py icons only the launcher and splash icons,
python3 build.py widgets only the home screen widget bunny and the widget picker previews."""
import os
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageOps
from furs import FURS, recolor
from moods import EYES, faces, region
from dress import BUDDIES, EMOTES, OUTFITS, overlay, to_canvas
from place import CANVAS, OFFSET, on_canvas
from prompts import COMPANIONS, ITEMS, SCENES, SPRITES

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
    for name in OUTFITS:
        layer = overlay(name)
        save(layer, f'{ASSETS}/outfits/{name}.webp', size)
        save(layer, f'{WEAR}/res/drawable-nodpi/outfit_{name.replace("-", "_")}.webp', WEAR_SIZE)
    for name in COMPANIONS:
        save(fit(Image.open(f'raw/companion-{name}.png').convert('RGBA'), 256), f'{ASSETS}/companions/{name}.webp')
    for name in SPRITES:
        box = 384 if name in ('cloud', 'sun') else 96
        save(fit(Image.open(f'raw/sprite-{name}.png').convert('RGBA'), box), f'{ASSETS}/weather/{name}.webp')
    for name in SCENES:
        save(Image.open(f'raw/scene-{name}.png').convert('RGB'), f'{ASSETS}/scenes/{SCENE_IDS.get(name, name)}.webp', (768, 1152), 80)
    for name in BUDDIES:
        save(to_canvas(Image.open(f'raw/buddy-{name}.png').convert('RGBA')), f'{ASSETS}/buddies/{name}.webp', size)
    for name in EMOTES:
        img = to_canvas(Image.open(f'raw/emote-{name}.png').convert('RGBA'))
        for fur, colours in furs.items():
            save(recolor(img, *colours) if colours else img, f'{ASSETS}/bunny/{fur}-{name}.webp', size)
    for name in ITEMS:
        save(fit(Image.open(f'raw/item-{name}.png').convert('RGBA'), 512), f'{ASSETS}/items/{name}.webp')
    write_index(furs, moods)
    icons()
    widgets()
    write_wear_index(furs, moods)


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
    bunny = fit(Image.open('raw/bunny-master.png').convert('RGBA'), 1000)
    splash = Image.new('RGBA', (1024, 1024))
    splash.alpha_composite(bunny, ((1024 - bunny.width) // 2, 12))
    splash.resize((640, 640), Image.LANCZOS).save(f'{images}/splash-icon.png', optimize=True)


# Lucide glass-water and leaf as polylines in their 24 unit box, for the widget picker previews.
GLASS = [[(5.1, 4.1), (6.1, 3), (17.9, 3), (18.9, 4.1), (17.2, 20.2), (15.2, 22), (8.8, 22), (6.8, 20.2), (5.1, 4.1)],
         [(6, 12), (7.9, 11.1), (10.1, 11.1), (12, 12), (13.9, 12.9), (16.1, 12.9), (18, 12)]]
LEAF = [[(11, 20), (7.4, 19.4), (4.7, 17.1), (3.4, 13.7), (4.1, 10.1), (6.4, 7.3), (9.8, 6.1), (14.3, 5.1), (17, 3.9), (19, 2),
         (20, 4.1), (20.7, 6.7), (21, 10), (20.2, 13.9), (18, 17.1), (14.8, 19.2), (11, 20)],
        [(2, 21), (2.6, 18.3), (4.3, 16.2), (7.1, 15), (9.5, 14.2), (11.6, 13.1), (13, 12)]]


def widgets():
    """The sitting bunny for the Android widgets (its 64x80 dp canvas at 3x) and the widget picker previews:
    the Doop HomeWidget at 2x with German sample texts, the small one free, the medium one with three cups (Plus)."""
    out = os.path.join(ROOT, 'assets', 'widgets')
    os.makedirs(out, exist_ok=True)
    bunny = Image.open(f'{ASSETS}/bunny/snow-happy.webp').convert('RGBA').resize((192, 240), Image.LANCZOS)
    bunny.save(f'{out}/bunny.png', optimize=True)
    fonts = os.path.join(ROOT, 'node_modules', '@expo-google-fonts')
    font = lambda path, size: ImageFont.truetype(f'{fonts}/{path}.ttf', size)
    eyebrow, amount = font('nunito/800ExtraBold/Nunito_800ExtraBold', 22), font('fredoka/600SemiBold/Fredoka_600SemiBold', 48)
    goal, cup = font('nunito/700Bold/Nunito_700Bold', 24), font('nunito/800ExtraBold/Nunito_800ExtraBold', 26)
    panel = Image.linear_gradient('L').resize((340, 340)).point(lambda v: min(255, v * 4 // 3))  # secondary to card at 75 %
    panel = Image.composite(Image.new('RGBA', (340, 340), '#FFFFFF'), Image.new('RGBA', (340, 340), '#FFE4EC'), panel)
    for name, width in (('small', 340), ('quick', 728)):
        mask = Image.new('L', (width, 340))
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, width - 1, 339), 56, fill=255)
        card = Image.new('RGBA', (width, 340), '#FFFFFF')
        card.paste(panel, (0, 0))
        draw = ImageDraw.Draw(card)
        draw.text((32, 32), 'HEUTE', font=eyebrow, fill='#75646F')
        draw.text((32, 58), '1.050 ml', font=amount, fill='#2E86DE')
        draw.text((32, 118), 'von 2.000 ml', font=goal, fill='#75646F')
        draw.rounded_rectangle((32, 292, 200, 307), 8, fill='#F8EDE6')
        draw.rounded_rectangle((32, 292, 120, 307), 8, fill='#5AB4F5')
        card.alpha_composite(bunny.resize((128, 160), Image.LANCZOS), (340 - 12 - 128, 340 - 8 - 160))
        if name == 'quick':
            draw.line((340, 0, 340, 339), fill='#F1E4DA', width=2)
            for i, (ml, tint, icon) in enumerate((('250', '#E0F1FC', GLASS), ('300', '#F2E8D6', LEAF), ('500', '#E0F1FC', GLASS))):
                x = 342 + 386 * (2 * i + 1) // 6
                draw.ellipse((x - 44, 112, x + 44, 200), fill=tint)
                for line in icon:
                    draw.line([(x - 22 + px * 44 / 24, 134 + py * 44 / 24) for px, py in line], fill='#3B2F3A', width=4, joint='curve')
                draw.text((x, 236), ml, font=cup, fill='#3B2F3A', anchor='mm')
        preview = Image.new('RGBA', (width, 340))
        preview.paste(card, mask=mask)
        preview.save(f'{out}/{name}-preview.png', optimize=True)


def write_wear_index(furs, moods):
    res = lambda name: f'R.drawable.{name}'
    pairs = lambda fur: ', '.join(f'Mood.{m.capitalize()} to {res(f"bunny_{fur}_{m}")}' for m in moods)
    bunny = ''.join(f'    "{fur}" to mapOf({pairs(fur)}),\n' for fur in furs)
    blink = ''.join(f'    "{fur}" to {res(f"bunny_{fur}_blink")},\n' for fur in furs)
    outfits = ''.join(f'    "{k}" to {res("outfit_" + k.replace("-", "_"))},\n' for k in OUTFITS)
    text = f'''// Generated by tools/art/build.py from the painted art. Do not edit by hand.
package app.bunnysip.wear

/** Painted bunny per fur and mood; every image shares one canvas, so they stack exactly. */
val bunnyArt: Map<String, Map<Mood, Int>> = mapOf(
{bunny})

val blinkArt: Map<String, Int> = mapOf(
{blink})

val outfitArt: Map<String, Int> = mapOf(
{outfits})
'''
    with open(f'{WEAR}/java/app/bunnysip/wear/PaintedArt.kt', 'w') as f:
        f.write(text)


def write_index(furs, moods):
    req = lambda path: f"require('../../../assets/art/{path}.webp')"
    key = lambda k: k if k.isidentifier() else f"'{k}'"
    entries = lambda keys, folder: ''.join(f"  {key(k)}: {req(f'{folder}/{k}')},\n" for k in keys)
    per_fur = lambda names: ''.join(f"  {fur}: {{ {', '.join(f'{m}: {req(f'bunny/{fur}-{m}')}' for m in names)} }},\n" for fur in furs)
    buddies = ' | '.join(f"'{k}'" for k in BUDDIES)
    scenes = [SCENE_IDS.get(k, k) for k in SCENES]
    lines = [
        '// Generated by tools/art/build.py from the painted art. Do not edit by hand.',
        '',
        '/** Size of every bunny and outfit image; all of them line up on this canvas. */',
        f'export const ART_CANVAS = {{ width: {CANVAS[0]}, height: {CANVAS[1]} }}',
        '/** Where the master bunny sits on the canvas (for placing extras). */',
        f'export const ART_OFFSET = {{ x: {OFFSET[0]}, y: {OFFSET[1]} }}',
        '',
        f'export const bunnyArt = {{\n{per_fur([*moods, "blink"])}}}',
        '',
        f'export const outfitArt: Record<string, number> = {{\n{entries(OUTFITS, "outfits")}}}',
        '',
        f'export const companionArt: Record<string, number> = {{\n{entries(COMPANIONS, "companions")}}}',
        '',
        f'export const weatherArt = {{\n{entries(SPRITES, "weather")}}}',
        '',
        f'export const sceneArt: Record<string, number> = {{\n{entries(scenes, "scenes")}}}',
        '',
        '/** Drink buddies: the whole animal on the bunny canvas, shown instead of the bunny. */',
        f'export const buddyArt: Record<{buddies}, number> = {{\n{entries(BUDDIES, "buddies")}}}',
        '',
        '/** Emote poses per fur, whole bunny images on the bunny canvas. */',
        f'export const emoteArt = {{\n{per_fur(EMOTES)}}}',
        '',
        f'export const itemArt: Record<string, number> = {{\n{entries(ITEMS, "items")}}}',
        '',
    ]
    with open(os.path.join(ROOT, 'src', 'components', 'bunny', 'art.ts'), 'w') as f:
        f.write('\n'.join(lines))


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    if 'icons' in sys.argv:
        icons()
    elif 'widgets' in sys.argv:
        widgets()
    elif 'index' in sys.argv:
        furs, moods = {'snow': None, **FURS}, ['happy', 'sleepy', 'thirsty', 'celebrating']
        write_index(furs, moods)
        write_wear_index(furs, moods)
    else:
        build()
