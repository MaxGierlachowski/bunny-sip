"""Generates the raw painted art into a folder (default ./raw). Skips files that exist. Usage: python3 batch.py [out_dir]"""
import concurrent.futures as cf
import os
import sys
from openai import generate
from prompts import COMPANIONS, ITEM, ITEMS, SCENE, SCENES, SPRITES, STYLE

MODEL = 'gpt-image-2.6-sunburst'
out = sys.argv[1] if len(sys.argv) > 1 else 'raw'
jobs = [(f'outfit-{k}', v + ITEM, '1024x1024', 'transparent') for k, v in ITEMS.items()]
jobs += [(f'companion-{k}', v + ITEM.replace(', no character', ''), '1024x1024', 'transparent') for k, v in COMPANIONS.items()]
jobs += [(f'sprite-{k}', v + ITEM, '1024x1024', 'transparent') for k, v in SPRITES.items()]
jobs += [(f'scene-{k}', v + SCENE, '1024x1536', 'opaque') for k, v in SCENES.items()]


def run(job):
    name, prompt, size, background = job
    path = os.path.join(out, f'{name}.png')
    if os.path.exists(path):
        return name, 'skip'
    try:
        generate(f'{prompt} {STYLE}', path, MODEL, size=size, background=background)
        return name, 'ok'
    except Exception as e:  # keep going, rerun to retry
        return name, f'error {e}'


os.makedirs(out, exist_ok=True)
with cf.ThreadPoolExecutor(6) as ex:
    for name, status in ex.map(run, jobs):
        print(name, status, flush=True)
