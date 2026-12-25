#!/usr/bin/env python3
"""Значки приложения: python3 tools/icons.py. Буква написана самой программой."""
import json, os, subprocess
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent; OUT = ROOT / 'icons'; OUT.mkdir(exist_ok=True)
CHROME = next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(p)), None)
INK = json.loads(subprocess.check_output(['node', '-e', """const { load } = require('./tools/files.js'), E = load(['makeWriter', 'buildWord', 'trajectory', 'rng', 'DEF']), st = { ...E.DEF, mess: .12, speed: .35, line: 0 }, W = E.makeWriter(54, { style: 'propis' }), r = E.rng(8), tan = Math.tan(17 * Math.PI / 180);
const S = E.buildWord('Аа', W, r, st).strokes.map(k => E.trajectory(k, W, r, st).map(p => [p[0] + p[1] * tan, -p[1], p[2]])); console.log(JSON.stringify(S));"""], cwd=ROOT))

def svg(full, back=True, z=None):
    X = [p[0] for s in INK for p in s]; Y = [p[1] for s in INK for p in s]; k = 236 / (max(X) - min(X)); ox, oy = 240 - (max(X) + min(X)) / 2 * k, 272 - (max(Y) + min(Y)) / 2 * k
    lines = ''.join(f'<path d="M{70 + i * 41} 60V460M60 {66 + i * 41}H460"/>' for i in range(10)); ink = ''.join(f'<path d="M{a[0] * k + ox:.1f} {a[1] * k + oy:.1f}L{b[0] * k + ox:.1f} {b[1] * k + oy:.1f}" stroke-width="{11 + 8 * a[2]:.1f}"/>' for s in INK for a, b in zip(s, s[1:])); z = z or (.80 if full else 1); plate = f'<rect width="512" height="512" rx="{0 if full else 112}" fill="#2b47a8"/>' if back else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><clipPath id="c"><rect x="84" y="70" width="344" height="380" rx="14"/></clipPath></defs>
{plate}<g transform="translate(256 256) scale({z}) rotate(-7) translate(-256 -256)"><rect x="96" y="88" width="344" height="380" rx="14" fill="#0b1536" opacity=".35"/><g clip-path="url(#c)"><rect x="84" y="70" width="344" height="380" fill="#faf8f0"/><g stroke="#b9cbe6" stroke-width="3" fill="none">{lines}</g><path d="M382 60V460" stroke="#e0606a" stroke-width="5"/></g><g stroke="#1d2f8f" fill="none" stroke-linecap="round">{ink}</g></g></svg>'''

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME); g = b.new_page()
    for name, size, full in (('512', 512, False), ('192', 192, False), ('180', 180, True), ('maskable', 512, True)):
        g.set_viewport_size({'width': size, 'height': size}); g.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>' + svg(full)); f = OUT / f'{name}.png'; g.screenshot(path=str(f), omit_background=True); Image.open(f).quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(f, optimize=True); print(name, (OUT / f'{name}.png').stat().st_size)
    # передний слой значка для Android: система сама обрежет его кругом или квадратом
    g.set_viewport_size({'width': 432, 'height': 432}); g.set_content('<style>body{margin:0}svg{display:block;width:432px;height:432px}</style>' + svg(True, False, .60)); f = ROOT / 'android/app/src/main/res/drawable-nodpi/ic_fg.png'; f.parent.mkdir(parents=True, exist_ok=True); g.screenshot(path=str(f), omit_background=True); Image.open(f).quantize(256, method=Image.Quantize.FASTOCTREE).save(f, optimize=True); print(f.name, f.stat().st_size)
    b.close()
