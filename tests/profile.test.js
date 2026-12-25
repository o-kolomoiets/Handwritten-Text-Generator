const test = require('node:test'), assert = require('node:assert/strict'), { load } = require('../tools/files.js');
const E = load(['makeWriter', 'buildWord', 'trajectory', 'rng', 'DEF', 'STYLES', 'profileGlyphs', 'profileCheck', 'profileScale', 'profileSlant', 'profileMiss', 'mixProfiles', 'checkProfile', 'glyphFromInk', 'unitsOf', 'layout', 'strokesOf', 'run', 'hash']);
const RU = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя', st = { ...E.DEF, mess: .25, speed: .3, line: 0 };
// «человек», который записывает буквы: движения готового стиля с его наклоном
function person(seed, style, keys = [...RU], n = 3, f) { const W = E.makeWriter(seed, { style }), r = E.rng(seed * 7 + 1), tan = Math.tan(W.slant * Math.PI / 180), L = {}; for (const c of keys) L[c] = Array.from({ length: n }, (_, i) => E.buildWord(c, W, r, st).strokes.map(k => E.trajectory(k, W, r, st).flatMap(p => { let q = [p[0] + p[1] * tan, p[1]]; if (f) q = f(q, c, i, r); return q.map(v => Math.round(v * 10) / 10); }))); return { id: 'p' + seed, rev: 1, name: 'проба', letters: L }; }

