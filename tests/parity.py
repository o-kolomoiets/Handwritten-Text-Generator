#!/usr/bin/env python3
"""Сверка: снимок с видеокарты и тот же снимок с процессора должны совпадать.
Запускайте после любой правки в 09-photo.js, 10-cpu.js или 11-gpu.js.

    pip install playwright pillow numpy
    python3 tests/parity.py               # все случаи
    python3 tests/parity.py --save сверка.jpg   # тройки: видеокарта, процессор, разница ×3
"""
import argparse, base64, io, os, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser') if os.path.exists(p)), None)
ap = argparse.ArgumentParser(); ap.add_argument('--save'); A = ap.parse_args()
CASES = [  # настройки, лист
    [dict(scene='note', shot=9), 1], [dict(scene='spread', shot=5, paper='line'), 1], [dict(scene='sheet', shot=33, paper='a4', wear=.9), 0], [dict(scene='close', shot=21, light='flash'), 0], [dict(scene='sheet', shot=2, light='lamp', desk='dark', pen='gel'), 0],
    [dict(scene='note', shot=12, thumb=True, desk='cloth'), 0], [dict(scene='sheet', shot=7, thumb=True, desk='stone'), 0], [dict(scene='note', shot=5, bind='spiral'), 1], [dict(scene='spread', shot=3, bind='spiral', thumb=True), 1],
    [dict(scene='sheet', shot=7, bind='spiral', desk='dark'), 0], [dict(scene='sheet', shot=3, paper='a4', punch=True), 0], [dict(scene='note', shot=14), 0], [dict(scene='sheet', shot=1, errors=1, fix='white', dry=1), 0]]
JS = '''async ([o, view]) => { const st = { ...stOf(), leaf: view, ...o }, m = { text: S.text, st, w: writerOf(), view }, [I] = run({ ...m, want: 'ink', dpi: 200, all: true }); upInk(I, 'x', 200);
  const G = gpu.photo(st, 600, { flip: I.view.flip, low: I.low, side: I.side, out: true }), [C] = run({ ...m, want: 'image', size: 600, dpi: 200 });
  const u = R => { const c = document.createElement('canvas'); c.width = R.w; c.height = R.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(R.buf), R.w, R.h), 0, 0); return c.toDataURL('image/png'); }; return [u(G), u(C)]; }'''
im = lambda d: Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')
bad = 0; rows = []
with sync_playwright() as p:
    f = Path(tempfile.mkdtemp()) / 'index.html'; hook = 'const hot = window.claude?.hot;'; src = (ROOT / 'index.html').read_text('utf8'); assert src.count(hook) == 1; f.write_text(src.replace(hook, 'window.__t = f => eval(f); ' + hook), 'utf8')
    b = p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 1400, 'height': 950}); g.route('**/fonts.g*/**', lambda r: r.abort()); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(f.as_uri()); g.wait_for_function("!/Готовлю/.test(document.getElementById('msg').textContent)", timeout=60000); g.select_option('#sample', index=2); g.wait_for_timeout(2500)
    for o, v in CASES:
        G, C = map(im, g.evaluate("a => window.__t('(' + a[0] + ')')(a[1])", [JS, [o, v]])); q = lambda i: np.asarray(i.resize((i.width // 5, i.height // 5), Image.BOX)).astype(int); d = abs(q(G) - q(C)); m, w = d.mean(), np.percentile(d, 99.5); ok = m < 6 and w < 26; bad += not ok  # мельче пяти точек не сравниваем: слой чернил у них разной точности
        print('  ok    ' if ok else '  ОШИБКА ', o, v, f'в среднем {m:.1f}, худшие места {w:.0f} из 255', flush=True); rows.append((G, C, ImageChops.difference(G, C).point(lambda v: min(255, v * 3))))
    print('ошибки в консоли:', errs) if errs else None; b.close()
if A.save:
    H = 420; S = Image.new('RGB', (2000, H * ((len(rows) + 1) // 2)), 'white')
    for i, t in enumerate(rows):
        x = i % 2 * 1000
        for q in t: w = 310; h = round(q.height * w / q.width); S.paste(q.resize((w, h)), (x, i // 2 * H)); x += w + 5
    S.save(A.save)
print('не совпало:', bad); sys.exit(1 if bad or errs else 0)
