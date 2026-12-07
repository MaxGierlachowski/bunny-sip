"""Contact sheet of the bunny wearing every outfit: python3 preview.py out.png"""
import sys
from PIL import Image
from place import OUTFITS, on_canvas, sticker

base = on_canvas(Image.open('raw/bunny-master.png').convert('RGBA'))
tiles = []
for name, spec in OUTFITS.items():
    try:
        s = sticker(f'raw/outfit-{name}.png', spec)
    except FileNotFoundError:
        continue
    tile = Image.new('RGBA', base.size, (205, 232, 255, 255))
    for layer in ([s, base] if spec[4] == 'back' else [base, s]):
        tile.alpha_composite(layer)
    tiles.append(tile.resize((256, 320)))
sheet = Image.new('RGBA', (256 * 5, 320 * ((len(tiles) + 4) // 5)), 'white')
for i, t in enumerate(tiles):
    sheet.alpha_composite(t, (i % 5 * 256, i // 5 * 320))
sheet.save(sys.argv[1])
