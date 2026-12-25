const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const KEY = 'konspekt3', HKEY = 'konspekt3-hand', pc = v => Math.round(v * 100) + '%';

/* ── что можно настроить: [ключ, название, раздел, варианты] ── */
const COLORS = { blue: 'Синие', navy: 'Тёмно-синие', black: 'Чёрные', violet: 'Фиолетовые' };
const SEG = [
  ['style', 'Стиль', 'hand', { any: 'Любой', ...Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, v.name])) }], ['hand', 'Склад письма', 'hand', { cursive: 'Письменный', print: 'Полупечатный', mine: 'Мой' }], ['fix', 'Ошибки', 'hand', { strike: 'Зачёркивать', white: 'Замазывать', any: 'По-разному' }],
  ['paper', 'Бумага', 'page', { grid: 'Тетрадь, клетка', gridm: 'Клетка с полями', line: 'Тетрадь, линейка', a4grid: 'А4, клетка', a4line: 'А4, линейка', dot: 'А5, точка', a4: 'А4, чистый' }], ['bind', 'Тетрадь', 'page', { staple: 'На скрепках', spiral: 'На пружине' }],
  ['pen', 'Чем писать', 'page', { ball: 'Шариковая', gel: 'Гелевая', fountain: 'Перьевая', pencil: 'Карандаш' }], ['ink', 'Чернила', 'page', COLORS],
  ['accent', 'Заголовки и рамки', 'page', { none: 'Как текст', red: 'Красным', green: 'Зелёным', violet: 'Фиолетовым' }], ['mark', 'Маркер', 'page', { yellow: 'Жёлтый', green: 'Зелёный', pink: 'Розовый', orange: 'Оранжевый', blue: 'Голубой' }],
  ['look', 'Что получить', 'shot', { photo: 'Фото', scan: 'Скан', clear: 'Без фона' }],
  ['scene', 'Что в кадре', 'photo', { any: 'Случайно', sheet: 'Лист на столе', note: 'Тетрадь', spread: 'Разворот', close: 'Вплотную' }], ['light', 'Свет', 'photo', { any: 'Случайно', window: 'Окно', lamp: 'Лампа', ceil: 'Потолок', sun: 'Солнце', flash: 'Вспышка' }], ['desk', 'Стол', 'photo', { any: 'Случайно', ...DESKS }]
];
const SL = [
  ['size', 'Высота букв', 1.8, 4, .1, v => v.toFixed(1).replace('.', ',') + ' мм', 'hand'], ['slant', 'Наклон', -20, 40, 1, v => Math.round(v) + '°', 'hand'], ['join', 'Слитность', 0, 1, .05, pc, 'hand'], ['mess', 'Небрежность', 0, 1, .05, pc, 'hand'], ['speed', 'Скорость руки', 0, 1, .05, pc, 'hand'], ['wave', 'Кривизна строк', 0, 1, .05, pc, 'hand'], ['space', 'Пробелы', .6, 1.6, .05, pc, 'hand'], ['nib', 'Толщина линии', .6, 1.6, .05, pc, 'hand'], ['errors', 'Помарки', 0, 1, .05, pc, 'hand'], ['tired', 'Усталость к концу', 0, 1, .05, pc, 'hand'], ['abbr', 'Сокращать слова', 0, 1, .05, pc, 'hand'], ['dry', 'Ручка кончается', 0, 1, .05, pc, 'hand'],
  ['wear', 'Потёртость и пятна', 0, 1, .05, pc, 'page'],
  ['bend', 'Изгибы листа', 0, 1, .05, pc, 'photo'], ['crump', 'Помятость', 0, 1, .05, pc, 'photo'], ['shade', 'Тени от рук и окна', 0, 1, .05, pc, 'photo'], ['tilt', 'Угол съёмки', 0, 1, .05, pc, 'photo'], ['cam', 'Шум и размытие', 0, 1, .05, pc, 'photo']
];
const CK = [['sides', 'Писать на обеих сторонах листа', 'page'], ['nums', 'Номера страниц', 'page'], ['ruler', 'Таблицы и рамки по линейке', 'page'], ['chap', 'Каждую тему — с новой страницы', 'page'], ['indent', 'Красная строка', 'page'], ['dense', 'Плотно: писать на каждой линии', 'page'], ['punch', 'Дырки от дырокола', 'page'], ['objects', 'Ручка, карандаш и другие вещи рядом', 'photo'], ['thumb', 'Палец придерживает лист', 'photo']];
/* ── конспекты: у каждого свой текст и свои настройки ── */
let docs = [], cur = 0, S = { ...DEF, text: '' }, mine = null, pages = 1, zoom = false, saveT = 0;
const clean = o => { const r = {}; for (const k in DEF) r[k] = o && typeof o[k] === typeof DEF[k] ? o[k] : DEF[k]; for (const [k, , , v] of SEG) if (!(r[k] in v)) r[k] = DEF[k]; for (const [k, , a, b] of SL) r[k] = Math.max(a, Math.min(b, r[k])); r.page = Math.max(0, Math.floor(r.page) || 0); return r; };
const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
function stash() { const { text, ...set } = S; docs[cur] = { ...docs[cur], text, set }; }
// картинки лежат рядом с текстом конспекта; рисовальщику отдаём только те, на которые текст ссылается
let picRev = 0, _pk = '', _pu = null; const pics = () => docs[cur]?.pics || {}; function picsUsed() { const k = tid() + '.' + picRev + '.' + cur; if (k !== _pk) { _pk = k; _pu = null; const P = pics(); if (Object.keys(P).length) for (const n in P) if (S.text.includes('](' + n + ')')) (_pu ??= {})[n] = { r: P[n].r, d: P[n].d }; } return _pu; }
function picAdd(name, p) { let n = String(name).replace(/\.\w{2,5}$/, '').replace(/[()[\]|\n]/g, ' ').replace(/\s+/g, '-').slice(0, 40) || 'картинка', k = n, i = 2; const P = (docs[cur].pics ??= {}); while (P[k] && P[k].d !== p.d) k = n + '-' + i++; P[k] = p; picRev++; return k; }
const goodPics = o => { const r = {}; for (const n in o || {}) { const p = o[n]; try { if (p && typeof p.d === 'string' && p.r > 0 && p.r < 50) { unpackStrokes(p.d); r[n] = { r: +p.r, d: p.d, mode: p.mode, o: p.o, src: /^data:image\/(jpeg|png|webp);base64,/.test(p.src || '') ? p.src : undefined }; } } catch (e) {} } return r; };
// большие тексты и картинки не помещаются в localStorage, поэтому основное хранилище — IndexedDB, а небольшое дублируется
const db = new Promise(res => { try { const q = indexedDB.open('konspekt', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => res(q.result); q.onerror = q.onblocked = () => res(null); } catch (e) { res(null); } });
const idb = async (rw, f) => { const d = await db; return d && new Promise(res => { try { const t = d.transaction('kv', rw), q = f(t.objectStore('kv')); t.oncomplete = () => res(q.result === undefined ? true : q.result); t.onerror = t.onabort = () => res(null); } catch (e) { res(null); } }); };
async function persist() {
  stash(); const v = { docs, cur, t: Date.now() }; let ok = false; try { if (docs.reduce((s, d) => s + d.text.length + Object.values(d.pics || {}).reduce((a, p) => a + p.d.length + (p.src || '').length, 0), 0) < 1e6) { localStorage.setItem(KEY, JSON.stringify(v)); ok = true; } else localStorage.removeItem(KEY); } catch (e) {}
  const w = await idb('readwrite', s => s.put(v, KEY)); if (!w && !ok) note('Браузер не дал сохранить конспект: место закончилось. Скачайте проект файлом.');
}
function use(i) { cur = i; range = [0, 0]; const d = docs[i]; S = { ...clean(d.set), text: d.text }; hist.length = 0; sync(); change(); }
function addDoc(name, text, set, pic) { stash(); docs.push({ id: newId(), name: uniq(name), text, set: clean(set || { ...S, page: 0 }), pics: pic }); zoom = false; use(docs.length - 1); }
const uniq = n => { n = String(n).trim().slice(0, 80) || 'Без названия'; let k = n, i = 2; while (docs.some(d => d.name === k)) k = n + ' ' + i++; return k; };

/* ── фоновый поток раскладывает текст и пишет чернила; если он недоступен, считаем здесь ── */
let W = null, W2 = null, seq = 0; const wait = new Map(), src = ['engine', 'workerTail'].map(i => $(i).textContent).join('\n');
function mk() { try { const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); w.onmessage = e => { const d = e.data; if (d.extra) { if (d.extra === inkId && gpu && !exporting) { upExtras(d); request(); } return; } const f = wait.get(d.id); wait.delete(d.id); f && f(d); }; w.onerror = () => { W = null; const q = [...wait]; wait.clear(); for (const [, f] of q) f({ retry: true }); }; return w; } catch (e) { return null; } }
W = mk();
const local = m => { try { return { id: m.id, ...run({ ...m, all: true })[0] }; } catch (e) { return { err: e.message }; } };
const INKK = [...new Set([...LAYOUT_KEYS, 'pen', 'nib', 'wear'])], SHOTK = ['look', 'shot', 'scene', 'light', 'desk', 'bend', 'crump', 'shade', 'tilt', 'cam', 'objects', 'thumb'];
function stOf(x) { const st = { who: S.writer }; for (const k of [...INKK, ...SHOTK]) st[k] = S[k]; return { ...st, ...x }; }
const isMine = () => S.hand === 'mine' && !!mine && Object.keys(mine.letters).length > 0, isPhoto = () => S.look === 'photo', isSpread = () => isPhoto() && S.scene === 'spread' && !!PAPERS[S.paper].book, pairs = () => isSpread() && S.sides, viewIx = () => pairs() ? Math.ceil(S.page / 2) : S.page;
const styleArg = () => S.style === 'any' ? undefined : S.style, writerOf = () => ({ seed: S.writer, style: styleArg(), slant: S.slant, join: S.join, hand: S.hand === 'mine' && !isMine() ? 'cursive' : S.hand, profile: isMine() ? mine : null });
function ask(o) { const m = { id: ++seq, text: S.text.trim() ? S.text : ' ', st: stOf(), w: writerOf(), view: viewIx(), pics: picsUsed(), pv: picsUsed() ? cur + '.' + picRev : 0, ...o }; const w = o.back ? W2 ??= mk() || W : W; return new Promise(res => { if (!w) { setTimeout(() => res(local(m)), 10); return; } wait.set(m.id, r => res(r.retry ? local(m) : r)); w.postMessage(m); }); }

