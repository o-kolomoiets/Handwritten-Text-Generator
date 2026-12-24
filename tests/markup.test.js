const test = require('node:test'), assert = require('node:assert'), { load } = require('../tools/files.js');
const E = load(['parseMarkup', 'parseInline', 'abbreviate', 'rng', 'parseMath', 'compileExpr', 'makeWriter', 'mathBox', 'figBox', 'DEF', 'PAPERS']);
const kinds = s => E.parseMarkup(s).map(b => b.t).join(' ');

test('обычный текст остаётся текстом', () => { assert.equal(kinds('Привет, мир!\nЦена 5 * 3 = 15, a_b, C# и 50%'), 'par par'); assert.equal(E.parseInline('5 * 3 = 15, a_b').map(q => q.s).join(''), '5 * 3 = 15, a_b'); });
test('блоки', () => {
  assert.equal(kinds('# А\n## Б\nтекст\n- раз\n  - два\n1. три\nа) четыре\n> мысль\n---\n==='), 'head head par item item item item quote rule break');
  assert.equal(kinds('::: рамка\nвнутри\n:::\nпосле'), 'frame par'); assert.equal(kinds('| а | б |\n|---|---|\n| 1 | 2 |'), 'table'); assert.equal(kinds('$$x^2$$\n```график\ny = x\n```'), 'math fig');
  assert.equal(kinds('```схема\nбез конца'), 'fig'); assert.equal(kinds('::: рамка\nбез конца'), 'frame'); assert.equal(kinds('$$ x + 1'), 'math');
});
test('строчная разметка и экранирование', () => {
  const q = E.parseInline('**жир** __черта__ ==марк== ~~нет~~ $x$ {красным: да} [[поле]] {+вставка+} \\$5 и \\**так'); const T = t => q.filter(z => z.t === t);
  assert.ok(q.find(z => z.s === 'жир').style.b); assert.ok(q.find(z => z.s === 'черта').style.u); assert.ok(q.find(z => z.s === 'марк').style.m); assert.ok(q.find(z => z.s === 'нет').style.x);
  assert.equal(q.find(z => z.s === 'да').style.ink, 'red'); assert.equal(T('math')[0].s, 'x'); assert.equal(T('note')[0].s, 'поле'); assert.equal(T('ins')[0].s, 'вставка'); assert.match(q[q.length - 1].s, /\$5 и \*\*так/);
  assert.equal(E.parseInline('**не закрыто').map(z => z.s).join(''), '**не закрыто');
});
test('сокращения', () => { const f = (s, l = 5) => E.abbreviate(s, l, E.rng(1)); assert.equal(f('так как'), 'т.к.'); assert.equal(f('который'), 'к-рый'); assert.equal(f('и так далее.'), 'и т.д.'); assert.equal(f('Например, количество'), 'Напр., кол-во'); assert.equal(f('так как', 0), 'так как'); assert.equal(f('человечек'), 'человечек'); });

const st = { ...E.DEF }, W = E.makeWriter(5), box = s => E.mathBox(s, W, E.rng(1), st, true), fine = B => { assert.ok(B.w > 0 && B.up >= 0 && B.items.length); for (const i of B.items) for (const k of i.K) assert.ok(Number.isFinite(k[0]) && Number.isFinite(k[1])); };
test('формулы', () => {
  for (const s of ['x^2', '\\frac{a+b}{c}', '\\sqrt[3]{x+1}', '\\int_0^1 f(x)\\,dx', '\\sum_{i=1}^{n} i^2', '\\lim_{x\\to 0}\\frac{\\sin x}{x}', '\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}', '\\begin{cases}x>0\\\\y<1\\end{cases}', '\\vec{F}=m\\vec{a}', '\\alpha\\beta\\gamma\\Delta\\Omega', "f''(x)", '\\left(\\frac{u}{v}\\right)^2', '\\text{м/с}^2', 'a\\le b\\ge c\\ne d\\approx e', '\\overline{AB}\\parallel CD', 'x_{i}^{2}', 'P^*', '\\log_2 8=3', '30^\\circ']) fine(box(s));
  for (const s of ['\\frac{', '}{', '\\нет', 'x^', '\\begin{cases}', '\\sqrt', '{{{', '\\left(']) assert.doesNotThrow(() => box(s), s);
});
test('выражения графика считаются без eval', () => {
  const f = s => E.compileExpr(s); assert.equal(f('x^2-2')(3), 7); assert.equal(f('2x')(4), 8); assert.ok(Math.abs(f('sin(x)')(Math.PI / 2) - 1) < 1e-12); assert.ok(Math.abs(f('e^x')(1) - Math.E) < 1e-9); assert.equal(f('|x|')(-3), 3); assert.equal(f('1/(x+1)')(1), .5);
  for (const s of ['process.exit()', 'constructor.constructor("return 1")()', 'x;x', 'globalThis', 'fetch(1)']) { let v; try { v = f(s)(1); } catch (e) { continue; } assert.ok(typeof v === 'number', s); }
});
test('рисунки: верные рисуются, неверные не ломают страницу', () => {
  const cx = { W, r: E.rng(1), st, u: st.size / 100, width: 140 / (st.size / 100), flat: .05, wide: false }, draw = (kind, src) => E.figBox({ t: 'fig', kind, src: src.split('\n') }, cx);
  fine(draw('graph', 'y = x^2\nx: -2..2\nточка 1,1 A')); fine(draw('graph', 'y = 1/x\nx: -3..3')); fine(draw('scheme', 'A -> B: да\nB -> (C)\nC -> A')); fine(draw('scheme', 'A -> <условие> -> B')); fine(draw('draw', 'круг 10,10 5\nстрелка 0,0 20,10 | красным\nштриховка 0,0 10 10\nтекст 5,5 привет'));
  for (const [k, s] of [['graph', ''], ['graph', 'y = ((('], ['graph', 'x: 5..5\ny=x'], ['scheme', '->'], ['scheme', 'A -> A'], ['draw', 'круг'], ['draw', 'непонятно 1 2 3'], ['draw', '']]) assert.doesNotThrow(() => { const B = draw(k, s); if (B && !B.err) for (const i of B.items) for (const q of i.K) assert.ok(Number.isFinite(q[0]) && Number.isFinite(q[1]), k + ': ' + s); }, `${k}: ${s}`);
});
