#!/usr/bin/env python3
"""Проверка страницы в настоящем Chrome: отклик, показ, выгрузка, импорт, свой почерк, запасной путь без WebGL.

    pip install playwright pillow numpy
    python3 tests/browser.py            # обычный режим и режим без WebGL
    python3 tests/browser.py --gpu      # только обычный
    python3 tests/browser.py --shots d  # заодно сохранить снимки экрана в папку d
"""
import argparse, base64, functools, hashlib, http.server, io, json, os, sys, threading, time, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = (ROOT / 'index.html').as_uri()
SOFT = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
NOGL = ['--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis']
CHROME = next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser') if os.path.exists(p)), None)
ap = argparse.ArgumentParser(); ap.add_argument('--gpu', action='store_true'); ap.add_argument('--cpu', action='store_true'); ap.add_argument('--shots'); A = ap.parse_args()
fails = []

def check(name, ok, info=''):
    print(('  ok    ' if ok else '  ОШИБКА ') + name + (f'  {info}' if info != '' else ''), flush=True)
    if not ok: fails.append(name)

def opened(p, args, w=1400, h=950, mobile=False, dark=False):
    b = p.chromium.launch(executable_path=CHROME, args=args)
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, accept_downloads=True, color_scheme='dark' if dark else 'light')
    g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append((e.stack or str(e))[:400]))
    g.route('**/fonts.g*/**', lambda r: r.abort()); g.goto(URL); return b, g

def idle(g, t=120):  # картинка готова и больше не меняется
    end = time.time() + t; last = None; same = 0
    while time.time() < end:
        busy = g.evaluate("document.getElementById('wrap').classList.contains('busy') || document.getElementById('wrap').classList.contains('draft') || /Готовлю|Лист \\d+/.test(document.getElementById('msg').textContent)")
        k = None if busy else frame(g); same = same + 1 if k and k == last else 0; last = k
        if same >= 3: return True
        time.sleep(.12)
    return False

def frame(g): return hashlib.md5(g.evaluate("document.getElementById('cv').toDataURL('image/jpeg', .5)").encode()).hexdigest()
def pic(g): return Image.open(io.BytesIO(base64.b64decode(g.evaluate("document.getElementById('cv').toDataURL('image/png')").split(',')[1]))).convert('RGB')
def msg(g): return g.inner_text('#msg')

def saved(g, i):
    g.click('#save')
    with g.expect_download(timeout=240000) as d: g.click(f'[data-o="{i}"]')
    f = d.value; data = Path(f.path()).read_bytes(); idle(g); return f.suggested_filename, data

DOCX = {'word/document.xml': '<w:document xmlns:w="w"><w:body><w:p><w:pPr><w:pStyle w:val="H1"/></w:pPr><w:r><w:t>Лекция из Ворда</w:t></w:r></w:p><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Важно</w:t></w:r></w:p></w:body></w:document>', 'word/styles.xml': '<w:styles xmlns:w="w"><w:style w:styleId="H1"><w:name w:val="heading 1"/></w:style></w:styles>'}