test('у ровного почерка замечаний почти нет', () => {
  for (const id in E.STYLES) { const P = person(11, id), H = E.profileCheck(P); assert.ok(H.length <= 9, `${id}: ${H.length} — ${H.slice(0, 12).map(h => h.c + (h.v + 1) + ' ' + h.why).join('; ')}`); }
});
test('плохую букву проверка находит и объясняет', () => {
  const bad = (c, f) => { const P = person(11, 'propis'); P.letters[c][1] = P.letters[c][1].map(s => s.map((v, i) => 0)).map((_, k) => { const s = P.letters[c][1][k], o = []; for (let i = 0; i < s.length; i += 2) o.push(...f(s[i], s[i + 1])); return o; }); return E.profileCheck(P).find(h => h.c === c && h.v === 1); };
  assert.match(bad('а', (x, y) => [x, y + 45]).why, /висит над строкой/); assert.match(bad('о', (x, y) => [x, y - 45]).why, /под строку/); assert.match(bad('н', (x, y) => [x * 1.5, y * 1.6]).why, /выше/); assert.match(bad('и', (x, y) => [x * .6, y * .6]).why, /ниже/);
  assert.match(bad('п', (x, y) => [x - y * .6, y]).why, /наклон/); assert.match(bad('м', (x, y) => [x * 2.3, y]).why, /шире/); const r = E.rng(3); assert.match(bad('с', (x, y) => [x + r.n(4), y + r.n(4)]).why, /дрожит/);
  const P = person(11, 'propis'); P.letters['т'][2] = P.letters['о'][0]; assert.match(E.profileCheck(P).find(h => h.c === 'т' && h.v === 2).why, /не похожа/);
});
test('кто пишет мельче или крупнее линеек, тому буквы подгоняются', () => {
  for (const k of [.6, 1, 1.5]) { const P = person(5, 'krugly', [...'аеинопст'], 3, q => q.map(v => v * k)), s = E.profileScale(P); assert.ok(Math.abs(s * k - 1) < .15, `${k}: ${s}`); const g = E.profileGlyphs(P)['о'][0], h = Math.max(...g.b.flat().map(p => p[1])); assert.ok(h > 86 && h < 116, `${k}: ${h}`); }
});
test('наклон человека измерен, снят с букв и отдан вёрстке', () => {
  for (const [id, lo, hi] of [['ostry', 14, 34], ['vlevo', -22, -3], ['krugly', -4, 14]]) { const o = E.profileGlyphs(person(23, id)), up = E.profileGlyphs(person(23, 'krugly')); assert.ok(o.slant > lo && o.slant < hi, `${id}: ${o.slant}`); const s = o['н'][0].b.flat().map(p => p[0]); assert.ok(Math.max(...s) - Math.min(...s) < 150); assert.ok(o['р'][0].w < 130 && up['р'][0].w < 130, `${id}: р ${o['р'][0].w}`); }
  assert.equal(E.profileGlyphs({ letters: { 'о': [[[0, 0, 0, 100]]] } }).slant, 0);
});
test('записанные вместе буквы так и ставятся в слово', () => {
  const P = person(9, 'propis', [...RU, 'ст', 'ов', 'ого'], 2), own = E.profileGlyphs(P); assert.equal(own.pairs, 1); assert.equal(own['ст'][0].own, 1);
  const W = E.makeWriter(9, { hand: 'mine', own }), r = E.rng(1); let n = 0; for (let i = 0; i < 60; i++) { const u = E.unitsOf([...'столового'], W, r); assert.equal(u.join(''), 'столового'); n += u.includes('ст') && u.includes('ого'); } assert.ok(n > 45, String(n));
  assert.deepEqual(E.unitsOf([...'стол'], W, r, true), [...'стол']); assert.deepEqual(E.unitsOf([...'стол'], E.makeWriter(9), r), [...'стол']);
  const q = E.buildWord('стол', W, r, st); assert.ok(q.width > 100 && q.width < 600); for (const s of q.strokes) for (const p of s) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]));
  const [o] = E.run({ text: 'Столовая готова. Стоит новый стол.', st: { ...E.DEF, look: 'scan' }, w: { seed: 9, hand: 'mine', profile: P }, view: 0, want: 'ink', dpi: 80 }); assert.ok(o.D.D.some(v => v));
});
test('смешанный почерк: буквы двух людей, заглавная от того же, что строчная', () => {
  const A = person(1, 'propis', [...RU, ...RU.toUpperCase(), 'ст']), B = person(2, 'ostry', [...RU, ...RU.toUpperCase(), 'ст']); const from = (M, c) => M.who[c] ?? -1;
  const M = E.mixProfiles(A, B, .5, 3); let n = 0; for (const c of RU) { const a = from(M, c); assert.ok(a >= 0); n += a; if (M.letters[c.toUpperCase()]) assert.equal(from(M, c.toUpperCase()), a, c); } assert.ok(n > 6 && n < 27, String(n)); if (M.letters['ст']) assert.equal(from(M, 'с'), from(M, 'т'));
  assert.equal(Object.keys(E.mixProfiles(A, B, 0).letters).length, Object.keys(A.letters).length); assert.ok(RU.split('').every(c => from(E.mixProfiles(A, B, 1), c) === 1)); const S = E.mixProfiles(A, null, .5, 3); assert.ok(Object.keys(S.letters).length < 60 && Object.keys(S.letters).length > 10); assert.notEqual(M.id, S.id);
  const C = person(4, 'melky', [...'абв']); assert.ok(E.mixProfiles(C, B, 0).letters['я'], 'чего нет у первого, берётся у второго');
  const a = E.profileSlant(A), m = E.profileSlant(E.mixProfiles(A, B, 1)); assert.ok(Math.abs(E.profileSlant(B) - a) > 4 && Math.abs(m - a) < 2.5, `наклон чужих букв подстроен: ${a} и ${m}`);
});
test('нажим стилуса доходит до листа', () => {
  const line = Array.from({ length: 40 }, (_, i) => [i * 1.5, i % 2 ? 50 : 49]).flat(), f = Array.from({ length: 40 }, (_, i) => i < 20 ? 20 : 90), P = E.checkProfile({ letters: { 'ж': [[{ p: line, f }]] } }), W = E.makeWriter(3, { hand: 'mine', own: E.profileGlyphs(P) });
  const K = E.buildWord('ж', W, E.rng(2), { ...st, mess: 0 }).strokes[0], T = E.trajectory(K, W, E.rng(2), { ...st, mess: 0 }), m = (a, b) => { const q = T.slice(Math.floor(T.length * a), Math.floor(T.length * b)); return q.reduce((s, p) => s + p[2], 0) / q.length; }; assert.ok(m(.6, .85) > m(.15, .4) * 2, `${m(.15, .4)} ${m(.6, .85)}`);
});
test('чужой файл почерка проверяется', () => {
  assert.equal(E.checkProfile(null), null); assert.equal(E.checkProfile({ letters: { 'а': 'б' } }), null); assert.equal(E.checkProfile({ letters: { 'а': [[[1, 2, NaN, 4]]] } }), null); assert.equal(E.checkProfile({ letters: { '\\\\': [[[1, 2, 3, 4]]], 'абвг': [[[1, 2, 3, 4]]], 'а б': [[[1, 2, 3, 4]]] } }), null); assert.equal(E.checkProfile({ letters: { 'а': [[{ p: [1, 2, 3, 4], f: [50] }]] } }), null);
  const old = E.checkProfile({ id: 'x', rev: 3, letters: { 'а': [[[1, 2, 3, 4]]], 'ст': [[{ p: [1, 2, 3, 4], f: [50, 60], evil: 1 }]] } }); assert.deepEqual(Object.keys(old.letters), ['а', 'ст']); assert.equal(old.letters['ст'][0][0].evil, undefined); assert.equal(old.rev, 3);
  const q = E.profileMiss(old, 'Ааа ббв $x$'); assert.equal(q.have, 2 / 6); assert.deepEqual(q.miss[0], ['б', 2]);
});