/* ── показ: видеокарта рисует снимок, чернила приходят из фонового потока ── */
let mode = 'boot', early = null, gpu = null, cv = $('cv'), raf = 0, zoomAt = null, exporting = false, ink = null, inkId = 0, inkBusy = false, painted = '', painting = false, again = false, cost = 0, idle = 0, noteT = -1e9;
let _lt = null, _ti = 0; const tid = () => { if (S.text !== _lt) { _lt = S.text; _ti++; } return _ti; }; // номер правки: огромный текст не сравниваем целиком
const say = t => { $('msg').textContent = t; }, note = t => { say(t); noteT = performance.now(); };
const layKey = () => JSON.stringify([tid(), picRev, S.writer, S.style, S.slant, S.join, S.hand, isMine() ? mine.id + '.' + mine.rev : '', ...LAYOUT_KEYS.map(k => S[k])]);
const inkKey = () => JSON.stringify([tid(), picRev, S.writer, S.style, S.slant, S.join, S.hand, isMine() ? mine.id + '.' + mine.rev : '', isPhoto(), isSpread(), viewIx(), ...INKK.map(k => S[k])]), needDpi = () => zoom ? 300 : isSpread() ? 170 : 200;
function upInk(r, k, dpi) { gpu.ink('D', r.D); gpu.ink('DB', null); gpu.ink('DP', null); ink = { key: k, paper: r.paper, spread: r.view.spread, flip: r.view.flip, leaf: r.view.v, low: r.low, side: r.side, dpi, n: (ink?.n || 0) + 1 }; upExtras(r); }
function upExtras(r) { for (const k of ['DB', 'DP']) if (k in r) gpu.ink(k, r[k]); if (ink) ink.n++; }
function request() { if (!raf) raf = requestAnimationFrame(frame); }
function frame() { raf = 0; if (exporting) return; if (mode === 'cpu') return void cpuDraw(); if (mode === 'boot') { if (!early) getInk(); return; } if (ink?.key !== inkKey() || ink.dpi < needDpi()) getInk(); if (ink && ink.paper === S.paper && ink.spread === isSpread()) paint(false); }
// сколько всего страниц: на большом тексте это считает второй поток, картинка его не ждёт
let more = false, counted = '', counting = false, countT = 0; const pend = () => more || S.text.length > 12000 && counted !== layKey();
const seen = r => { const k = layKey(); if (!r.more) { pages = r.pages; more = false; counted = k; S.page = Math.min(S.page, pages - 1); } else if (counted === k) { more = false; } else { more = true; pages = Math.max(r.pages, S.page + 1); clearTimeout(countT); countT = setTimeout(count, 500); } };
async function count() { if (counting) return; counting = true; const k = layKey(), r = await ask({ want: 'info', back: true }); counting = false; if (layKey() !== k) { if (more) countT = setTimeout(count, 300); return; } if (r.err) return; const far = S.page > r.pages - 1; pages = r.pages; more = false; counted = k; if (far) { S.page = pages - 1; request(); } info(); }
// чернила: в работе всегда один запрос, готовый результат показываем обязательно, затем берём самый свежий
async function getInk() {
  if (inkBusy) return; inkBusy = true; $('wrap').classList.add('busy'); const dpi = needDpi(), key = inkKey(), p = ask({ want: 'ink', dpi, quick: true, all: mode === 'boot' }); inkId = seq; const r = await p; inkBusy = false;
  if (r.err) { say('Не получилось написать: ' + r.err); $('wrap').classList.remove('busy'); return; }
  const put = () => { const same = key === inkKey(); if (same) seen(r); upInk(r, same ? inkKey() : key, dpi); if (ink.key === inkKey()) $('wrap').classList.remove('busy'); info(); request(); };
  if (mode === 'boot') { early = put; return; } if (exporting || !gpu) return; put(); if (ink.key === inkKey()) $('wrap').classList.remove('busy');
}
const boxW = () => cv.parentNode.clientWidth * Math.min(3, devicePixelRatio || 1), AR = () => isSpread() ? 4 / 3 : 1;
function width() { return zoom ? (isSpread() ? 1700 : 2000) : Math.round(Math.max(isSpread() ? 560 : 700, Math.min(1600, boxW() / AR()))); } // короткая сторона снимка
function scanS() { return zoom ? 300 / 25.4 : Math.max(4.3, Math.min(300 / 25.4, boxW() / PAPERS[S.paper].w)); }
function toSpot() { if (!zoomAt) return; const b = $('wrap'); b.scrollLeft = zoomAt[0] * cv.offsetWidth - b.clientWidth / 2; b.scrollTop = zoomAt[1] * cv.offsetHeight - b.clientHeight / 2; zoomAt = null; }
// кадр: пока видеокарта занята, копим один следующий; на слабой карте сначала быстрый черновик, через мгновение чистовик
async function paint(fine) {
  if (exporting || !gpu || !ink) return; const ph = isPhoto(), full = ph ? width() : 0; let w = full; if (ph && !fine && cost > 0) { const t = cost * full * full * 4 / 3; if (t > 70) w = Math.max(380, Math.round(full * Math.sqrt(70 / t))); }
  const k = JSON.stringify([ink.n, w, zoom, ph ? 0 : scanS(), ...SHOTK.map(k => S[k]), S.pen, S.ink, S.wear]); if (k === painted) return;
  if (painting) { again = true; return; } painting = true; painted = k; clearTimeout(idle); $('wrap').classList.add('draft'); // пока снимок не готов начисто
  try {
    const st = stOf({ leaf: ink.leaf }), R = ph ? gpu.photo(st, w, { flip: ink.flip, low: ink.low, side: ink.side, quick: w < full }) : gpu.scan(st, scanS(), { verso: ink.flip }); cv.style.width = zoom ? (ph ? full * AR() : R.w) + 'px' : ''; $('wrap').classList.toggle('land', isSpread());
    const ms = await gpu.done1(); if (w === full && gpu?.par) gpu.extra(); if (ph && w > 300) { const q = ms / (w * w * 4 / 3); cost = cost ? cost * .6 + q * .4 : q; } toSpot(); $('wrap').classList.toggle('draft', w < full); if (w < full) idle = setTimeout(() => paint(true), 160);
  } catch (e) { console.error(e); painting = false; toCPU(); return; }
  painting = false; if (again) { again = false; request(); }
}
const SKIP = new Set([...'\\{}^_&#|`$~[]']); let _miss = [-1, []]; const missing = () => { if (_miss[0] !== tid()) _miss = [tid(), [...new Set(S.text)].filter(c => !/\s/.test(c) && !SKIP.has(c) && !G[c] && !G[c.toLowerCase()] && !(isMine() && mine.letters[c]))]; return _miss[1]; };
const plural = (n, a, b, c) => { const d = n % 100, e = n % 10; return `${n.toLocaleString('ru')} ${d > 10 && d < 20 || e > 4 || !e ? c : e === 1 ? a : b}`; };
function info() {
  const two = pairs(), a = two ? Math.ceil(S.page / 2) * 2 : S.page + 1; if (document.activeElement !== $('pageNo')) $('pageNo').value = two ? Math.max(1, Math.min(a, pages)) : a; $('pageOf').textContent = (two && a && a < pages ? `и ${a + 1} ` : '') + 'из ' + (pend() ? '…' : pages);
  $('prev').disabled = viewIx() < 1; $('next').disabled = !pend() && viewIx() >= (two ? Math.floor(pages / 2) : pages - 1);
  const sheets = S.sides ? Math.ceil(pages / 2) : pages, book = PAPERS[S.paper].book, n = [12, 18, 24, 36, 48, 60, 80, 96].find(q => q >= sheets); $('stat').textContent = plural(S.text.length, 'знак', 'знака', 'знаков') + (pend() ? ', считаю страницы…' : `, ${plural(pages, 'страница', 'страницы', 'страниц')}, ${plural(sheets, 'лист', 'листа', 'листов')}` + (book && pages > 6 ? n ? `: войдёт в тетрадь на ${n} листов` : `: это ${plural(Math.ceil(sheets / 96), 'тетрадь', 'тетради', 'тетрадей')} по 96 листов` : ''));
  if (performance.now() - noteT < 5000) return; let t = zoom ? 'Крупный план. Нажмите на лист, чтобы вернуться.' : 'Нажмите на лист, чтобы рассмотреть вблизи.'; const no = missing(); if (no.length) t += ' Эти символы писать не умею, пропустил: ' + no.slice(0, 12).join(' '); if (mode === 'cpu') t += ' Видеокарта браузеру недоступна, поэтому рисую медленнее.'; say(t);
}
function goPage(n) { S.page = Math.max(0, pend() ? n - 1 : Math.min(pages, n) - 1) || 0; change(); }
$('pageNo').onfocus = e => e.target.select(); $('pageNo').onchange = e => { const n = parseInt(e.target.value, 10); e.target.blur(); if (n > 0) goPage(n); else info(); }; $('pageNo').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };

