#!/usr/bin/env python3
"""Анимации работы с программой для README: python3 tools/gifs_ui.py [имя…]. Нужны playwright, Chrome и ffmpeg."""
import json, os, shutil, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent; OUT = ROOT / 'docs/img'; OUT.mkdir(parents=True, exist_ok=True)
CHROME = next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(p)), None)
CUR = """() => { const c = document.createElement('div'); c.id = '__c'; c.innerHTML = '<svg width="26" height="32" viewBox="0 0 26 32"><path d="M3 2v23l6-5 4 9 4-2-4-9h8z" fill="#111" stroke="#fff" stroke-width="2"/></svg>'; c.style.cssText = 'position:fixed;left:-50px;top:0;z-index:2147483647;pointer-events:none'; document.body.append(c); }"""

class Film:
    def __init__(s, p, name, w=1240, h=800, fps=8, init=None):
        s.name, s.fps, s.d, s.n = name, fps, Path(tempfile.mkdtemp()), 0; s.b = p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        s.g = s.b.new_page(viewport={'width': w, 'height': h}); s.g.route('**/fonts.g*/**', lambda r: r.abort()); init and s.g.add_init_script(init); s.g.goto((ROOT / 'index.html').as_uri()); s.idle(); s.g.evaluate(CUR); s.x, s.y = w * .6, h * .5
    def idle(s, t=30):
        end = time.time() + t; time.sleep(.25)
        while time.time() < end:
            if s.g.evaluate("!document.getElementById('wrap').classList.contains('busy') && !/Готовлю/.test(document.getElementById('msg').textContent)"): time.sleep(.9); return
            time.sleep(.08)
    def shot(s, hold=1):
        f = s.d / f'{s.n:04d}.jpg'; s.g.screenshot(path=str(f), type='jpeg', quality=90); s.n += 1
        for _ in range(hold - 1): shutil.copyfile(f, s.d / f'{s.n:04d}.jpg'); s.n += 1
    def to(s, sel, k=4, dx=.5, dy=.5):
        s.g.locator(sel).first.scroll_into_view_if_needed(); b = s.g.locator(sel).first.bounding_box(); X, Y = b['x'] + b['width'] * dx, b['y'] + b['height'] * dy; x0, y0 = s.x, s.y
        for i in range(1, k + 1): t = i / k; t = t * t * (3 - 2 * t); s.cur(x0 + (X - x0) * t, y0 + (Y - y0) * t); s.shot()
    def cur(s, x, y, dlg=False): s.x, s.y = x, y; s.g.evaluate("([x, y]) => { const c = document.getElementById('__c'), d = document.querySelector('dialog[open]'); (d || document.body).append(c); c.style.left = x + 'px'; c.style.top = y + 'px'; }", [x, y])
    def click(s, sel, hold=6, wait=True, **k):
        s.to(sel, **k); s.g.locator(sel).first.click()
        if wait: s.idle()
        s.shot(hold)
    def done(s, width=900):
        f = OUT / f'{s.name}.gif'; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(s.fps), '-i', str(s.d / '%04d.jpg'), '-vf', f'scale={width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle', str(f)], check=True); s.b.close(); shutil.rmtree(s.d); print(f.name, f'{f.stat().st_size / 1e6:.1f} МБ, кадров {s.n}')

def pervyi(p):
    f = Film(p, 'pervyi-konspekt'); g = f.g; f.shot(4); f.click('#docNew', hold=2); text = 'Клетка\nКлетка — основа всего живого.\nядро хранит ДНК\nмитохондрии дают энергию\n'
    for i in range(3, len(text) + 1, 5): g.fill('#text', text[:i]); f.shot()
    g.fill('#text', text); f.idle(); f.shot(5)
    sel = lambda a, b: g.evaluate("([a, b]) => { const t = document.getElementById('text'); t.focus(); t.setSelectionRange(a, b); }", [a, b])
    sel(0, 0); f.shot(2); f.click('[data-t="0"]'); v = g.input_value('#text'); i = v.index('ядро'); sel(i, v.index('энергию') + 7); f.shot(2); f.click('[data-t="6"]')
    v = g.input_value('#text'); i = v.index('Клетка —'); sel(i, i + 29); f.shot(2); f.click('[data-t="7"]'); g.evaluate("() => { const t = document.getElementById('text'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }"); f.click('[data-e=scheme]', hold=6, wait=False); f.click('#edOk', hold=10); f.done()