def suite(p, args, gl):
    shots = Path(A.shots) if A.shots else None
    if shots: shots.mkdir(parents=True, exist_ok=True)
    tag = 'gl' if gl else 'cpu'; b, g = opened(p, args); t0 = time.time(); check('страница показала лист', idle(g), f'{time.time() - t0:.1f} с'); im = np.asarray(pic(g)); check('лист не пустой', im.std() > 12, f'разброс {im.std():.0f}')
    check('режим рисования', ('Видеокарта браузеру недоступна' in msg(g)) == (not gl)); shots and g.screenshot(path=str(shots / f'{tag}-start.png'))

    if gl:  # Ск1: каждое быстрое нажатие видно
        for btn in ('#newShot', '#newWriter', '#newTake'):
            seen = [frame(g)]; g.evaluate("window.__s = []; window.__m = setInterval(() => __s.push(document.getElementById('cv').toDataURL('image/jpeg', .3).slice(-4000)), 40)")
            t0 = time.time()
            for _ in range(10): g.click(btn); time.sleep(.22)
            idle(g); n = g.evaluate("clearInterval(__m), new Set(__s).size"); check(f'10 нажатий {btn}', n >= 8, f'разных картинок {n}')
    time.sleep(1.5); idle(g)  # соседние страницы, видные на просвет, приходят чуть позже
    a = np.asarray(pic(g)).astype(int); g.click('#newShot'); idle(g); b1 = np.asarray(pic(g)).astype(int); check('другой снимок меняет картинку', abs(a - b1).mean() > 2); g.click('#undo'); idle(g); c1 = np.asarray(pic(g)).astype(int); check('вернуть прошлый вариант', c1.shape == a.shape and abs(a - c1).max() <= 12 and abs(a - c1).mean() < 1.2, f'расхождение до {abs(a - c1).max()} из 255')  # видеокарта округляет чуть по-разному

    g.click('#t-shot')
    for v in ('sheet', 'note', 'spread', 'close'):
        g.click(f'[data-k=scene][data-v={v}]'); idle(g); s = pic(g); check(f'кадр «{v}»', (s.width > s.height) == (v == 'spread') and np.asarray(s).std() > 12, s.size)
    g.click('[data-k=scene][data-v=note]'); g.click('[data-k=desk][data-v=oak]'); idle(g)
    for name, sel in (('палец', '[data-c=thumb]'), ('камень', '[data-k=desk][data-v=stone]'), ('скатерть', '[data-k=desk][data-v=cloth]')): a = np.asarray(pic(g)).astype(int); g.click(sel); idle(g); d = abs(np.asarray(pic(g)).astype(int) - a).max(axis=2) > 30; check('на снимке ' + name, d.mean() > .002, f'изменилось {d.mean():.1%}')
    g.click('#t-page'); a = np.asarray(pic(g)).astype(int); g.click('[data-k=bind][data-v=spiral]'); idle(g); check('тетрадь на пружине', abs(np.asarray(pic(g)).astype(int) - a).mean() > 2); shots and g.screenshot(path=str(shots / f'{tag}-spiral.png')); g.click('[data-k=bind][data-v=staple]'); g.click('#t-shot'); g.click('[data-c=thumb]'); g.click('[data-k=desk][data-v=any]')
    g.click('[data-k=scene][data-v=any]'); g.click('[data-k=look][data-v=scan]'); idle(g); check('скан', np.asarray(pic(g)).mean() > 215); g.click('[data-k=look][data-v=photo]')
    g.click('#t-page')
    for v in ('line', 'a4', 'dot', 'gridm'): g.click(f'[data-k=paper][data-v={v}]'); check(f'бумага «{v}»', idle(g))
    g.click('#t-hand'); g.click('[data-p="Последняя пара"]'); check('набор настроек', idle(g)); g.click('[data-k=hand][data-v=print]'); check('полупечатный почерк', idle(g)); g.click('[data-k=hand][data-v=cursive]'); g.click('[data-p="Обычный студент"]'); idle(g)

    g.click('#next'); idle(g); check('вторая страница', g.input_value('#pageNo') == '2'); bx = g.locator('#cv').bounding_box(); g.mouse.click(bx['x'] + bx['width'] / 2, bx['y'] + 200); idle(g); check('крупный план', g.evaluate("document.getElementById('wrap').classList.contains('zoom')")); g.mouse.click(bx['x'] + 200, bx['y'] + 200); idle(g); g.click('#prev'); idle(g)

    g.click('#t-text'); g.click('#docNew'); g.fill('#text', 'привет'); g.press('#text', 'Control+a'); g.click('[data-t="1"]'); check('кнопка разметки', g.input_value('#text') == '**привет**', g.input_value('#text')); g.press('#text', 'End'); g.click('[data-t="10"]'); check('новая страница кнопкой', '===' in g.input_value('#text'))
    z = io.BytesIO(); f = zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED); [f.writestr(k, v) for k, v in DOCX.items()]; f.close(); g.once('filechooser', lambda c: c.set_files({'name': 'лекция.docx', 'mimeType': 'application/octet-stream', 'buffer': z.getvalue()})); g.click('#open'); g.wait_for_function("document.getElementById('text').value.includes('Ворда')"); check('импорт .docx', g.input_value('#text') == '# Лекция из Ворда\n**Важно**\n', repr(g.input_value('#text')))
    g.once('filechooser', lambda c: c.set_files({'name': 'стар.txt', 'mimeType': 'text/plain', 'buffer': 'Старая кодировка'.encode('cp1251')})); g.click('#open'); g.wait_for_function("document.getElementById('text').value.startsWith('Старая')"); check('импорт .txt в windows-1251', True)
    g.once('filechooser', lambda c: c.set_files({'name': 'битый.docx', 'mimeType': 'application/octet-stream', 'buffer': b'PK\x03\x04junk'})); g.click('#open'); g.wait_for_function("/Не получилось открыть/.test(document.getElementById('msg').textContent)", timeout=9000); check('битый файл не ломает страницу', True)

    n = g.locator('#doc option').count(); idle(g); time.sleep(.6); g.reload(); idle(g); check('конспекты сохранились', g.locator('#doc option').count() == n and g.input_value('#text').startswith('Старая'), n)
    g.click('#docMenu'); g.click('#docDel'); g.click('#docDel'); check('удаление конспекта', g.locator('#doc option').count() == n - 1); g.select_option('#sample', index=1); idle(g)

    g.click('#t-hand'); g.click('[data-k=hand][data-v=mine]'); g.wait_for_selector('#own[open]')  # свой почерк: рисуем мышью букву «а»
    for k in range(3):
        q = g.locator('#pad').bounding_box(); X = lambda x: q['x'] + q['width'] * x; Y = lambda y: q['y'] + q['height'] * y; pts = [(.55, .46), (.42, .43), (.30, .55), (.36, .67), (.50, .62), (.56, .46), (.54, .60), (.62, .67 + k * .004)]
        g.mouse.move(X(pts[0][0]), Y(pts[0][1])); g.mouse.down(); [g.mouse.move(X(x), Y(y), steps=4) for x, y in pts[1:]]; g.mouse.up(); g.click('#ownOk')
    shots and g.screenshot(path=str(shots / f'{tag}-own.png')); check('три варианта записаны', g.inner_text('[data-l="а"] i') == '3' and g.inner_text('#ownC') == 'б')
    g.click('#ownSet button:nth-child(3)'); g.fill('#ownPair', 'ого'); g.keyboard.press('Enter'); check('своё сочетание букв', g.inner_text('#ownC') == 'ого'); q = g.locator('#pad').bounding_box(); g.mouse.move(q['x'] + 60, q['y'] + 150); g.mouse.down(); g.mouse.move(q['x'] + 110, q['y'] + 170, steps=6); g.mouse.up(); g.click('#ownOk'); check('подсказка о плохой букве', g.locator('#ownV .var').count() == 1 and 'не хватает' in g.inner_text('#ownTips')); g.click('[data-x="0"]'); check('вариант удалён', g.locator('#ownV .var').count() == 0)
    g.click('#ownNew'); g.click('#ownL [data-l="а"]'); g.mouse.move(q['x'] + 60, q['y'] + 190); g.mouse.down(); g.mouse.move(q['x'] + 90, q['y'] + 250, steps=6); g.mouse.up(); g.click('#ownOk'); g.click('#ownX'); idle(g); check('два почерка', g.locator('#mineSel option').count() == 2); g.select_option('#mixSel', 'style'); idle(g); check('смешать со стилем', g.is_visible('#r-mix')); g.select_option('#mineSel', index=0); g.select_option('#mixSel', index=2); idle(g); g.click('#ownOpen'); g.click('#ownX'); idle(g); check('почерк «Мой» включён', g.get_attribute('[data-k=hand][data-v=mine]', 'aria-pressed') == 'true'); shots and pic(g).save(str(shots / f'{tag}-mine.png')); g.click('[data-k=hand][data-v=cursive]'); idle(g)

    want = [('.jpg', b'\xff\xd8'), ('.pdf', b'%PDF'), ('.zip', b'PK'), ('.zip', b'PK'), ('.zip', b'PK'), None, ('.json', b'{')]  # пятый пункт — плоттер, у него своя проверка
    if not gl: want = want[:1] + [None] * 2 + want[3:]
    for i, w in enumerate(want):
        if not w: continue
        t0 = time.time(); name, data = saved(g, i); ok = name.endswith(w[0]) and data.startswith(w[1]); inside = zipfile.ZipFile(io.BytesIO(data)).namelist() if w[0] == '.zip' and ok else ''
        if i == 0: inside = Image.open(io.BytesIO(data)).size; ok = ok and inside == (2250, 3000)
        if i == 6: ok = ok and json.loads(data)['app'] == 'konspekt'
        check(f'выгрузка {name}', ok, f'{len(data) / 1e6:.1f} МБ, {time.time() - t0:.1f} с {inside}')
    g.click('#t-shot'); g.click('[data-k=look][data-v=clear]'); idle(g); name, data = saved(g, 0); s = Image.open(io.BytesIO(data)); check('PNG без фона прозрачный', s.mode == 'RGBA' and np.asarray(s)[..., 3].min() == 0 and round(s.info['dpi'][0]) == 300, s.size); g.click('[data-k=look][data-v=photo]'); idle(g)

    # визуальные редакторы
    g.click('#t-text'); g.click('#docNew'); idle(g); g.click('[data-e=draw]'); box = lambda: g.locator('#dS').bounding_box(); pt = lambda x, y: (box()['x'] + x / 140 * box()['width'], box()['y'] + y / 100 * box()['height'])
    def drag(tool, a, c):
        tool and g.click(f'[data-w="{tool}"]'); g.mouse.move(*pt(*a)); g.mouse.down(); [g.mouse.move(*pt(a[0] + (c[0] - a[0]) * i / 5, a[1] + (c[1] - a[1]) * i / 5)) for i in range(1, 6)]; g.mouse.up()
    drag('куб', (10, 40), (40, 70)); drag('стрелка', (60, 20), (90, 20)); g.click('[data-i=red]'); drag('smart', (10, 85), (60, 86)); drag(None, (35, 85.3), (35, 90)); shots and g.screenshot(path=str(shots / f'{tag}-draw.png')); g.keyboard.press('Control+z'); g.click('#edOk'); t = g.input_value('#text'); check('редактор рисунков', '```рисунок' in t and 'куб 10,' in t and 'стрелка 60,20 90,20 | красным' in t and 'линия 10,85 60,8' in t, repr(t))
    g.click('[data-e=math]'); g.keyboard.type('x=(-b+-sqrt(b^2-4ac))/(2a)'); shots and g.screenshot(path=str(shots / f'{tag}-math.png')); g.click('#edOk'); check('редактор формул', '$$x=\\frac{-b\\pm \\sqrt{b^2-4ac}}{2a}$$' in g.input_value('#text'))
    g.click('[data-e=graph]'); g.fill('#gF input', 'sin(x)'); g.click('[data-f="2x + 1"]'); g.click('#edOk'); check('форма графика', 'y = sin(x)\ny = 2x + 1 | красным' in g.input_value('#text')); g.click('[data-e=table]'); g.keyboard.type('один'); g.keyboard.press('Enter'); g.keyboard.type('два'); g.click('#edOk'); check('форма таблицы', '| один |' in g.input_value('#text') and '| два |' in g.input_value('#text'))
    g.click('[data-e=scheme]'); g.click('#sA'); g.keyboard.type('Конец'); g.click('#edOk'); check('форма схемы', 'Итог -> Конец' in g.input_value('#text')); g.click('[data-e=geom]'); g.click('#eB'); g.click('#edOk'); check('форма чертежа', 'высота AH' in g.input_value('#text')); idle(g)
    g.click('[data-e=chem]'); g.keyboard.type('H2 + O2 -> H2O'); g.wait_for_selector('#cF:visible'); g.click('#cF'); g.click('#edOk'); check('химия уравнена', '$$\\ce{2H2 + O2 -> 2H2O}$$' in g.input_value('#text')); g.click('[data-e=circ]'); g.click('[data-p="резистор"]'); g.click('#edOk'); check('форма цепи', '(лампа Л1 | лампа Л2), резистор R1' in g.input_value('#text'))
    g.click('[data-e=notes]'); q = g.locator('#nV svg').bounding_box(); [g.mouse.click(q['x'] + 121 * q['width'] / 130, q['y'] + (20 - st * .95) * q['width'] / 130) for st in (-2, 2, 5)]; shots and g.screenshot(path=str(shots / f'{tag}-notes.png')); g.click('#edOk'); check('нотный стан', 'до соль до2' in g.input_value('#text')); idle(g)
    # картинка и архив заметок
    im = Image.new('RGB', (400, 260), 'white'); d9 = ImageDraw.Draw(im); d9.rectangle((40, 40, 200, 160), outline='black', width=3); d9.ellipse((230, 60, 360, 190), outline=(200, 30, 40), width=3); b9 = io.BytesIO(); im.save(b9, 'PNG')
    g.click('[data-e=pic]')
    with g.expect_file_chooser() as fc: g.click('#kF')
    fc.value.set_files({'name': 'схема.png', 'mimeType': 'image/png', 'buffer': b9.getvalue()}); g.wait_for_function("/Линий/.test(document.getElementById('edMsg').textContent)"); g.click('#edOk'); check('картинка перерисована', '![](схема)' in g.input_value('#text')); idle(g)
    g.wait_for_function("document.querySelectorAll('#ins svg').length > 3"); g.locator('#ins button').nth(1).click(); g.keyboard.type('+1'); g.click('#edOk'); check('правка вставки', '{2a}+1$$' in g.input_value('#text') and g.input_value('#text').count('$$') == 4); idle(g)
    z9 = io.BytesIO(); zz = zipfile.ZipFile(z9, 'w'); zz.writestr('Курс/Лекция 1.md', '# Раз\n![[рис.png|200]]\n[[Лекция 2|дальше]]'); zz.writestr('Курс/Лекция 2.md', '# Два\n- [x] готово'); zz.writestr('Курс/рис.png', b9.getvalue()); zz.close()
    with g.expect_file_chooser() as fc: g.click('#open')
    fc.value.set_files({'name': 'vault.zip', 'mimeType': 'application/zip', 'buffer': z9.getvalue()})
    g.wait_for_selector('#askD[open]'); g.click('[data-r=one]'); g.wait_for_function("/Перенёс заметок: 2, картинок: 1/.test(document.getElementById('msg').textContent)", timeout=60000); t9 = g.input_value('#text'); check('архив заметок', '# Раз' in t9 and '![|40](рис)' in t9 and 'дальше' in t9 and '===' in t9 and '- [x] готово' in t9, repr(t9)); idle(g)
    g.click('#t-text'); g.click('#docNew'); big = '\n'.join(f'# Тема {i}\n' + 'Обычный абзац лекции, который студент переписывает от руки. ' * 14 for i in range(150)); t0 = time.time(); g.fill('#text', big); idle(g); first = time.time() - t0  # целая тетрадь одним текстом
    g.wait_for_function("!/…/.test(document.getElementById('pageOf').textContent)", timeout=60000); n = int(g.inner_text('#pageOf').split()[-1]); check('огромный текст разбит на страницы', n > 100, f'{len(big)} знаков, {n} стр., первая за {first:.1f} с'); check('подсказка про листы', 'лист' in g.inner_text('#stat'), g.inner_text('#stat'))
    g.fill('#pageNo', '77'); g.press('#pageNo', 'Enter'); check('переход на страницу 77', idle(g) and g.input_value('#pageNo') == '77'); g.click('#all'); g.wait_for_function("[...document.querySelectorAll('.th')].filter(b => b.done).length > 5"); time.sleep(1.5); shots and g.screenshot(path=str(shots / f'{tag}-all.png')); check('миниатюры всех страниц', g.locator('.th').count() == n); g.locator('.th').nth(80).click(); check('страница из миниатюры', idle(g) and g.input_value('#pageNo') == '81')
    if gl:
        g.click('#save'); g.fill('#r0', '5'); g.fill('#r1', '8'); g.select_option('#qual', '1100'); t0 = time.time()
        with g.expect_download(timeout=200000) as d: g.click('[data-o="1"]')
        data = Path(d.value.path()).read_bytes(); check('выгрузка страниц 5–8', data.count(b'/Type/Page/') == 4 and '-5-8' in d.value.suggested_filename, f'{len(data) / 1e6:.1f} МБ, {time.time() - t0:.1f} с'); idle(g); g.click('#save'); g.fill('#r0', '1'); g.fill('#r1', ''); g.click('[data-o="1"]'); time.sleep(3); g.click('#stop'); g.wait_for_function("/отменена/.test(document.getElementById('msg').textContent)", timeout=30000); check('отмена выгрузки', True); idle(g)
    if gl:
        g.click('#t-shot'); g.click('#slow'); g.wait_for_function("/Рисует процессор/.test(document.getElementById('msg').textContent)", timeout=30000); idle(g); g.click('#t-shot'); check('рисование процессором по просьбе', g.is_checked('#slow') and np.asarray(pic(g)).std() > 12); g.click('#slow'); idle(g); g.click('#t-shot'); check('снова видеокартой', not g.is_checked('#slow') and 'роцессор' not in msg(g))
    if gl:
        g.evaluate("() => { const x = document.getElementById('cv').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 300); }"); time.sleep(.8); check('видеокарта пропала и вернулась', idle(g) and np.asarray(pic(g)).std() > 12)
    check('ошибок в консоли нет', not g.errs, g.errs[:3]); b.close()

    for w, h, mob, dark in ((390, 780, True, False), (390, 780, True, True), (820, 1100, False, False)):
        b, g = opened(p, args, w, h, mob, dark); idle(g); over = g.evaluate('document.documentElement.scrollWidth - innerWidth'); bar = g.evaluate("[...document.querySelectorAll('.bar .btn')].every(b => { const r = b.getBoundingClientRect(); return !b.offsetParent || (r.left >= 0 && r.right <= innerWidth + 1); })"); small = g.evaluate("[...document.querySelectorAll('.panel button, .bar button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 38).length")
        check(f'экран {w}×{h}{" тёмный" if dark else ""}', over <= 0 and bar and not small and not g.errs, f'вылет {over}, мелких кнопок {small}'); shots and g.screenshot(path=str(shots / f'{tag}-{w}{"d" if dark else ""}.png')); b.close()