/* ── все страницы: миниатюры рисуются, когда до них докрутили ── */
let gridOn = false, gridSee = null, gridQ = [], gridBusy = false;
async function gridNext() { if (gridBusy) return; gridBusy = true; while (gridOn && gridQ.length) { const b = gridQ.pop(); if (b.done) continue; b.done = true; const k = b.key, r = await ask({ want: 'image', back: true, view: +b.dataset.g, dpi: 36, st: stOf({ look: 'scan' }) }); if (!r.err && gridOn && b.key === k) { const c = b.firstChild; c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.buf), r.w, r.h), 0, 0); } } gridBusy = false; }
async function grid(on) {
  gridOn = on; $('all').setAttribute('aria-pressed', on); $('grid').hidden = !on; $('wrap').hidden = on; gridSee?.disconnect(); gridQ = []; if (!on) { $('grid').innerHTML = ''; request(); return; }
  if (pend()) { say('Считаю страницы…'); while (pend() && gridOn) await new Promise(f => setTimeout(f, 100)); } if (!gridOn) return; const pg = PAPERS[S.paper], cur1 = S.page; $('grid').innerHTML = Array.from({ length: pages }, (_, i) => `<button class="th" type="button" data-g="${i}" aria-current="${i === cur1}" aria-label="Страница ${i + 1}"><canvas width="${pg.w}" height="${pg.h}"></canvas>${i + 1}</button>`).join('');
  gridSee = new IntersectionObserver(E => { for (const e of E) if (e.isIntersecting && !e.target.done) gridQ.unshift(e.target); gridNext(); }, { root: $('grid'), rootMargin: '200px' }); for (const b of $('grid').children) { b.key = layKey(); gridSee.observe(b); } $('grid').children[cur1]?.scrollIntoView({ block: 'center' }); say('Нажмите на страницу, чтобы открыть её.');
}
$('all').onclick = () => { zoom = false; $('wrap').classList.remove('zoom'); grid(!gridOn); }; $('grid').onclick = e => { const b = e.target.closest('.th'); if (b) { grid(false); goPage(+b.dataset.g + 1); } };

/* запасной путь: всё рисует процессор */
let cpuOn = false, cpuDirty = false;
async function cpuDraw() {
  if (cpuOn) { cpuDirty = true; return; } cpuOn = true; $('wrap').classList.add('busy');
  do { cpuDirty = false; const f = isSpread() ? .75 : 1; for (const q of isPhoto() ? [360 * f, zoom ? 1600 * f : Math.min(900 * f, width())] : [zoom ? 300 : 150]) {
    const key = inkKey(), r = await ask({ want: 'image', quick: true, dpi: q, size: Math.round(q) }); if (exporting) break; if (r.err) { say('Не получилось нарисовать: ' + r.err); break; } if (key === inkKey()) seen(r); cv.width = r.w; cv.height = r.h; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.buf), r.w, r.h), 0, 0); $('wrap').classList.toggle('land', r.w > r.h); cv.style.width = zoom ? (isPhoto() ? 1600 : r.w) + 'px' : ''; info(); if (cpuDirty) break; } } while (cpuDirty && !exporting);
  toSpot(); cpuOn = false; if (!exporting) $('wrap').classList.remove('busy');
}
function toCPU() { gpu = null; mode = 'cpu'; const c = cv.cloneNode(); cv.replaceWith(c); cv = c; bindCv(); request(); }
async function boot() { mode = 'boot'; early = null; noteT = -1e9; say('Готовлю видеокарту…'); request(); try { const g = new GpuPhoto(cv); await g.ready(); gpu = g; mode = 'gpu'; ink = null; painted = ''; if (early) { early(); early = null; } } catch (e) { console.warn(e); toCPU(); return; } request(); }
function change() { if (gridOn) grid(false); noteT = -1e9; if (mode !== 'boot') info(); $('wrap').classList.toggle('clear', S.look === 'clear'); $('wrap').classList.toggle('zoom', zoom); clearTimeout(saveT); saveT = setTimeout(persist, 400); request(); }
addEventListener('resize', request); addEventListener('pagehide', () => { clearTimeout(saveT); persist(); });

