#!/usr/bin/env node
// Конспект от руки из командной строки. Пакеты не нужны, хватает Node 18+.
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), { load } = require('../tools/files.js'), { jpeg } = require('./jpeg.js'), { readPng } = require('./png.js');
const E = load(['run', 'DEF', 'PRESETS', 'PAPERS', 'PENS', 'INKS', 'MARKS', 'DESKS', 'natural', 'LAYOUT_KEYS', 'viewOf', 'STYLES', 'pdfOut', 'zipOut', 'pngOf', 'unzip', 'docxToMarkup', 'mdToMarkup', 'mdFlavor', 'csvToMarkup', 'cleanName', 'sketch', 'shrinkPic', 'unpackStrokes', 'checkProfile', 'mixProfiles', 'LIFTS']);
const HELP = `Конспект от руки

  node cli/konspekt.js конспект.md -o итог.pdf [параметры]

Вход:   .txt .md .csv .docx или файл проекта .json, сохранённый на странице
        картинки в .md и .docx — только PNG; остальные откройте на странице и сохраните проект
Выход:  .pdf .jpg .png .svg .gcode .zip (внутри zip — jpg или png, см. --zip)
        если листов несколько, к имени .jpg .png .svg .gcode добавится номер

  -o, --out ФАЙЛ        куда писать (по умолчанию рядом, .pdf)
  --look ВИД            photo — фото, scan — скан, clear — чернила без фона
  --paper БУМАГА        ${Object.keys(E.PAPERS).join(' ')}
  --pen РУЧКА           ${Object.keys(E.PENS).join(' ')}
  --ink ЦВЕТ            ${Object.keys(E.INKS).join(' ')}
  --scene КАДР          any sheet note spread close
  --light СВЕТ          any window lamp ceil sun flash
  --desk СТОЛ           any ${Object.keys(E.DESKS).join(' ')}
  --style СТИЛЬ         any ${Object.keys(E.STYLES).join(' ')}
  --writer N            номер почерка        --take N   другой дубль того же текста
  --shot N              номер снимка         --preset "${Object.keys(E.PRESETS).join('" | "')}"
  --bind ПЕРЕПЛЁТ       staple — тетрадь на скрепках, spiral — на пружине
  --fix КАК             strike — ошибки зачёркивать, white — замазывать, any — по-разному (сколько ошибок — errors)
  --thumb да            палец придерживает лист        --punch да    дырки от дырокола
  --dry 0.5             ручка кончается: от 0 до 1
  --hand ПОЧЕРК         cursive print mine
  --profile ФАЙЛ        свой почерк, записанный на странице; два файла через запятую — смешать, долю второго задаёт --set mix=0.3
  --set ключ=значение   любая другая настройка: size mess speed wave space nib errors tired abbr
                        wear bend crump shade tilt cam sides nums ruler indent dense chap objects accent mark
  --pages 1,3-5 или 7-  только эти листы     --dpi 300        точность скана
  --size 2250           короткая сторона фото в точках         --zip jpg|png
  --lift z|servo|m280   чем плоттер поднимает ручку, --up и --down — положения, --feed 2400 — мм в минуту
`;
function fail(s) { console.error('Ошибка: ' + s); process.exit(1); }

