const test = require('node:test'), assert = require('node:assert'), { load } = require('../tools/files.js');
const E = load(['figBox', 'makeWriter', 'rng', 'DEF', 'DOODLES', 'board', 'solid', 'layout', 'strokesOf', 'parseMarkup']), st = { ...E.DEF }, W = E.makeWriter(5);
const cx = () => ({ W, r: E.rng(1), st, u: st.size / 100, width: 140 / (st.size / 100), flat: .05, wide: false }), draw = (kind, src) => E.figBox({ kind, src: src.split('\n') }, cx());
const fine = (B, name) => { assert.ok(B && !B.err, `${name}: ${B && B.err}`); assert.ok(B.w > 0 && B.items.length); for (const i of B.items) for (const k of i.K) assert.ok(Number.isFinite(k[0]) && Number.isFinite(k[1]), name); return B; };

test('геометрия: построения и обозначения', () => {
  for (const s of ['треугольник ABC', 'треугольник ABC 30 40 50\nвысота BH\nмедиана AM\nбиссектриса CL', 'прямоугольный треугольник ABC 40 30\nотрезок AB = 5 см\nугол ABC = 30°', 'равносторонний треугольник KLM 30', 'равнобедренный треугольник ABC 30 40', 'квадрат ABCD 30\nдиагональ AC\nдиагональ BD\nпересечение O AC BD', 'трапеция ABCD\nпараллельны AD BC', 'ромб ABCD', 'шестиугольник ABCDEF 15', 'правильный пятиугольник 12', 'окружность O 15\nA = 40,0\nкасательная AT O', 'треугольник ABC\nвписанная ABC O\nописанная ABC Q', 'A 0,0\nB 30,10\nпрямая AB\nточка M на AB 1:2', 'A 0,0; B 30,0; C 10,20\nугол BAC\nравны углы ABC BCA\nравны AB BC\nзакрасить ABC', 'оси 30 20', 'треугольник АВС\nвысота СН']) fine(draw('geom', s), s);
  for (const s of ['треугольник ABC 10 10 90', 'отрезок AB', 'высота CH', 'абракадабра', 'угол AB', 'касательная AT O', 'треугольник AB', 'квадрат ABC 20']) { const B = draw('geom', s); assert.ok(B && B.err, 'нет объяснения ошибки: ' + s); }
});
test('объёмные тела: невидимых рёбер столько, сколько нужно', () => {
  const count = (word, n, o = {}) => { const B = E.board(cx(), 'pencil'); let dash = 0, line = 0; const d = B.dash, l = B.line; B.dash = (...a) => { dash++; d(...a); }; B.line = (...a) => { line++; l(...a); }; E.solid(B, word, n, o); return [line, dash]; };
  assert.deepEqual(count('куб', [20]), [9, 3]); assert.deepEqual(count('параллелепипед', [30, 20, 10]), [9, 3]); assert.deepEqual(count('пирамида', [4, 20, 30]), [5, 3]); assert.equal(count('призма', [6, 10, 20]).reduce((a, b) => a + b), 18); assert.equal(count('тетраэдр', [20]).reduce((a, b) => a + b), 6); assert.equal(count('октаэдр', [20]).reduce((a, b) => a + b), 12);
  for (const s of ['куб ABCDA1B1C1D1 20\nсечение A B1 C', 'цилиндр 10 20 с осью', 'конус 10 20 с высотой', 'шар 12 с радиусом', 'полушар 12', 'усечённый конус 12 6 20', 'усечённая пирамида 4 20 20', 'призма 3 20 20', 'пирамида SABC 20 25']) fine(draw('geom', s), s); assert.ok(draw('geom', 'куб').err);
});
test('рисунок: фигуры и готовые картинки', () => {
  for (const k in E.DOODLES) fine(draw('draw', `${k} 0,0 20`), k);
  for (const s of ['квадрат 0,0 10', 'треугольник 0,0 10,0 5,8', 'кривая 0,0 10,5 20,0', 'пружина 0,0 30,0', 'волна 0,0 30,0', 'размер 0,0 30,0 5 см', 'закрасить 0,0 10,0 5,8', 'куб 0,20 15', 'усечённый конус 0,30 10 5 20', 'текст 0,0 сила $\\vec{F}$; тяжести', 'линия 0,0 5,5; круг 10,10 4']) fine(draw('draw', s), s);
  assert.match(draw('draw', 'круг 1,1').err, /ждёт чисел/); assert.match(draw('draw', 'загогулина 1').err, /не знаю/);
});
test('блоки узнаются по-русски и по-украински', () => { const k = s => E.parseMarkup('```' + s + '\nx\n```')[0].kind; assert.equal(k('геометрия'), 'geom'); assert.equal(k('чертёж'), 'geom'); assert.equal(k('креслення'), 'geom'); assert.equal(k('малюнок'), 'draw'); assert.equal(k('схема'), 'scheme'); assert.equal(k('python'), 'code'); });