/* ── панель ── */
const segH = ([k, n, , o]) => { const c = Object.keys(o).length; return `<div class="row" id="r-${k}"><span id="l-${k}">${n}</span><div class="seg${c === 4 || (c > 6) ? ' q' : c > 4 ? ' t' : ''}" role="group" aria-labelledby="l-${k}">${Object.entries(o).map(([v, t]) => `<button type="button" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`; };
const slH = ([k, n, a, b, s]) => `<label class="sl" id="r-${k}" for="s-${k}"><span>${n}</span><input type="range" id="s-${k}" data-k="${k}" min="${a}" max="${b}" step="${s}"><output id="o-${k}" for="s-${k}"></output></label>`;
const group = g => SEG.filter(x => x[2] === g).map(segH).join('') + (SL.some(x => x[6] === g) ? `<div class="sls">${SL.filter(x => x[6] === g).map(slH).join('')}</div>` : '') + (CK.some(x => x[2] === g) ? `<div>${CK.filter(x => x[2] === g).map(([k, n]) => `<label class="ck"><input type="checkbox" data-c="${k}">${n}</label>`).join('')}</div>` : '');
$('p-hand').innerHTML = `<div class="row"><span id="l-pre">Кто пишет</span><div class="seg q" role="group" aria-labelledby="l-pre">${Object.keys(PRESETS).map(n => `<button type="button" data-p="${n}">${n}</button>`).join('')}</div></div><div class="num" id="r-writer"><label for="writer">Почерк №</label><input type="number" id="writer" min="1" max="999999" inputmode="numeric"><span class="hint">один номер — один человек</span></div>` + group('hand').replace('<div class="sls">', '<button class="btn" id="ownOpen">Записать мой почерк</button><div class="sls">');
$('p-page').innerHTML = group('page'); $('p-shot').innerHTML = group('shot') + `<div id="g-photo" class="tab">${group('photo')}</div><p class="hint" id="noPhoto">Скан и чернила без фона не зависят от света и стола. «Без фона» удобно накладывать на свою фотографию или бланк.</p>`;
function sync() {
  if ($('text').value !== S.text) { $('text').value = S.text; insLater(); } $('writer').value = S.writer;
  for (const b of document.querySelectorAll('.panel [data-k][data-v]')) b.setAttribute('aria-pressed', S[b.dataset.k] === b.dataset.v); for (const b of document.querySelectorAll('.panel [data-c]')) b.checked = S[b.dataset.c]; for (const b of document.querySelectorAll('.panel [data-p]')) b.setAttribute('aria-pressed', Object.entries(PRESETS[b.dataset.p]).every(([k, v]) => S[k] === v));
  for (const [k, , , , , f] of SL) { $('s-' + k).value = S[k]; $('o-' + k).textContent = f(+S[k]); }
  const f = isPhoto(); $('g-photo').hidden = !f; $('noPhoto').hidden = f; $('newShot').hidden = !f; $('newWriter').hidden = $('r-writer').hidden = $('r-slant').hidden = isMine(); $('ownOpen').textContent = mine && Object.keys(mine.letters).length ? 'Дописать мой почерк' : 'Записать мой почерк'; $('undo').disabled = !hist.length;
  $('r-bind').hidden = !PAPERS[S.paper].book; for (const b of document.querySelectorAll('[data-k=scene]')) b.hidden = !PAPERS[S.paper].book && (b.dataset.v === 'note' || b.dataset.v === 'spread');
  $('doc').innerHTML = docs.map((d, i) => `<option value="${i}"${i === cur ? ' selected' : ''}>${esc(d.name)}</option>`).join(''); $('docName').value = docs[cur]?.name || ''; $('docDel').disabled = docs.length < 2; menuH();
}
const hist = []; function remember() { hist.push({ writer: S.writer, slant: S.slant, join: S.join, take: S.take, shot: S.shot }); if (hist.length > 60) hist.shift(); }
$('panel').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) { S[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'style' || b.dataset.k === 'hand') Object.assign(S, bend()); sync(); change(); if (b.dataset.v === 'mine' && !isMine()) openOwn(); } else if (b.dataset.p) { Object.assign(S, PRESETS[b.dataset.p]); sync(); change(); } });
$('panel').addEventListener('input', e => { const t = e.target; if (t.dataset.k) S[t.dataset.k] = +t.value; else if (t.dataset.c) S[t.dataset.c] = t.checked; else return; sync(); change(); });
$('text').onpaste = e => { const f = [...e.clipboardData?.files || []].find(isPic); if (f && !e.clipboardData.getData('text/plain')) { e.preventDefault(); openEditor('pic', null, { file: f }); } };
$('text').oninput = e => { S.text = e.target.value; insLater(); change(); };
const rnd = n => 1 + Math.floor(Math.random() * n);
const bend = () => { const q = natural(S.writer, styleArg()); if (S.hand === 'print') q.slant = Math.round(q.slant * .45); return q; }; // наклон и слитность этого человека
function setWriter(n) { remember(); S.writer = Math.max(1, Math.min(999999, Math.round(n) || 1)); Object.assign(S, bend()); sync(); change(); }
$('newWriter').onclick = () => setWriter(rnd(99999)); $('writer').onchange = e => setWriter(+e.target.value);
$('newTake').onclick = () => { remember(); S.take = rnd(1e6); sync(); change(); }; $('newShot').onclick = () => { remember(); S.shot = rnd(1e6); sync(); change(); }; $('undo').onclick = () => { const h = hist.pop(); if (h) { Object.assign(S, h); sync(); change(); } };
const step = d => { S.page = Math.max(0, pairs() ? (viewIx() + d) * 2 : S.page + d); if (pairs() && !pend() && S.page >= pages) S.page = pages - 1; change(); }; $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
const tabs = [...document.querySelectorAll('[role=tab]')]; function tab(b, focus) { for (const t of tabs) { const on = t === b; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(t.getAttribute('aria-controls')).hidden = !on; } if (focus) b.focus(); }
for (const t of tabs) { t.onclick = () => tab(t); t.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) tab(tabs[(tabs.indexOf(t) + d + 4) % 4], true); }; } tab(tabs[0]);
function bindCv() { cv.onclick = e => { const b = cv.getBoundingClientRect(); zoom = !zoom; zoomAt = zoom ? [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] : null; change(); }; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gpu = null; mode = 'boot'; }); cv.addEventListener('webglcontextrestored', () => boot()); }
bindCv();

/* ── редактор: кнопки разметки ── */
const TX = $('text');
function insert(s, a, b) { // через execCommand, чтобы работала отмена Ctrl+Z
  TX.focus(); const p = TX.selectionStart; let ok = false; try { ok = document.execCommand('insertText', false, s); } catch (e) {} if (!ok) TX.setRangeText(s, TX.selectionStart, TX.selectionEnd, 'end'); if (a !== undefined) TX.setSelectionRange(p + a, p + (b ?? a)); S.text = TX.value; insLater(); change();
}
const wrapS = (l, r, ph) => () => { const s = TX.value.slice(TX.selectionStart, TX.selectionEnd), t = s || ph; insert(l + t + r, l.length, l.length + t.length); };
const lines = f => () => { const v = TX.value; let a = TX.selectionStart, b = TX.selectionEnd; a = v.lastIndexOf('\n', a - 1) + 1; b = v.indexOf('\n', Math.max(a, b - 1)); if (b < 0) b = v.length; TX.setSelectionRange(a, b); const s = f(v.slice(a, b)); insert(s, 0, s.length); };
const blockS = s => () => { const v = TX.value, a = TX.selectionEnd; TX.setSelectionRange(a, a); const pre = a && v[a - 1] !== '\n' ? '\n\n' : a > 1 && v[a - 2] !== '\n' ? '\n' : ''; insert(pre + s + '\n'); };
const TOOLS = [['Заголовок', lines(s => /^# /.test(s) ? s.replace(/^#+ /, '## ') : /^## /.test(s) ? s.replace(/^#+ /, '') : '# ' + (s || 'Тема')), 'Ещё одно нажатие делает подзаголовок'], ['<b>Ж</b>', wrapS('**', '**', 'важное'), 'Обвести, сделать жирнее'], ['<u>Ч</u>', wrapS('__', '__', 'подчеркнуть'), 'Подчеркнуть'], ['<mark>Маркер</mark>', wrapS('==', '==', 'выделить'), 'Выделить маркером'], ['<s>Зач</s>', wrapS('~~', '~~', 'лишнее'), 'Зачеркнуть'], ['<span style="color:#d2392f">Красным</span>', wrapS('{красным: ', '}', 'внимание'), 'Другой ручкой: красным, зелёным, синим, чёрным, карандашом'],
  ['Список', lines(s => (s || 'пункт').split('\n').map(l => /^\s*- /.test(l) ? l.replace(/- /, '') : '- ' + l).join('\n')), 'Список'], ['Рамка', lines(s => '::: рамка\n' + (s || 'Определение') + '\n:::'), 'Обвести рамкой'], ['На полях', wrapS('[[', ']]', 'пометка'), 'Пометка на полях'], ['Над строкой', wrapS('{+', '+}', 'слово'), 'Пропущенное слово, вписанное сверху'], ['Новая страница', blockS('==='), 'Начать новую страницу']];
const ADD = [['math', 'Формула', 'Дроби, корни, степени, интегралы, системы'], ['draw', 'Рисунок', 'Фигуры, тела, стрелки, от руки'], ['graph', 'График', 'График функции'], ['table', 'Таблица', 'Таблица'], ['scheme', 'Схема', 'Блоки и стрелки'], ['geom', 'Чертёж', 'Геометрия: треугольники, высоты, углы, тела'], ['chem', 'Химия', 'Уравнения реакций и строение молекул'], ['circ', 'Цепь', 'Электрическая схема'], ['notes', 'Ноты', 'Нотный стан'], ['pic', 'Картинка', 'Фото или схема, перерисованные карандашом']];
$('add').innerHTML = ADD.map(([k, n, t]) => `<button type="button" data-e="${k}" title="${t}">${n}</button>`).join(''); $('add').onclick = e => { const b = e.target.closest('[data-e]'); if (b) editBlock(b.dataset.e)(); };
$('tools').innerHTML = TOOLS.map(([n, , t], i) => `<button type="button" data-t="${i}" title="${t}">${n}</button>`).join(''); $('tools').onclick = e => { const b = e.target.closest('[data-t]'); if (b) TOOLS[b.dataset.t][1](); };
$('cheat').innerHTML = [['# Тема\n## Подтема', 'заголовки'], ['>> 25 декабря\n>< по центру', 'справа, по центру'], ['**жирно** __черта__\n==маркер== ~~нет~~', 'выделение'], ['{красным: текст}\n{карандашом: текст}', 'другой ручкой'], ['- пункт\n  1) вложенный', 'списки, вложенность двумя пробелами'], ['> мысль', 'черта слева'], ['[[пометка]]', 'на полях'], ['не {+очень+} просто', 'слово вписано сверху'], ['$x^2$ и $$\\int_a^b f(x)dx$$', 'формулы LaTeX, вторая на своей строке'], ['A -> B: да\nA -> (овал)\nA -> <ромб>', 'внутри блока «схема»'], ['линия 0,0 40,0\nпрямоугольник 5,5 20 10\nдуга 20,20 9 0 90\nштриховка 5,5 20 10', 'внутри блока «рисунок», мм'], ['---', 'черта через лист'], ['===', 'новая страница']].map(([a, b]) => `<tr><td><code>${esc(a)}</code></td><td>${b}</td></tr>`).join('');

/* ── конспекты и файлы ── */
$('doc').onchange = e => { stash(); zoom = false; use(+e.target.value); }; $('docNew').onclick = () => { addDoc('Новый конспект', ''); tab(tabs[0]); TX.focus(); };
$('docMenu').onclick = e => { const h = !$('docActs').hidden; $('docActs').hidden = h; e.currentTarget.setAttribute('aria-expanded', !h); }; $('docName').onchange = e => { const v = e.target.value.trim(); if (v && v !== docs[cur].name) { docs[cur].name = ''; docs[cur].name = uniq(v); } sync(); change(); };
let delT = 0; $('docDel').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно удалить?'; delT = setTimeout(() => { delete b.dataset.sure; b.textContent = 'Удалить конспект'; }, 3500); return; } clearTimeout(delT); delete b.dataset.sure; b.textContent = 'Удалить конспект'; docs.splice(cur, 1); use(Math.max(0, cur - 1)); };
$('sample').innerHTML += Object.keys(SAMPLES).map(n => `<option>${n}</option>`).join(''); $('sample').onchange = e => { const n = e.target.value; e.target.value = ''; if (!n) return; const i = docs.findIndex(d => d.name === n && d.text === SAMPLES[n]); if (i >= 0) { stash(); use(i); } else addDoc(n, SAMPLES[n]); };
/* картинки, архивы Notion и папки Obsidian */
const isPic = f => /^image\//.test(f.type || '') || /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(f.name || ''), PICF = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i, OURS = /^```(рисунок|график|схема|геометрия|молекула|цепь|ноты)|\{\+|^>>\s|^><\s|\{(красным|синим|зел[её]ным|карандашом)\s*:|^:::/m, picsFor = d => { const o = {}; for (const n in d.pics || {}) if (d.text.includes('](' + n + ')')) o[n] = d.pics[n]; return Object.keys(o).length ? o : undefined; };
// файл → пиксели не крупнее 900 точек и уменьшенная копия, чтобы потом перерисовать иначе
async function picPixels(blob) {
  const url = URL.createObjectURL(blob); try { const im = new Image(); im.src = url; await im.decode().catch(() => { throw Error('браузер не умеет открывать такую картинку'); }); const w0 = im.naturalWidth || 600, h0 = im.naturalHeight || 450, k = Math.min(1, 900 / Math.max(w0, h0)), w = Math.max(8, Math.round(w0 * k)), h = Math.max(8, Math.round(h0 * k)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); return { px: x.getImageData(0, 0, w, h).data, w, h, src: c.toDataURL('image/jpeg', .8) }; } finally { URL.revokeObjectURL(url); }
}
const picFrom = async (blob, o = {}) => { const q = await picPixels(blob), p = sketch(q.px, q.w, q.h, o); return { r: p.r, d: p.d, mode: p.mode, o, src: q.src }; }, MIME = n => ({ svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg' })[/\.(\w+)$/.exec(n)?.[1].toLowerCase()] || 'image/' + (/\.(\w+)$/.exec(n)?.[1].toLowerCase() || 'png');
async function dropped(dt) { // папку раскрываем целиком
  const E = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean), out = []; if (!E.some(e => e.isDirectory)) return [...dt.files].map(f => [f.name, f]); const walk = async (e, p) => { if (out.length > 3000 || /^(\.obsidian|\.git|\.trash|node_modules)$/.test(e.name)) return; if (e.isFile) { if (/\.(md|markdown|txt|csv)$/i.test(e.name) || PICF.test(e.name)) out.push([p + e.name, await new Promise((a, b) => e.file(a, b))]); } else { const r = e.createReader(); for (;;) { const L = await new Promise((a, b) => r.readEntries(a, b)); if (!L.length) break; for (const q of L) await walk(q, p + e.name + '/'); } } }; for (const e of E) await walk(e, ''); return out;
}
async function openMany(F) { // несколько .md и картинок вместе — это заметки со вложениями
  const md = F.filter(([p]) => /\.(md|markdown|csv)$/i.test(p)), im = F.filter(([, f]) => isPic(f)); if (F.some(([p]) => p.includes('/')) || md.length > 1 || md.length && im.length) { const files = {}; for (const [p, f] of F) if (/\.(md|markdown|txt|csv)$/i.test(p)) files[p] = await f.text(); else if (PICF.test(p)) files[p] = f; await openVault(files, F[0][0].split('/')[0].replace(/\.\w+$/, '')); return; }
  if (im.length > 1) { say('Перерисовываю картинки…'); const L = []; for (const [, f] of im) try { L.push(`![](${picAdd(f.name, await picFrom(f))})`); } catch (e) { note(e.message); } if (L.length) { blockS(L.join('\n'))(); note('Картинок вставлено: ' + L.length); } return; } for (const [, f] of F) await openFile(f);
}
async function openZip(u8, base, full) {
  const names = []; let word = false; await unzip(u8, inflate, n => { names.push(n); if (n === 'word/document.xml') word = true; return false; }); if (word) { const files = await unzip(u8, inflate, n => /^word\/(document|numbering|styles)\.xml$|^word\/_rels\/document\.xml\.rels$/.test(n) || /^word\/media\//.test(n) && PICF.test(n) && 'bin'), text = docxToMarkup(files), P = {}; let out = text; for (const m of [...text.matchAll(/^!\[\]\(([^)]+)\)$/gm)]) { const n = m[1], b = files['word/' + n.replace(/^\.?\//, '')], k = cleanName(n).replace(/\.\w+$/, ''); if (b && !P[k]) try { P[k] = await picFrom(new Blob([b], { type: MIME(n) })); } catch (e) {} out = out.split(m[0]).join(P[k] ? `![](${k})` : ''); } addDoc(base, out, undefined, P); note('Открыл: ' + full); return; }
  let files = {}; const take = async (z, pre) => { const q = await unzip(z, inflate, n => /\.(md|markdown|txt|csv)$/i.test(n) ? true : PICF.test(n) || /\.zip$/i.test(n) ? 'bin' : false); for (const n in q) if (/\.zip$/i.test(n)) await take(q[n], pre); else files[pre + n] = typeof q[n] === 'string' ? q[n] : new Blob([q[n]], { type: MIME(n) }); }; await take(u8, ''); if (!Object.values(files).some(v => typeof v === 'string')) throw Error('в архиве нет заметок'); await openVault(files, cleanName(base).replace(/^(Export-)?[0-9a-f-]{20,}.*$/i, 'Notion'));
}
async function openVault(files, name) {
  const Q = vaultPages(files); if (!Q.length) throw Error('заметок не нашлось'); const how = Q.length > 1 ? await choose(`Заметок: ${Q.length}`, 'Как их открыть?', [['one', 'Одной тетрадью'], ['many', Q.length > 30 ? 'Отдельно, первые 30' : 'Отдельными конспектами']]) : 'many'; if (!how) return; say('Переношу заметки…');
  const low = p => decodeURIComponent(p.replace(/%(?![0-9a-f]{2})/gi, '%25')).toLowerCase().replace(/\\/g, '/'), by = new Map(), md = new Map(); for (const p in files) if (typeof files[p] !== 'string') { by.set(low(p), p); if (!by.has(low(p).split('/').pop())) by.set(low(p).split('/').pop(), p); } for (const q of Q) md.set(q.name.toLowerCase(), q.src); const done = {}, want = new Map(); const key = p => cleanName(p).replace(/\.\w{2,5}$/, '').replace(/[()[\]|]/g, ' ').replace(/\s+/g, '-').slice(0, 40) || 'картинка';
  const conv = q => { const dir = low(q.path).split('/').slice(0, -1); const find = p => { if (/^https?:/.test(p)) return null; const s = low(p), a = [...dir]; for (const k of s.split('/')) if (k === '..') a.pop(); else if (k !== '.') a.push(k); const f = by.get(a.join('/')) || by.get(s) || by.get(s.split('/').pop()); if (!f) return null; if (!want.has(f)) { let n = key(f), k = n, i = 2; const used = new Set(want.values()); while (used.has(k)) k = n + '-' + i++; want.set(f, k); } return want.get(f); }; return q.csv ? csvToMarkup(q.src, q.name) : mdToMarkup(q.src, { links: true, title: q.name, pic: find, note: n => md.get(n.toLowerCase()) || null }); };
  const L = (how === 'one' ? Q : Q.slice(0, 30)).map(q => ({ name: q.name, text: conv(q) })); let i = 0, bad = 0; for (const [f, n] of want) { say(`Перерисовываю картинку ${++i} из ${want.size}…`); await new Promise(r => setTimeout(r)); try { done[n] = await picFrom(files[f]); } catch (e) { bad++; } }
  const fin = t => t.replace(/^!\[[^\]]*\]\(([^)]+)\)$/gm, (m, n) => done[n] ? m : ''), P = t => { const o = {}; for (const n in done) if (t.includes('](' + n + ')')) o[n] = done[n]; return o; }; if (how === 'one') { const t = L.map(q => fin(q.text).trim()).join('\n===\n') + '\n'; addDoc(name || Q[0].name, t, undefined, P(t)); } else for (const q of L) { const t = fin(q.text); addDoc(q.name, t, undefined, P(t)); } note(`Перенёс заметок: ${L.length}${want.size ? `, картинок: ${want.size - bad}` : ''}.${bad ? ` Не открылось картинок: ${bad}.` : ''}`);
}
// короткий вопрос с кнопками; крестик или Escape — отказ
const choose = (title, text, L) => new Promise(res => { const D = $('askD'); D.innerHTML = `<div class="edw"><h2 id="askT">${esc(title)}</h2><p class="hint">${esc(text)}</p><div class="prop">${L.map(([k, t], i) => `<button type="button" class="btn${i ? '' : ' main'}" data-r="${k}">${esc(t)}</button>`).join('')}<button type="button" class="btn" data-r="">Отмена</button></div></div>`; let v = ''; D.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { v = b.dataset.r; D.close(); } }; D.onclose = () => res(v); D.showModal(); });
const inflate = async u8 => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
async function openFile(f) {
  try {
    const u8 = new Uint8Array(await f.arrayBuffer()), base = f.name.replace(/\.[^.]+$/, '');
    if (u8[0] === 0x50 && u8[1] === 0x4b) { await openZip(u8, base, f.name); return; }
    if (isPic(f)) { openEditor('pic', null, { file: f }); return; }
    if (u8[0] === 0xD0 && u8[1] === 0xCF) throw Error('это старый формат .doc, сохраните его в Word как .docx');
    let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch (e) { t = new TextDecoder('windows-1251').decode(u8); }
    if (/\.json$/i.test(f.name)) { const j = JSON.parse(t); if (j.app === 'konspekt' && typeof j.text === 'string') { let had = ''; if (j.profile) { const p = checkProfile(j.profile); if (p && !(mine && Object.keys(mine.letters).length)) { mine = p; saveMine(); } else had = ' Ваш записанный почерк оставил прежним.'; } addDoc(j.name || base, j.text, j.set, goodPics(j.pics)); note('Открыл проект: ' + (j.name || base) + '.' + had); return; } if (j.letters) { loadProfile(j); return; } throw Error('это не файл проекта'); }
    if (/\.csv$/i.test(f.name)) addDoc(base, csvToMarkup(t, base)); else addDoc(base, /\.(md|markdown)$/i.test(f.name) && !OURS.test(t) ? mdToMarkup(t, { links: true }) : t); note('Открыл: ' + f.name);
  } catch (e) { note('Не получилось открыть: ' + (e.message || e)); }
}
$('open').onclick = () => { $('file').onchange = async e => { const F = [...e.target.files]; e.target.value = ''; await openMany(F.map(f => [f.name, f])); }; $('file').click(); };
addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('panel').classList.add('drop'); } }); addEventListener('dragleave', e => { if (!e.relatedTarget) $('panel').classList.remove('drop'); }); addEventListener('drop', async e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); $('panel').classList.remove('drop'); if ($('ed').open) { if (ED?.drop) ED.drop(e.dataTransfer.files); return; } await openMany(await dropped(e.dataTransfer)); });

