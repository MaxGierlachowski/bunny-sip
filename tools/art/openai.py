"""Tiny client for OpenAI's image API (generations and edits) via curl, so the agent proxy and its key apply.

The key is never read here: the network proxy adds it to requests to api.openai.com. Outside that setup,
export OPENAI_API_KEY and it is sent instead.
"""
import base64
import json
import os
import subprocess
import tempfile

API = 'https://api.openai.com/v1/images'
KEY = os.environ.get('OPENAI_API_KEY', 'proxy-injected')


def _decode(raw: bytes, out: str) -> dict:
    data = json.loads(raw)
    if 'error' in data:
        raise RuntimeError(data['error'].get('message'))
    with open(out, 'wb') as f:
        f.write(base64.b64decode(data['data'][0]['b64_json']))
    return data.get('usage', {})


def generate(prompt: str, out: str, model: str, size='1024x1024', quality='high', background='transparent') -> dict:
    body = {'model': model, 'prompt': prompt, 'size': size, 'quality': quality, 'background': background, 'output_format': 'png', 'n': 1}
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
        json.dump(body, f)
    raw = subprocess.run(
        ['curl', '-s', '--max-time', '600', f'{API}/generations', '-H', f'Authorization: Bearer {KEY}', '-H', 'Content-Type: application/json', '-d', f'@{f.name}'],
        check=True, capture_output=True,
    ).stdout
    return _decode(raw, out)


def edit(prompt: str, images: list[str], out: str, model: str, mask: str | None = None, size='1024x1536', quality='high', background='transparent', fidelity: str | None = None) -> dict:
    args = ['curl', '-s', '--max-time', '600', f'{API}/edits', '-H', f'Authorization: Bearer {KEY}']
    for path in images:
        args += ['-F', f'image[]=@{path}']
    if mask:
        args += ['-F', f'mask=@{mask}']
    fields = {'model': model, 'prompt': prompt, 'size': size, 'quality': quality, 'background': background, 'output_format': 'png'}
    if fidelity:
        fields['input_fidelity'] = fidelity
    for key, value in fields.items():
        args += ['--form-string', f'{key}={value}']
    return _decode(subprocess.run(args, check=True, capture_output=True).stdout, out)