# плоттер: порт подменён имитацией платы, но всё остальное настоящее
def plotter(p):
    b = p.chromium.launch(executable_path=CHROME, args=SOFT); g = b.new_page(viewport={'width': 1200, 'height': 900}); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)[:300])); g.add_init_script((ROOT / 'tests/fake-serial.js').read_text('utf8')); g.route('**/fonts.g*/**', lambda r: r.abort()); g.goto(URL); idle(g); say = lambda: g.inner_text('#plM'); until = lambda t: g.wait_for_function(f"/{t}/.test(document.getElementById('plM').textContent)", timeout=60000)
    g.click('#docNew'); g.fill('#text', 'Письмо настоящей ручкой\n{красным: и красной тоже}'); idle(g); g.click('#save'); g.click('[data-o="5"]'); g.click('#plOn'); until('GRBL'); check('плоттер подключён', True); g.click('[data-g=edge]'); time.sleep(.3); check('край листа обойдён с поднятой ручкой', g.evaluate("__plot.log.some(l => l.startsWith('G1 X165.0 Y205.0')) && __plot.ink === 0"))
    g.evaluate('__plot.speed = 1'); g.click('#plGo'); time.sleep(.5); g.click('#plPause'); time.sleep(.6); a = g.evaluate('[__plot.n, __plot.z]'); time.sleep(.3); check('пауза с поднятой ручкой', g.evaluate('[__plot.n, __plot.z]') == a and a[1] > 0, a) if g.inner_text('#plPause') == 'Продолжить' else check('пауза', False, say()); g.evaluate('__plot.speed = 40'); g.click('#plPause'); until('красная'); g.click('#plNext'); until('готов'); check('страница написана двумя ручками', g.evaluate('__plot.ink') > 100 and g.evaluate('__plot.max') <= 128, f"{g.evaluate('__plot.ink'):.0f} мм, в буфере до {g.evaluate('__plot.max')} байт")
    g.evaluate('__plot.speed = 1'); g.click('#plGo'); time.sleep(.5); g.click('#plStop'); until('поднята'); check('стоп', g.evaluate('__plot.reset') == 1 and g.evaluate('__plot.z') > 0); g.evaluate('__plot.bad = __plot.n + 40'); g.click('#plGo'); until('не понял'); check('ошибка платы объяснена', 'error:20' in say(), say()); g.click('#plOn'); until('Отключён'); check('плоттер отключён', g.evaluate('__plot.closed') == 1 and not g.errs, g.errs); b.close()

