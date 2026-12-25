const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), { load } = require('../tools/files.js');
const E = load(['run', 'DEF', 'PAPERS', 'PENS', 'makeWriter', 'layout', 'strokesOf', 'rng', 'viewOf', 'hyphen']); const S = vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../app/samples.js'), 'utf8') + ';SAMPLES'), texts = Object.values(S);
const lay = (text, st, w) => { const s = { ...E.DEF, look: 'scan', ...st }, W = E.makeWriter(s.writer, w); return { L: E.layout(text, W, s), W, s }; };

test('на случайных настройках ничего не выходит за край листа', () => {
  const r = E.rng(2025), any = o => r.pick(Object.keys(o)); let worst = 0;
  for (let i = 0; i < 48; i++) {
    const st = { paper: any(E.PAPERS), pen: any(E.PENS), writer: 1 + Math.floor(r() * 9999), take: i, size: r.u(1.8, 4), mess: r(), speed: r(), wave: r(), space: r.u(.6, 1.6), errors: r(), tired: r(), abbr: r(), dense: r.p(.3), ruler: r.p(.4), sides: r.p(.7), accent: r.p(.3) ? 'red' : 'none' }, { L, W, s } = lay(texts[i % texts.length], st, { hand: r.p(.3) ? 'print' : 'cursive' }), { w, h } = L.paper;
    for (const P of L.pages) for (const q of E.strokesOf(P, W, s)) for (const p of q.p) { assert.ok(Number.isFinite(p[0] + p[1]), 'не число'); const out = Math.max(-p[0], p[0] - w, -p[1], p[1] - h); if (out > worst) worst = out; assert.ok(out <= 0, `вышло на ${out.toFixed(1)} мм: ${JSON.stringify(st)}`); }
  }
});
test('текст не пропадает при переносах и смене страниц', () => {
  const words = Array.from({ length: 900 }, (_, i) => 'слово' + i), { L } = lay(words.join(' '), { errors: 0, abbr: 0, nums: false }); assert.ok(L.pages.length > 2); let n = 0; for (const P of L.pages) n += P.items.length; assert.ok(n >= 900 * 5, 'штрихов ' + n);
});
test('левые страницы зеркальны: поля снаружи', () => {
  const { L } = lay(texts[0].repeat(3), { paper: 'gridm', sides: true }); assert.ok(L.pages.length > 2); L.pages.forEach((p, i) => assert.equal(!!p.verso, i % 2 === 1)); assert.ok(lay(texts[0].repeat(3), { sides: false }).L.pages.every(p => !p.verso));
});
test('пустой текст и мусор дают лист, а не ошибку', () => { for (const t of ['', ' ', '\n\n\n', '===\n===', '😀 漢字', '#', '|', '```', ':::', '$$', 'a'.repeat(4000)]) assert.ok(lay(t).L.pages.length >= 1, JSON.stringify(t)); });
test('слоги', () => { assert.ok(E.hyphen('производная').length > 1); assert.ok(!(E.hyphen('дом') || []).length || E.hyphen('дом').length <= 1 || E.hyphen('дом').join('') === 'дом'); });
test('считается только видимая страница', () => {
  const real = globalThis.strokesOf; let n = 0; globalThis.strokesOf = (...a) => { n++; return real(...a); }; const m = { text: texts[0].repeat(4), st: { ...E.DEF, look: 'scan' }, w: { seed: 54 }, want: 'ink', dpi: 60 };
  try { const [r] = E.run({ ...m, view: 1 }); assert.ok(r.pages >= 6); assert.equal(n, 1); } finally { globalThis.strokesOf = real; }
});
test('разворот показывает верные пары страниц', () => {
  const st = { ...E.DEF, look: 'photo', scene: 'spread' }, v = (n, i) => { const V = E.viewOf(st, n, i); return [V.left, V.main, V.count]; };
  assert.deepEqual(v(5, 0), [-1, 0, 3]); assert.deepEqual(v(5, 1), [1, 2, 3]); assert.deepEqual(v(5, 2), [3, 4, 3]); assert.deepEqual(v(4, 2), [3, -1, 3]);
});
test('снимок без видеокарты: повторяется и не чёрный', () => {
  const m = { text: texts[1], st: { ...E.DEF }, w: { seed: 54 }, view: 0, want: 'image', size: 240 }, a = new Uint8Array(E.run(m)[0].buf), b = new Uint8Array(E.run(m)[0].buf); assert.deepEqual(a, b); let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i]; const mean = s / (a.length / 4); assert.ok(mean > 60 && mean < 235, 'средняя яркость ' + mean);
  const c = new Uint8Array(E.run({ ...m, st: { ...E.DEF, shot: 7 } })[0].buf); assert.notDeepEqual(a, c);
});
test('огромный текст: видимая страница та же, что и в полной вёрстке', () => {
  const text = Array.from({ length: 60 }, (_, i) => `# Тема ${i + 1}\n${texts[i % texts.length]}`).join('\n'), m = { text, st: { ...E.DEF, look: 'scan', take: 77 }, w: { seed: 54 }, want: 'image', dpi: 50 };
  const q = [0, 7].map(view => E.run({ ...m, view, quick: true })[0]), n = E.run({ ...m, want: 'info', view: 0 })[0].pages; assert.ok(q[0].more && q[1].more, 'считалось не частично'); assert.ok(n > 40, 'страниц ' + n);
  [0, 7].forEach((view, i) => { const a = new Uint8Array(q[i].buf), b = new Uint8Array(E.run({ ...m, view })[0].buf); let d = 0; for (let j = 0; j < a.length; j++) d = Math.max(d, Math.abs(a[j] - b[j])); assert.ok(d <= 1, `страница ${view + 1} отличается на ${d}`); });
});
test('каждая тема с новой страницы', () => { const t = '# А\nодин\n# Б\nдва\n# В\nтри'; assert.equal(lay(t, {}).L.pages.length, 1); assert.equal(lay(t, { chap: true }).L.pages.length, 3); });