def risunok(p):
    f = Film(p, 'risunok'); g = f.g; f.click('#docNew', hold=2); f.click('[data-e=draw]', hold=3, wait=False)
    q = g.locator('#dS').bounding_box(); X = lambda x, y: (q['x'] + x / 140 * q['width'], q['y'] + y / 100 * q['height'])
    def drag(tool, P, every=2):
        if tool: f.click(f'[data-w="{tool}"]', hold=1, wait=False, k=3)
        g.mouse.move(*X(*P[0])); f.cur(*X(*P[0])); f.shot(); g.mouse.down()
        for i in range(1, len(P)): g.mouse.move(*X(*P[i])); f.cur(*X(*P[i])); (i % every == 0 or i == len(P) - 1) and f.shot()
        g.mouse.up(); f.shot(3)
    line = lambda a, b, n=6: [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
    import math; ring = [(100 + 13 * math.cos(t * .13 - 1.4) + .5 * math.sin(t * .9), 26 + 12.4 * math.sin(t * .13 - 1.4)) for t in range(50)]; drag('пирамида', line((12, 12), (50, 52))); drag('smart', ring, 5); drag('стрелка', line((85, 75), (125, 60)))
    f.click('[data-i=red]', hold=3, wait=False, k=3); f.click('[data-w="текст"]', hold=1, wait=False, k=3); g.mouse.move(*X(98, 80)); f.cur(*X(98, 80)); g.mouse.click(*X(98, 80)); time.sleep(.2); [(g.keyboard.type(c), f.shot()) for c in 'сила']; g.keyboard.press('Enter'); f.shot(2)
    f.click('[data-w=sel]', hold=1, wait=False, k=3); drag(None, line((31, 30), (36, 40), 5), 1); f.click('#edOk', hold=12); f.done()
def formula(p):
    f = Film(p, 'formula'); g = f.g; f.click('#docNew', hold=2); f.click('[data-e=math]', hold=3, wait=False)
    for c in 'x=(-b+-sqrt(b^2-4ac))/(2a)': g.keyboard.type(c); time.sleep(.1); f.shot()
    f.shot(6); f.click('#edOk', hold=8); f.click('[data-e=math]', hold=2, wait=False); f.click('[data-g="Анализ"]', hold=2, wait=False); f.click('[data-p="1"]', hold=2, wait=False)
    for k in ['0', 'ArrowRight', '1', 'ArrowRight', 'x', '^', '2', ' ', 'd', 'x', '=', '1', '/', '3']: g.keyboard.press('Space' if k == ' ' else k); time.sleep(.1); f.shot(2)
    f.shot(4); f.click('#edOk', hold=12); f.done()
def nauki(p):
    f = Film(p, 'nauki'); g = f.g; f.click('#docNew', hold=2); f.click('[data-e=chem]', hold=2, wait=False); T = 'KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O'
    for i in range(0, len(T), 2): g.keyboard.type(T[i:i + 2]); time.sleep(.12); f.shot()
    f.shot(3); f.click('#cF', hold=1, wait=False); time.sleep(.3); f.shot(7); f.click('#edOk', hold=3); f.click('[data-e=circ]', hold=2, wait=False); time.sleep(.3); f.shot(3)
    for k in ('резистор', 'амперметр'): f.click(f'[data-p="{k}"]', hold=1, wait=False); time.sleep(.3); f.shot(3)
    f.click('#edOk', hold=3); f.click('[data-e=notes]', hold=2, wait=False); q = g.locator('#nV svg').bounding_box(); k = q['width'] / 130
    def note(n, st, x): g.mouse.move(q['x'] + (x + 1) * k, q['y'] + (20 - st * .95) * k); f.cur(q['x'] + (x + 1) * k, q['y'] + (20 - st * .95) * k); f.shot(); g.mouse.click(q['x'] + (x + 1) * k, q['y'] + (20 - st * .95) * k); time.sleep(.08); f.shot(2)
    [note(0, s, 60) for s in (2, 3, 4)]; f.click('[data-d="8"]', hold=1, wait=False, k=3); [note(0, s, 90) for s in (5, 4, 3, 2)]; f.click('[data-b="‖"]', hold=4, wait=False, k=3); f.click('#edOk', hold=14); f.done()
def kartinka(p):  # картинка-образец: python3 tools/gifs_ui.py kartinka путь/к/фото.png
    f = Film(p, 'kartinka'); g = f.g; f.click('#docNew', hold=2); f.click('[data-e=pic]', hold=3, wait=False); f.to('#kF')
    with g.expect_file_chooser() as c: g.click('#kF')
    c.value.set_files(PHOTO); g.wait_for_function("/Линий/.test(document.getElementById('edMsg').textContent)"); time.sleep(.4); f.shot(8)
    for m in ('edge', 'tone'): f.click(f'[data-md={m}]', hold=1, wait=False, k=3); time.sleep(1.2); f.shot(7)
    b = g.locator('#kD').bounding_box(); g.mouse.click(b['x'] + b['width'] * .95, b['y'] + b['height'] / 2); f.cur(b['x'] + b['width'] * .95, b['y'] + b['height'] / 2); f.shot(2); time.sleep(1.5); f.shot(7); f.click('#kC', hold=1, wait=False, k=3)
    for ch in 'кошка': g.keyboard.type(ch); f.shot()
    time.sleep(.4); f.shot(3); f.click('#edOk', hold=14); f.done()
def stili(p):
    f = Film(p, 'stili'); f.click('#t-hand', hold=3, wait=False)
    for s in ('krugly', 'ostry', 'razmah', 'vlevo'): f.click(f'[data-v={s}]', hold=8)
    f.click('#newWriter', hold=8); f.click('[data-p="Последняя пара"]', hold=10); f.done()
def snimok(p):
    f = Film(p, 'snimok'); f.click('#t-shot', hold=3, wait=False)
    for s in ('[data-k=scene][data-v=note]', '[data-k=light][data-v=lamp]', '[data-k=desk][data-v=dark]', '[data-k=scene][data-v=spread]', '[data-k=light][data-v=sun]', '#newShot', '#newShot'): f.click(s, hold=7)
    f.done()
def svoy(p):
    # движения руки берём у одного из готовых стилей
    P = json.loads(subprocess.check_output(['node', '-e', """const { load } = require('./tools/files.js'), E = load(['makeWriter', 'buildWord', 'trajectory', 'rng', 'DEF']), st = { ...E.DEF, mess: .3, speed: .3, line: 0 }, W = E.makeWriter(11, { style: 'krugly' }), r = E.rng(5), tan = Math.tan(W.slant * Math.PI / 180), o = {};
for (const c of ['а', 'и', 'п', 'р', 'о', 'н', 'т', 'с', 'е', 'ст']) o[c] = [0, 1, 2].map(() => E.buildWord(c, W, r, st).strokes.map(k => E.trajectory(k, W, r, st).filter((_, i) => i % 5 === 0).map(p => [p[0] + p[1] * tan, p[1]]))); console.log(JSON.stringify(o));"""], cwd=ROOT))
    f = Film(p, 'svoy-pocherk'); g = f.g; f.click('#t-hand', hold=2, wait=False); f.click('#ownOpen', hold=3, wait=False)
    def draw(c, k, film=True, bend=0):
        q = g.locator('#pad').bounding_box(); z = q['width'] / 600; x0 = 50 if len(c) > 1 else 200
        for s in P[c][k]:
            T = [(q['x'] + (x0 + (x + y * bend) * 2) * z, q['y'] + (540 - y * 2) * z) for x, y in s]; g.mouse.move(*T[0]); film and f.cur(*T[0]); g.mouse.down()
            for i, t in enumerate(T[1:]): g.mouse.move(*t); film and i % 7 == 6 and (f.cur(*t), f.shot())
            g.mouse.up()
        if film: f.shot(2); f.click('#ownOk', hold=2, wait=False, k=2)
        else: g.click('#ownOk')
    for k in range(3): draw('а', k)
    for c in 'ипроте':  # остальные буквы — за кадром
        g.click(f'#ownL [data-l="{c}"]'); [draw(c, k, False) for k in range(2)]
    g.click('#ownL [data-l="н"]'); f.shot(2); draw('н', 0); draw('н', 1, bend=.5); f.shot(9); f.click('[data-x="1"]', hold=4, wait=False); draw('н', 2)
    f.click('#ownSet button:nth-child(3)', hold=2, wait=False); f.click('#ownL [data-l="ст"]', hold=2, wait=False); draw('ст', 0); f.shot(6); f.click('#ownX', hold=14); f.done()

# плоттер: вместо USB — имитация платы
def plotter(p):
    f = Film(p, 'plotter', init=(ROOT / 'tests/fake-serial.js').read_text('utf8')); g = f.g; g.evaluate('__plot.speed = 2'); f.click('#save', hold=2, wait=False); f.click('[data-o="5"]', hold=3, wait=False); f.click('#plOn', hold=1, wait=False); g.wait_for_function("/GRBL/.test(document.getElementById('plM').textContent)"); f.shot(4)
    for b in ('xp', 'yp', 'zero', 'edge'): f.click(f'[data-g={b}]', hold=2, wait=False)
    f.click('#plGo', hold=1, wait=False)
    for i in range(26): g.wait_for_timeout(90); f.shot()
    f.click('#plPause', hold=8, wait=False); f.click('#plPause', hold=1, wait=False)
    for i in range(14): g.wait_for_timeout(90); f.shot()
    f.shot(8); f.done()

JOBS = {'pervyi': pervyi, 'risunok': risunok, 'formula': formula, 'nauki': nauki, 'kartinka': kartinka, 'stili': stili, 'snimok': snimok, 'svoy': svoy, 'plotter': plotter}
PHOTO = next((a for a in sys.argv[1:] if '.' in a), None); names = [a for a in sys.argv[1:] if '.' not in a] or [k for k in JOBS if k != 'kartinka' or PHOTO]
with sync_playwright() as p:
    for k in names: JOBS[k](p)