# сайт, установленный как приложение: без сети и с «Поделиться»
def installed(p):
    log = []
    class Site(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.webmanifest': 'application/manifest+json'}
        def log_message(s, *a): log.append(f'{s.command} {s.path}')
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start(); at = f'http://127.0.0.1:{srv.server_port}/'
    b = p.chromium.launch(executable_path=CHROME, args=SOFT); c = b.new_context(viewport={'width': 1200, 'height': 900}); c.route('**/fonts.g*/**', lambda r: r.abort()); g = c.new_page(); g.goto(at); idle(g); g.wait_for_function("document.querySelector('link[rel=manifest]')"); s = c.new_cdp_session(g); time.sleep(.5)
    bad = s.send('Page.getAppManifest')['errors'], [e['errorId'] for e in s.send('Page.getInstallabilityErrors')['installabilityErrors'] if e['errorId'] != 'in-incognito']; check('можно установить как приложение', bad == ([], []), bad)
    g.reload(); idle(g); c.set_offline(True); srv.shutdown(); srv.server_close(); g.reload(); check('открывается без интернета', idle(g) and np.asarray(pic(g)).std() > 12); n = len(log)
    g.evaluate("() => { const f = document.createElement('form'), t = document.createElement('textarea'), i = document.createElement('input'), d = new DataTransfer(); f.method = 'POST'; f.action = './share'; f.enctype = 'multipart/form-data'; t.name = 'text'; i.type = 'file'; i.name = 'files'; d.items.add(new File(['# Из другого приложения'], 'лекция.md', { type: 'text/markdown' })); i.files = d.files; f.append(t, i); document.body.append(f); f.submit(); }"); g.wait_for_function("document.getElementById('text')?.value.startsWith('# Из другого')", timeout=15000); check('«Поделиться» принимает файл и ничего не отправляет', len(log) == n and '?' not in g.url, g.url); b.close()

with sync_playwright() as p:
    if not A.cpu: print('Плоттер и установка'); plotter(p); installed(p)
    if not A.cpu: print('С WebGL (программная видеокарта)'); suite(p, SOFT, True)
    if not A.gpu: print('Без WebGL'); suite(p, NOGL, False)
print(f'\nне прошло: {len(fails)}' + (': ' + ', '.join(fails) if fails else '')); sys.exit(1 if fails else 0)
