"""Contact sheet of every dressed outfit, alternating on a caramel thirsty and a snow happy bunny: python3 preview.py out.png"""
import os
import sys
from PIL import Image
from dress import OUTFITS, overlay
from furs import FURS, recolor
from moods import faces
from place import on_canvas

face = faces()
bunnies = [on_canvas(recolor(face['thirsty'], *FURS['caramel'])), on_canvas(face['happy'])]
ids = [k for k in OUTFITS if os.path.exists(f'raw/dress-{k}.png')]
sheet = Image.new('RGB', (256 * 5, 320 * ((len(ids) + 4) // 5)), 'white')
for i, name in enumerate(ids):
    tile = Image.new('RGBA', bunnies[0].size, ('#CFE8FF', '#2A2233')[i % 2])
    tile.alpha_composite(bunnies[i % 2])
    tile.alpha_composite(overlay(name))
    sheet.paste(tile.convert('RGB').resize((256, 320)), (i % 5 * 256, i // 5 * 320))
sheet.save(sys.argv[1])