/* ── свой почерк: буквы пишутся здесь же, фотографии чужих листов не принимаются ── */
const SETS = { 'Строчные': 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя', 'Заглавные': 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ', 'Цифры и знаки': '0123456789.,:;!?()-–+=«»', 'Українські': 'іїєґІЇЄҐ', 'English': 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ' };
const PAD = { x: 120, base: 540, k: 2 }, pad = $('pad'), px = pad.getContext('2d'); let oSet = 'Строчные', oC = 'а', oInk = [], oS = null;
function checkProfile(p) { // чужой файл проверяем до последнего числа
  if (!p || typeof p.letters !== 'object') return null; const L = {}; let n = 0; for (const c in p.letters) { if ([...c].length !== 1 || !Array.isArray(p.letters[c])) continue; const v = p.letters[c].filter(q => Array.isArray(q) && q.length && q.length < 12 && q.every(s => Array.isArray(s) && s.length > 1 && s.length < 4000 && s.every(z => Number.isFinite(z) && Math.abs(z) < 2000))).slice(0, 5); if (v.length) { L[c] = v; n++; } } return n ? { id: String(p.id || newId()).slice(0, 40), rev: +p.rev || 1, letters: L } : null; }
function saveMine() { try { localStorage.setItem(HKEY, JSON.stringify(mine)); } catch (e) { $('ownMsg').textContent = 'Браузер не дал сохранить почерк. Скачайте его файлом.'; } }
function loadProfile(j) { const p = checkProfile(j); if (!p) { note('В этом файле нет почерка.'); $('ownMsg').textContent = 'В этом файле нет почерка.'; return; } mine = p; saveMine(); S.hand = 'mine'; sync(); change(); note('Почерк загружен, букв: ' + Object.keys(p.letters).length); $('ownMsg').textContent = 'Почерк загружен, букв: ' + Object.keys(p.letters).length; ownH(); }
function padDraw() {
  px.clearRect(0, 0, 600, 800); px.lineWidth = 2; const l = (y, c, d) => { px.strokeStyle = c; px.setLineDash(d); px.beginPath(); px.moveTo(20, y); px.lineTo(580, y); px.stroke(); };
  px.fillStyle = 'rgba(70,110,220,.08)'; px.fillRect(20, PAD.base - 100 * PAD.k, 560, 100 * PAD.k); l(PAD.base, '#5a7ce0', []); l(PAD.base - 100 * PAD.k, '#5a7ce0', []); l(PAD.base - 190 * PAD.k, '#b9c6ee', [8, 8]); l(PAD.base + 85 * PAD.k, '#b9c6ee', [8, 8]);
  px.setLineDash([]); px.strokeStyle = '#1c2f86'; px.fillStyle = '#1c2f86'; px.lineWidth = 10; px.lineCap = px.lineJoin = 'round'; for (const s of oInk) { px.beginPath(); px.moveTo(s[0], s[1]); if (s.length < 5) px.lineTo(s[0] + .5, s[1]); for (let i = 2; i < s.length; i += 2) px.lineTo(s[i], s[i + 1]); px.stroke(); }
}
function ownH() {
  const V = mine?.letters || {}; $('ownC').textContent = oC; const n = V[oC]?.length || 0; $('ownN').textContent = n ? `записано вариантов: ${n} из 5` : 'ещё не записана'; $('ownDel').disabled = !n; $('ownSet').innerHTML = Object.keys(SETS).map(k => `<button type="button" aria-pressed="${k === oSet}">${k}</button>`).join('');
  $('ownL').innerHTML = [...SETS[oSet]].map(c => `<button type="button" class="${V[c] ? 'ok' : ''}" aria-pressed="${c === oC}" data-l="${esc(c)}" aria-label="${esc(c)}, вариантов ${V[c]?.length || 0}">${esc(c)}${V[c] ? `<i>${V[c].length}</i>` : ''}</button>`).join('');
}
const pickL = c => { oC = c; oInk = []; padDraw(); ownH(); }, nextL = () => { const a = [...SETS[oSet]], i = a.indexOf(oC); pickL(a[(i + 1) % a.length]); };
function openOwn() { oInk = []; padDraw(); ownH(); $('own').showModal(); }
$('ownOpen').onclick = openOwn; $('ownX').onclick = () => $('own').close(); $('own').addEventListener('close', () => { if (mine && Object.keys(mine.letters).length) S.hand = 'mine'; else if (S.hand === 'mine') S.hand = 'cursive'; sync(); change(); });
$('ownSet').onclick = e => { const b = e.target.closest('button'); if (b) { oSet = b.textContent; pickL([...SETS[oSet]][0]); } }; $('ownL').onclick = e => { const b = e.target.closest('[data-l]'); if (b) pickL(b.dataset.l); };
const at = e => { const b = pad.getBoundingClientRect(); return [Math.round((e.clientX - b.left) / b.width * 6000) / 10, Math.round((e.clientY - b.top) / b.height * 8000) / 10]; };
pad.onpointerdown = e => { if (e.button) return; e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (x) {} oS = [...at(e)]; oInk.push(oS); padDraw(); }; pad.onpointermove = e => { if (!oS) return; for (const q of e.getCoalescedEvents?.() || [e]) oS.push(...at(q)); padDraw(); }; pad.onpointerup = pad.onpointercancel = () => { oS = null; };
$('ownClr').onclick = () => { oInk = []; padDraw(); }; $('ownNext').onclick = nextL; $('ownDel').onclick = () => { delete mine.letters[oC]; mine.rev++; saveMine(); ownH(); };
$('ownOk').onclick = () => { if (!oInk.length) { $('ownMsg').textContent = 'Сначала напишите букву на поле слева.'; return; } const v = oInk.map(s => s.map((z, i) => Math.round((i % 2 ? (PAD.base - z) : (z - PAD.x)) / PAD.k * 10) / 10)); if (!glyphFromInk(oC, v)) return; mine ??= { id: newId(), rev: 0, letters: {} }; const L = mine.letters[oC] ??= []; L.push(v); if (L.length > 5) L.shift(); mine.rev++; saveMine(); $('ownMsg').textContent = `«${oC}»: вариант ${L.length} записан.`; oInk = []; padDraw(); if (L.length === 3) nextL(); else ownH(); };
$('ownSave').onclick = () => { if (!mine || !Object.keys(mine.letters).length) { $('ownMsg').textContent = 'Пока нечего сохранять.'; return; } save('moy-pocherk.json', new Blob([JSON.stringify(mine)], { type: 'application/json' })).then(() => { $('ownMsg').textContent = $('msg').textContent; }); }; $('ownLoad').onclick = () => { $('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { loadProfile(JSON.parse(await f.text())); } catch (x) { $('ownMsg').textContent = 'В этом файле нет почерка.'; } }; $('file').click(); };

/* ── выгрузка ── */
let dl = null; try { window.claude?.use?.('downloads').then(d => { dl = d; }).catch(() => {}); } catch (e) {}
async function save(filename, blob) { try { if (dl) await dl.save({ filename, data: blob }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } note('Готово: ' + filename); } catch (e) { note('Файл не сохранён.'); } }
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'yi', є: 'ye', ґ: 'g' };
const fname = () => ([...docs[cur].name.toLowerCase()].map(c => TR[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'konspekt');
const QUAL = { 2250: 'Высокое, 2250 × 3000', 1500: 'Среднее, 1500 × 2000', 1100: 'Компактное, 1100 × 1467' }; let qual = 2250;
async function sheet(view, type, q) {
  const size = qual, dpi = qual === 2250 ? 300 : qual === 1500 ? 200 : 150; let r; if (gpu) { const m = await ask({ want: 'ink', dpi: Math.min(300, size / 6.6 | 0), view, all: true }); if (m.err) throw Error(m.err); upInk(m, 'export', 300); const st = stOf({ leaf: ink.leaf }), o = { flip: m.view.flip, verso: m.view.flip, low: m.low, side: m.side, out: true }; r = { ...(isPhoto() ? gpu.photo(st, size, o) : gpu.scan(st, dpi / 25.4, o)), pages: m.pages, view: m.view }; } else r = await ask({ want: 'image', view, dpi, size }); if (r.err) throw Error(r.err);
  const c = document.createElement('canvas'); c.width = r.w; c.height = r.h; const x = c.getContext('2d'); x.putImageData(new ImageData(new Uint8ClampedArray(r.buf), r.w, r.h), 0, 0); if (type === 'image/jpeg' && S.look === 'clear') { x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, r.w, r.h); }
  const b = await new Promise(f => c.toBlob(f, type, q)); c.width = c.height = 0; if (!b) throw Error('браузеру не хватило памяти'); return { data: new Uint8Array(await b.arrayBuffer()), w: r.w, h: r.h, mm: r.mm, dpi };
}
let stopped = false; $('stop').onclick = () => { stopped = true; say('Останавливаю…'); };
async function busy(f) { if (exporting) return; exporting = true; stopped = false; $('save').hidden = true; $('stop').hidden = false; say('Готовлю файл…'); $('wrap').classList.add('busy'); while (painting || inkBusy || cpuOn) await new Promise(f => setTimeout(f, 10)); try { await f(); } catch (e) { note(e.message === 'stop' ? 'Выгрузка отменена.' : 'Не получилось: ' + (e.message || e)); } $('save').hidden = false; $('stop').hidden = true; exporting = false; painted = ''; if (ink) ink.key = ''; $('wrap').classList.remove('busy'); request(); }
// f(лист, порядковый номер) для выбранного диапазона; два — листы разворота, иначе страницы
async function each(f, single) {
  const q = await ask({ want: 'info', st: stOf(single ? { look: 'scan' } : {}) }); if (q.err) throw Error(q.err); pages = q.pages; more = false; const two = !single && pairs(), lim = v => Math.max(1, Math.min(pages, parseInt(v, 10) || 0)), a = lim(range[0] || 1), b = Math.max(a, lim(range[1] || pages)), V = []; for (let p = a; p <= b; p++) { const v = two ? Math.ceil((p - 1) / 2) : p - 1; if (V[V.length - 1] !== v) V.push(v); }
  const t0 = performance.now(); for (let i = 0; i < V.length; i++) { if (stopped) throw Error('stop'); const left = i > 2 ? (performance.now() - t0) / i * (V.length - i) / 1000 : 0; say(`Лист ${i + 1} из ${V.length}…${left > 8 ? ` осталось примерно ${left > 90 ? Math.round(left / 60) + ' мин' : Math.round(left) + ' с'}` : ''}`); await f(V[i], i); } return V.length;
}
let range = [0, 0]; const hold = u8 => new Blob([u8]), pic = async i => { const r = await sheet(i, isPhoto() ? 'image/jpeg' : 'image/png', .92); if (!isPhoto()) r.data = withDpi(r.data, r.dpi); return r; }, num = n => String(n).padStart(3, '0'), ext = () => isPhoto() ? 'jpg' : 'png', span = () => range[0] > 1 || range[1] && range[1] < pages ? `-${range[0] || 1}-${range[1] || pages}` : '';
const texts = async want => { const z = zipOut(hold); await each(async v => { const r = await ask({ want, view: v, st: stOf({ look: 'scan' }) }); if (r.err) throw Error(r.err); z.add(`${num(v + 1)}.${want}`, r.text); }, true); return new Blob(z.end(), { type: 'application/zip' }); };
const OUT = [
  [() => isPhoto() ? 'Этот снимок, JPG' : 'Этот лист, PNG', () => isPhoto() ? 'только страница на экране' : S.look === 'clear' ? 'прозрачный фон' : 'печатать в масштабе 100%', async () => { const r = await pic(viewIx()); await save(`${fname()}-${viewIx() + 1}.${ext()}`, new Blob([r.data], { type: isPhoto() ? 'image/jpeg' : 'image/png' })); }],
  [() => 'Страницы одним файлом, PDF', () => 'такие же, как на экране', async () => { const d = pdfOut(hold); await each(async v => d.add(await sheet(v, 'image/jpeg', qual === 2250 ? .92 : .86))); await save(fname() + span() + '.pdf', new Blob(d.end(), { type: 'application/pdf' })); }],
  [() => 'Страницы картинками, ZIP', () => isPhoto() ? 'JPG' : 'PNG', async () => { const z = zipOut(hold); await each(async v => z.add(`${num(v + 1)}.${ext()}`, (await pic(v)).data)); await save(fname() + span() + '-listy.zip', new Blob(z.end(), { type: 'application/zip' })); }],
  [() => 'Линии пера, SVG в ZIP', () => 'для печати, гравера и Inkscape', async () => save(fname() + span() + '-svg.zip', await texts('svg'))],
  [() => 'Для плоттера, G-code в ZIP', () => 'настоящая ручка на настоящей бумаге', async () => save(fname() + span() + '-gcode.zip', await texts('gcode'))],
  [() => 'Файл проекта, JSON', () => 'текст и настройки, чтобы открыть позже', async () => { stash(); const d = docs[cur]; await save(fname() + '.json', new Blob([JSON.stringify({ app: 'konspekt', v: 3, name: d.name, text: d.text, set: d.set, pics: picsFor(d), profile: isMine() ? mine : undefined }, null, 1)], { type: 'application/json' })); }]
];
function menuH() { $('menu').innerHTML = `<div class="rng">Страницы с <input id="r0" inputmode="numeric" aria-label="С какой страницы" value="${range[0] || 1}"> по <input id="r1" inputmode="numeric" aria-label="По какую страницу" value="${range[1] || (more ? '' : pages)}" placeholder="все"><select id="qual" aria-label="Качество">${Object.entries(QUAL).map(([v, t]) => `<option value="${v}"${+v === qual ? ' selected' : ''}>${t}</option>`).join('')}</select></div>` + OUT.map(([a, b], i) => `<button type="button" data-o="${i}"><span>${a()}</span><small>${b()}</small></button>`).join(''); }
$('menu').onchange = e => { if (e.target.id === 'qual') qual = +e.target.value; else { const v = [+$('r0').value | 0, +$('r1').value | 0]; range = [v[0] > 1 ? v[0] : 0, v[1] && v[1] < pages ? v[1] : 0]; } };
const menu = on => { if (on) menuH(); $('menu').hidden = !on; $('save').setAttribute('aria-expanded', on); if (on) $('menu').querySelector('[data-o]').focus(); };
$('save').onclick = () => menu($('menu').hidden); $('menu').onclick = e => { const b = e.target.closest('[data-o]'); if (b) { menu(false); busy(OUT[b.dataset.o][2]); } }; addEventListener('click', e => { if (!e.target.closest('.save')) menu(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu').hidden) { menu(false); $('save').focus(); } });

/* ── запуск ── */
async function start(d) {
  let v = d && Array.isArray(d.docs) ? d : null; const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  if (!v) { v = get(KEY); const q = await Promise.race([idb('readonly', s => s.get(KEY)), new Promise(f => setTimeout(f, 1500))]); if (q && Array.isArray(q.docs) && (!v || (q.t || 0) >= (v.t || 0))) v = q; } mine = checkProfile(get(HKEY));
  if (v && Array.isArray(v.docs)) docs = v.docs.filter(q => q && typeof q.text === 'string').map(q => ({ id: q.id || newId(), name: String(q.name || 'Без названия'), text: q.text, set: clean(q.set), pics: goodPics(Object.fromEntries(Object.entries(q.pics || {}).filter(([n]) => q.text.includes('](' + n + ')')))) }));
  if (!docs.length) { const n = Object.keys(SAMPLES)[0], old = get('hand1'); docs = [{ id: newId(), name: n, text: SAMPLES[n], set: clean({}) }]; if (old && typeof old.text === 'string' && old.text.trim()) docs.push({ id: newId(), name: 'Прошлый текст', text: old.text, set: clean({ ...old, page: 0 }) }); v = { cur: 0 }; }
  boot(); use(Math.min(docs.length - 1, Math.max(0, v.cur | 0)));
}
initEditors(); const hot = window.claude?.hot; hot?.snapshot?.(() => { stash(); return { docs, cur }; }); if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
