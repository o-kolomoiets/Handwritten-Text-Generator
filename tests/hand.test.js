const test = require('node:test'), assert = require('node:assert'), { load } = require('../tools/files.js');
const E = load(['G', 'GP', 'makeWriter', 'layout', 'strokesOf', 'DEF', 'run', 'profileGlyphs', 'glyphFromInk', 'buildWord', 'rng', 'STYLES', 'script', 'block']);
const RU = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя', UA = 'іїєґ', EN = 'abcdefghijklmnopqrstuvwxyz', SIGNS = '0123456789.,:;!?()-–—+=«»"\'/%№…';
const pageOf = (text, st = {}, w = {}) => { const s = { ...E.DEF, look: 'scan', nums: false, ...st }, W = E.makeWriter(s.writer, w), L = E.layout(text, W, s); return { S: E.strokesOf(L.pages[0], W, s), L, W, s }; };

test('все буквы и знаки есть', () => {
  for (const c of RU + UA + EN + SIGNS) assert.ok(E.G[c], 'нет символа ' + c);
  for (const c of (RU + UA + EN).toUpperCase()) assert.ok(E.G[c] || E.G[c.toLowerCase()], 'нет заглавной ' + c);
});
test('300 букв «а» подряд: ни одной совпадающей пары', () => {
  const { S } = pageOf(Array(300).fill('а').join(' '), { errors: 0 }, { join: .9 }), seen = new Set(); let n = 0;
  for (const q of S) { if (q.p.length < 12) continue; const x = q.p[0][0], y = q.p[0][1], k = q.p.filter((_, i) => i % 4 === 0).map(p => ((p[0] - x) * 100 | 0) + ',' + ((p[1] - y) * 100 | 0)).join(';'); assert.ok(!seen.has(k), 'повтор'); seen.add(k); n++; }
  assert.ok(n >= 280, 'штрихов мало: ' + n);
});
test('один номер — один почерк, другой номер — другой', () => {
  const f = (w, take) => JSON.stringify(pageOf('Повторяемость', { writer: w, take }).S.slice(0, 5).map(q => q.p.slice(0, 20)));
  assert.equal(f(54, 1), f(54, 1)); assert.notEqual(f(54, 1), f(55, 1)); assert.notEqual(f(54, 1), f(54, 2));
});
test('свой почерк: записанная буква попадает на лист, остальные берутся из обычного', () => {
  const stick = [[0, 0, 0, 40, 0, 100], [10, 100, 40, 100]], profile = { id: 't', rev: 1, letters: { 'ж': [stick, [[2, 0, 2, 50, 0, 98], [8, 96, 44, 104]]] } };
  const o = E.profileGlyphs(profile); assert.equal(o['ж'].length, 2); const [r] = E.run({ text: 'жажда', st: { ...E.DEF, look: 'scan' }, w: { seed: 3, hand: 'mine', profile }, view: 0, want: 'ink', dpi: 80 }); assert.ok(r.D.D.some(v => v > 0));
  assert.equal(E.glyphFromInk('а', []), null);
});
test('координаты и нажим всегда числа', () => {
  for (const hand of ['cursive', 'print']) for (const st of [{ mess: 1, speed: 1, wave: 1 }, { mess: 0, speed: 0, wave: 0 }]) for (const q of pageOf(RU + ' ' + RU.toUpperCase() + ' ' + UA + ' ' + EN + ' ' + SIGNS, { ...st, errors: 1 }, { hand }).S) for (const p of q.p) for (const v of p) assert.ok(Number.isFinite(v));
});
test('в каждом стиле есть весь алфавит, и стили различаются', () => {
  const seen = new Map(); for (const id in E.STYLES) { const g = E.script(E.STYLES[id]), b = E.block(E.STYLES[id]); for (const c of RU + UA + EN) { assert.ok(g[c], `${id}: нет ${c}`); for (const v of [...g[c], ...(b[c] || [])]) for (const s of [...v.b, ...v.d, v.p, v.i, v.o]) for (const q of s) assert.ok(Number.isFinite(q[0]) && Number.isFinite(q[1]), `${id}: ${c}`); } const k = JSON.stringify(g['а']); assert.ok(!seen.has(k)); seen.set(k, id); }
  const W = id => E.makeWriter(7, { style: id }); assert.equal(W('ostry').style, 'ostry'); assert.ok(W('ostry').slant > W('vlevo').slant + 20); assert.equal(JSON.stringify(E.makeWriter(7).q), JSON.stringify(E.makeWriter(7).q));
});
test('рука взрослого: в аккуратном письме высота букв почти одинакова', () => {
  const W = E.makeWriter(54, { style: 'propis' }), r = E.rng(5), h = []; for (let i = 0; i < 200; i++) { const y = E.buildWord('о', W, r, { ...E.DEF, mess: .2 }).strokes[0].map(p => p[1]); h.push(Math.max(...y) - Math.min(...y)); }
  const m = h.reduce((a, b) => a + b) / h.length, sd = Math.sqrt(h.reduce((a, b) => a + (b - m) ** 2, 0) / h.length); assert.ok(sd / m < .05, `разброс ${(sd / m * 100).toFixed(1)}%`); assert.ok(sd / m > .004, 'буквы слишком одинаковы');
});