function parse(argv) {
  const o = { set: {}, src: null }, KEYS = { '-o': 'out', '--out': 'out', '--pages': 'pages', '--dpi': 'dpi', '--size': 'px', '--zip': 'zip', '--profile': 'profile', '--preset': 'preset', '--lift': 'lift', '--up': 'up', '--down': 'down', '--feed': 'feed' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], val = () => { if (i + 1 >= argv.length) fail(`после ${a} нужно значение`); return argv[++i]; };
    if (a === '-h' || a === '--help') { console.log(HELP); process.exit(0); } else if (KEYS[a]) o[KEYS[a]] = val();
    else if (a === '--set') { const m = /^([a-z]+)=(.*)$/i.exec(val()); if (!m) fail('--set ждёт вид ключ=значение'); o.set[m[1]] = m[2]; } else if (/^--[a-z]+$/.test(a) && a.slice(2) in E.DEF) o.set[a.slice(2)] = val();
    else if (a[0] === '-' && a.length > 1) fail(`не знаю параметр ${a}. Список: --help`); else if (o.src) fail(`лишний аргумент ${a}`); else o.src = a;
  }
  return o;
}
function typed(set, base) {
  const LIST = { style: { any: 1, ...E.STYLES }, paper: E.PAPERS, pen: E.PENS, ink: E.INKS, mark: E.MARKS, look: { photo: 1, scan: 1, clear: 1 }, scene: { any: 1, sheet: 1, note: 1, spread: 1, close: 1 }, light: { any: 1, window: 1, lamp: 1, ceil: 1, sun: 1, flash: 1 }, desk: { any: 1, ...E.DESKS }, hand: { cursive: 1, print: 1, mine: 1 }, accent: { none: 1, ...E.INKS }, fix: { strike: 1, white: 1, any: 1 }, bind: { staple: 1, spiral: 1 } }, r = { ...base };
  for (const k in set) { if (!(k in E.DEF)) fail(`нет настройки «${k}»`); const v = set[k], t = typeof E.DEF[k]; if (typeof v === t) r[k] = v; else if (t === 'number') { r[k] = Number(String(v).replace(',', '.')); if (!Number.isFinite(r[k])) fail(`${k}: нужно число, а не «${v}»`); } else if (t === 'boolean') r[k] = /^(1|true|yes|да|on)$/i.test(v); else r[k] = v; if (LIST[k] && !(r[k] in LIST[k])) fail(`${k}: «${r[k]}» нет, можно: ${Object.keys(LIST[k]).join(' ')}`); }
  return r;
}
async function input(file) {
  if (!fs.existsSync(file)) fail('нет файла ' + file); const b = fs.readFileSync(file), u8 = new Uint8Array(b.buffer, b.byteOffset, b.length);
  const pics = {}, lost = []; const take = (data, name) => { const k = E.cleanName(name).replace(/\.\w{2,5}$/, '').replace(/[()[\]|]/g, ' ').replace(/\s+/g, '-').slice(0, 40) || 'картинка'; if (pics[k]) return k; try { let { data: px, w, h } = readPng(Buffer.from(data)); const m = Math.max(w, h); if (m > 900) [px, w, h] = E.shrinkPic(px, w, h, Math.round(w * 900 / m)); const s = E.sketch(px, w, h); pics[k] = { r: s.r, d: s.d }; return k; } catch (e) { lost.push(`${name}: ${e.message}`); return null; } }, done = text => { for (const l of lost) console.error('Картинка пропущена — ' + l); return { text, pics: Object.keys(pics).length ? pics : null }; };
  if (b[0] === 0x50 && b[1] === 0x4b) { const F = await E.unzip(u8, z => zlib.inflateRawSync(z), n => /^word\/(document|numbering|styles)\.xml$|^word\/_rels\/document\.xml\.rels$/.test(n) || /^word\/media\//.test(n) && 'bin'); return done(E.docxToMarkup(F).replace(/^!\[\]\(([^)]+)\)$/gm, (_, n) => { const d = F['word/' + n.replace(/^\.?\//, '')], k = d && take(d, n); return k ? `![](${k})` : ''; })); }
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1251').decode(b); }
  if (/\.json$/i.test(file)) { const j = JSON.parse(t); if (j.app !== 'konspekt') fail('это не файл проекта'); return j; } if (/\.csv$/i.test(file)) return { text: E.csvToMarkup(t, path.basename(file, path.extname(file))) };
  if (/\.(md|markdown)$/i.test(file)) { const near = p => { if (/^https?:/.test(p)) return null; const f = path.resolve(path.dirname(file), decodeURIComponent(p.replace(/%(?![0-9a-f]{2})/gi, '%25'))); if (!fs.existsSync(f)) { lost.push(p + ': нет файла'); return null; } return take(fs.readFileSync(f), p); }; const own = /^```(рисунок|график|схема|геометрия|молекула|цепь|ноты)|\{\+|^>>\s|^><\s|\{(красным|синим|зел[её]ным|карандашом)\s*:|^:::/m.test(t); return done(own ? t.replace(/^!\[([^\]]*)\]\(([^)]+)\)$/gm, (_, a, p) => { const k = near(p); return k ? `![${a}](${k})` : ''; }) : E.mdToMarkup(t, { links: true, pic: near })); } return { text: t };
}
const plotOf = o => { const p = {}; if (o.lift) { if (!E.LIFTS[o.lift]) fail('--lift: можно ' + Object.keys(E.LIFTS).join(' ')); p.lift = o.lift; p.up = E.LIFTS[o.lift].up; p.down = E.LIFTS[o.lift].down; } for (const k of ['up', 'down', 'feed']) if (o[k] !== undefined) { p[k] = Number(o[k]); if (!Number.isFinite(p[k])) fail(`--${k}: нужно число`); } return p; };
const range = (s, n) => { if (!s) return Array.from({ length: n }, (_, i) => i); const o = []; for (const p of s.split(',')) { const m = /^(\d+)(?:(-)(\d*))?$/.exec(p.trim()); if (!m) fail('--pages: пример 1,3-5 или 7-'); for (let i = Math.max(1, +m[1]), e = Math.min(n, m[2] ? +(m[3] || n) : +m[1]); i <= e; i++) o.push(i - 1); } if (!o.length) fail(`таких листов нет, всего ${n}`); return o; };
// один лист: расчёт и упаковка
function make(job, view) {
  const [r] = E.run({ ...job.m, view }), px = r.buf && new Uint8ClampedArray(r.buf); if (r.text !== undefined) return { data: Buffer.from(r.text) }; const f = job.fmt, dpi = job.m.st.look === 'photo' ? Math.round(r.w / r.mm[0] * 25.4) : job.m.dpi;
  if (f === 'png') return { data: E.pngOf(px, r.w, r.h, dpi, b => zlib.deflateSync(b, { level: 6 }), job.m.st.look === 'clear') };
  if (job.m.st.look === 'clear') for (let i = 0; i < px.length; i += 4) { const a = px[i + 3] / 255; for (let c = 0; c < 3; c++) px[i + c] = px[i + c] * a + 255 * (1 - a); } return { data: jpeg(px, r.w, r.h, 92, dpi), w: r.w, h: r.h, mm: r.mm };
}
async function main() {
  const o = parse(process.argv.slice(2)); if (!o.src) { console.log(HELP); return; } const src = await input(o.src); let set = typed(src.set || {}, E.DEF); if (o.preset) { if (!E.PRESETS[o.preset]) fail('нет такого набора: ' + o.preset); set = { ...set, ...E.PRESETS[o.preset] }; }
  set = typed(o.set, set); if ('writer' in o.set || 'style' in o.set || 'hand' in o.set) { const q = E.natural(set.writer, set.style === 'any' ? undefined : set.style); if (set.hand === 'print') q.slant = Math.round(q.slant * .45); for (const k in q) if (!(k in o.set)) set[k] = q[k]; } const people = (o.profile ? o.profile.split(',').map(f => { let p = null; try { p = E.checkProfile(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch (e) { fail(`${f}: ${e.message}`); } return p || fail(f + ': в этом файле нет почерка'); }) : [src.profile, ...(src.profiles || [])].map(p => E.checkProfile(p)).filter(Boolean)); let profile = people[0] || null; if (o.profile && !('hand' in o.set)) set.hand = 'mine'; if (set.hand === 'mine' && !profile) fail('для --hand mine нужен --profile');
  const other = people[1] || null; if (profile && set.mix && (other || set.mixId === 'style')) profile = E.mixProfiles(profile, other, set.mix, set.writer); // буквы двух людей или своего почерка и готового стиля
  const out = o.out || o.src.replace(/\.[^.]+$/, '') + '.pdf', ext = path.extname(out).slice(1).toLowerCase(), kind = { pdf: 'jpg', jpg: 'jpg', jpeg: 'jpg', png: 'png', svg: 'svg', gcode: 'gcode', zip: o.zip || (set.look === 'photo' ? 'jpg' : 'png') }[ext]; if (!kind || !['jpg', 'png', 'svg', 'gcode'].includes(kind)) fail('не знаю формат .' + ext);
  const vec = kind === 'svg' || kind === 'gcode', st = { ...set, who: set.writer }; if (vec) st.look = 'scan'; const m = { text: src.text.trim() ? src.text : ' ', pics: src.pics || null, st, w: { seed: set.writer, style: set.style === 'any' ? undefined : set.style, slant: set.slant, join: set.join, hand: set.hand, profile: set.hand === 'mine' ? profile : null }, plot: plotOf(o), want: vec ? kind : 'image', dpi: +o.dpi || 300, size: +o.px || 2250 };
  if (!(m.dpi >= 30 && m.dpi <= 1200)) fail('--dpi от 30 до 1200'); if (!(m.size >= 200 && m.size <= 6000)) fail('--size от 200 до 6000');
  const n = E.run({ ...m, want: 'info', view: 0 })[0].view.count, L = range(o.pages, n), job = { m, fmt: kind }, res = new Map(), t0 = Date.now(); let next = 0, done = 0;
  // листы пишутся на диск по порядку сразу, как готовы: сотни страниц не копятся в памяти
  const digits = Math.max(2, String(n).length), two = i => String(i + 1).padStart(digits, '0'), made = [], pack = ext === 'pdf' ? E.pdfOut() : ext === 'zip' ? E.zipOut() : null, fd = pack ? fs.openSync(out, 'w') : 0, flush = P => { for (const u of P) fs.writeSync(fd, u); }; let wrote = 0;
  const put = (i, r) => { res.set(i, r); while (res.has(wrote)) { const q = res.get(wrote), v = L[wrote]; res.delete(wrote++); if (pack) { if (ext === 'pdf') pack.add(q); else pack.add(`${two(v)}.${kind}`, q.data); flush(pack.take()); } else { const f = L.length === 1 ? out : out.replace(/(\.[^.]+)$/, `-${two(v)}$1`); fs.writeFileSync(f, q.data); made.push(f); } } done++; if (process.stderr.isTTY) process.stderr.write(`\rлист ${done} из ${L.length}  `); }, T = vec ? 1 : Math.min(L.length, Math.max(1, os.cpus().length), 8);
  if (T === 1) L.forEach((v, i) => put(i, make(job, v)));
  else await Promise.all(Array.from({ length: T }, () => new Promise((ok, bad) => { const w = new Worker(__filename, { workerData: job }), give = () => { if (next >= L.length) { w.terminate(); ok(); } else w.postMessage([next, L[next++]]); }; w.on('message', ([i, r]) => { try { put(i, r); } catch (e) { return bad(e); } give(); }); w.on('error', bad); give(); })));
  if (process.stderr.isTTY) process.stderr.write('\r'); if (pack) { flush(pack.end()); fs.closeSync(fd); made.push(out); }
  console.log(`${made.join('\n')}\nлистов: ${L.length}, ${((Date.now() - t0) / 1000).toFixed(1)} с`);
}
if (isMainThread) main().catch(e => fail(e.message || e)); else parentPort.on('message', ([i, v]) => parentPort.postMessage([i, make(workerData, v)]));
