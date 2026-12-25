const test = require('node:test'), assert = require('node:assert/strict'), { load } = require('../tools/files.js');
const E = load(['run', 'DEF', 'DESKS', 'shotSetup', 'paperGrid', 'placeObjects', 'layout', 'strokesOf', 'makeWriter', 'inkLayer', 'fixLayer', 'FIXS', 'toSVG', 'toGcode', 'PAPERS']);
const T = '# Тема\n' + 'Электрический ток это упорядоченное движение заряженных частиц в проводнике. '.repeat(14), st = o => ({ ...E.DEF, nums: false, ...o }), W = E.makeWriter(54);
const shot = (o, view = 0, text = T) => { const [r] = E.run({ text, st: st(o), w: { seed: 54 }, view, want: 'image', size: 150, dpi: 120 }); return new Uint8ClampedArray(r.buf); };
const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n / (a.length / 4); };

test('каждый стол, палец, пружина и дырокол меняют снимок, а выключенные — нет', () => {
  for (const scene of ['sheet', 'note', 'spread']) {
    const a = shot({ scene, shot: 7, desk: 'oak', objects: false }); for (const v of a) assert.ok(Number.isFinite(v));
    for (const desk of Object.keys(E.DESKS)) if (desk !== 'oak') assert.ok(diff(a, shot({ scene, shot: 7, desk, objects: false })) > .02, scene + ' ' + desk);
    assert.ok(diff(a, shot({ scene, shot: 7, desk: 'oak', objects: false, thumb: true })) > .004, scene + ': палец'); assert.ok(diff(a, shot({ scene, shot: 7, desk: 'oak', objects: false, bind: 'spiral' })) > .004, scene + ': пружина');
  }
  const b = { scene: 'sheet', shot: 7, paper: 'a4', desk: 'dark', objects: false, crump: 0 }; assert.ok(diff(shot(b, 0, ' '), shot({ ...b, punch: true }, 0, ' ')) > .0004);
});
test('палец не закрывает текст и пометки на полях', () => {
  for (let shotN = 1; shotN < 40; shotN++) for (const scene of ['sheet', 'note', 'spread']) {
    const Q = E.shotSetup(st({ thumb: true, objects: false, shot: shotN, scene }), false), G = E.paperGrid(Q, 1), low = 90, O = E.placeObjects(Q, G, low, null).find(o => o.kind === 2); assert.ok(O, 'палец есть'); const tip = O.a; assert.ok(tip[1] > low + 6, `${scene} ${shotN}: ${tip[1]}`); assert.ok(O.b[1] > low);
    const full = E.placeObjects(Q, G, Q.ph - 8, [100, 130]).find(o => o.kind === 2); assert.ok(full.a[0] > Q.xEnd - 24, 'на полях'); assert.ok(Math.abs(full.a[1] - 99) > 8 && Math.abs(full.a[1] - 129) > 8, 'мимо пометок');
  }
});
test('у тетради на пружине и у листа с дырками текст не заезжает на отверстия', () => {
  for (const [paper, o, m] of [['gridm', { bind: 'spiral' }, 10], ['line', { bind: 'spiral' }, 10], ['a4grid', { punch: true }, 15.5], ['a4', { punch: true }, 15.5]]) {
    const s = st({ paper, wave: .2, errors: 0, ...o }), L = E.layout(T.repeat(3), W, s); L.pages.slice(0, 3).forEach((p, i) => { let a = 1e9, b = -1e9; for (const q of E.strokesOf(p, W, s)) for (const v of q.p) { a = Math.min(a, v[0]); b = Math.max(b, v[0]); } assert.ok(p.verso ? b < L.paper.w - m + 6 : a > m - 2, `${paper} ${i}: ${a.toFixed(1)}…${b.toFixed(1)}`); });
  }
});
test('замазка: старое слово под ней, новое поверх, на плоттер идёт только новое', () => {
  const s = st({ errors: 1, fix: 'white', take: 3 }), L = E.layout(T, W, s), p = L.pages[0]; assert.ok(p.fix.length > 1); const S = E.strokesOf(p, W, s), under = S.filter(q => q.under); assert.ok(under.length > 2);
  for (const [x, y, hl, hw] of p.fix) assert.ok(x > 0 && x < 165 && y > 0 && y < 205 && hl > 1 && hw > 1.5);
  const k = 8, w = 165 * k, h = 205 * k, F = E.fixLayer(p.fix, k, w, h), A = E.inkLayer(S.filter(q => q.under), p, s, k, w, h); let left = 0, all = 0; const A0 = E.inkLayer(S.filter(q => q.under).map(q => ({ ...q, under: 0 })), p, s, k, w, h);
  for (let i = 0; i < w * h; i++) { const a = A[i * 4 + 3], b = A0[i * 4 + 3]; all += b * b; left += a * a; } assert.ok(left < all * .2, `из-под замазки видно ${Math.round(left / all * 100)}%`); assert.ok(F.some(v => v > 250));
  const n = S.filter(q => !q.under && q.kind !== 'mark').length; assert.equal((E.toSVG(S, p, L.paper).match(/<path/g) || []).length, n); assert.equal((E.toGcode(S, p, L.paper).match(/^G1 Z0/gm) || []).length, n);
  const o = E.layout(T, W, st({ errors: 1, take: 3 })); assert.ok(!o.pages[0].fix && !o.pages[0].items.some(q => q.under));
});
test('ручка кончается: слова бледнеют, потом чернила возвращаются', () => {
  const s = st({ dry: 1, errors: 0 }), L = E.layout(T.repeat(2), W, s), D = L.pages.flatMap(p => p.items.map(q => q.dry || 0)); assert.ok(D.some(v => v > .7) && D.filter(v => !v).length > D.length * .5); assert.ok(!E.layout(T, W, st({ dry: 0 })).pages[0].items.some(q => q.dry)); assert.ok(!E.layout(T, W, st({ dry: 1, pen: 'pencil' })).pages[0].items.some(q => q.dry));
  const ink = d => { const S = [{ p: Array.from({ length: 40 }, (_, i) => [2 + i * .4, 5, .8, 1]), ch: 0, w: 1, dry: d }]; let v = 0; for (const [i, a] of E.inkLayer(S, { inks: ['blue'] }, s, 8, 160, 80).entries()) if (i % 4 === 3) v += a * a; return v; }; assert.ok(ink(.9) < ink(0) * .5);
});
