const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), { core, read } = require('../tools/files.js'), app = f => fs.readFileSync(path.join(__dirname, '../app', f), 'utf8');
// логика редакторов без страницы: ядро и файлы app/edit-*.js в одной области видимости
const E = vm.runInThisContext(`(() => {\n${core().filter(f => !f.includes('gpu')).map(read).join('\n')}\nconst esc = s => String(s), S = DEF, writerOf = () => ({ seed: 54 });\n${['edit-core.js', 'edit-draw.js', 'edit-math.js', 'edit-forms.js', 'samples.js'].map(app).join('\n')}\nreturn { insertsOf, elOf, elLine, drawParse, drawText, drawMake, fitEl, guessShape, stmtLines, linesBox, texRow, rowTex, parseMath, MPAL, DTOOLS, GEOM, BUILD, SAMPLES, edWriter, figError, previewSvg, DEF, rng, EDS, INKW, moveEl };\n})()`, { filename: 'editors.js' });
const W = E.edWriter(), size = (b => [b[2] - b[0], b[3] - b[1]]);

test('вставки находятся в тексте и вырезаются точно', () => {
  const t = 'Текст $x^2$ и $y$ рядом\n```рисунок\nкруг 5,5 3\n```\nЦена 5\\$ и 6\\$\n| а | б |\n|---|---|\n| 1 | 2 |\n$$\n\\frac{a}{b}\n$$\n```\nпросто код $z$\n```\n$$c$$', L = E.insertsOf(t);
  assert.deepEqual(L.map(q => [q.kind, q.src]), [['tex', 'x^2'], ['tex', 'y'], ['draw', 'круг 5,5 3'], ['table', '| а | б |\n|---|---|\n| 1 | 2 |'], ['math', '\\frac{a}{b}'], ['math', 'c']]); assert.equal(t.slice(L[0].a, L[0].b), '$x^2$'); assert.match(t.slice(L[2].a, L[2].b), /^```рисунок[^]*```$/); assert.match(t.slice(L[4].a, L[4].b), /^\$\$[^]*\$\$$/);
  for (const s of Object.values(E.SAMPLES)) for (const q of E.insertsOf(s)) assert.ok(q.b > q.a && s.slice(q.a, q.b).includes(q.src.split('\n')[0]));
});
test('каждая фигура рисунка: строка → фигура → та же строка', () => {
  for (const [, L] of E.DTOOLS) for (const [k] of L) { if (/^(sel|smart|pen)$/.test(k)) continue; const e = { ...E.drawMake(k, [20, 60], [45, 80]), ink: 'red' }; if (k === 'текст') e.s = 'сила $\\vec{F}$; 5 Н'; if (k === 'размер') e.s = '12 см'; const s = E.elLine(e), q = E.elOf(s); assert.ok(!q.raw, k + ': ' + s); assert.equal(E.elLine(q), s); assert.ok(E.stmtLines(s, 1, W).length, k); assert.equal(q.ink, 'red'); }
  const d = E.drawParse('цвет: синим\nквадрат 0,0 10; линия 0,0 5,5 9,1 | зелёным\nчто-то 3\nподпись: рис. 1'); assert.deepEqual(d.E.map(e => e.raw || e.w + ' ' + e.ink), ['прямоугольник blue', 'линия green', 'что-то 3']); assert.equal(d.cap, 'рис. 1'); assert.match(E.drawText(d.E, d.cap), /что-то 3\nподпись: рис\. 1$/);
});
test('фигуру можно подогнать под рамку', () => {
  for (const [g, L] of E.DTOOLS) if (/Фигуры|Тела/.test(g)) for (const [k] of L) for (const [w, h] of [[30, 30], [50, 34], [20, 44]]) { const b = E.linesBox(E.stmtLines(E.elLine(E.drawMake(k, [10, 10], [10 + w, 10 + h])), 3, W)), [bw, bh] = size(b); assert.ok(bw <= w + 2.5 && bh <= h + 2.5, `${k} ${w}×${h}: вышло ${bw.toFixed(1)}×${bh.toFixed(1)}`); assert.ok(bw > w - 3 || bh > h - 3, `${k} слишком мал: ${bw.toFixed(1)}×${bh.toFixed(1)}`); }
});
test('умная линия узнаёт фигуры, начерченные дрожащей рукой', () => {
  const r = E.rng(7), snap = v => Math.round(v / 2.5) * 2.5, path = (P, close) => { const o = []; const Q = close ? [...P, P[0]] : P; for (let i = 1; i < Q.length; i++) for (let k = 0; k < 14; k++) o.push([Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * k / 14 + r.n(.35), Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * k / 14 + r.n(.35)]); o.push(Q[Q.length - 1]); return o; }, oval = (a, b) => Array.from({ length: 50 }, (_, i) => { const t = 1 + i / 48 * 6.283; return [50 + a * Math.cos(t) + r.n(.35), 50 + b * Math.sin(t) + r.n(.35)]; }); let bad = 0;
  for (let i = 0; i < 40; i++) { const T = [[oval(15, 15), 'круг'], [oval(24, 12), 'эллипс'], [path([[10, 10], [50, 24]]), 'линия'], [path([[10, 50], [50, 52], [28, 12]], 1), 'треугольник'], [path([[10, 10], [50, 11], [49, 40], [11, 41]], 1), 'прямоугольник'], [path([[10, 10], [40, 10], [40, 40]]), 'линия']]; for (const [P, w] of T) if (E.guessShape(P, snap).w !== w) bad++; } assert.ok(bad <= 6, `не узнано ${bad} из 240`);
});
test('формулы: LaTeX → окошки → LaTeX рисуется так же', () => {
  const F = [...Object.values(E.MPAL).flat().filter(s => /[\\^_]/.test(s) && s.length > 1), ...Object.values(E.SAMPLES).flatMap(s => E.insertsOf(s).filter(q => /math|tex/.test(q.kind)).map(q => q.src))];
  for (const s of F) { const a = E.rowTex(E.texRow(s)), b = E.rowTex(E.texRow(a)); assert.equal(b, a, s); assert.ok(a.length, s); assert.ok(E.previewSvg('$$' + a + '$$', W, E.DEF).svg.length > 100, a); }
  for (const [s, w] of [['\\left(\\frac{a}{b}\\right)^2', '\\left(\\frac{a}{b}\\right)^2'], ['x_{1,2}\\le 5', 'x_{1,2}\\le 5'], ['\\text{при }x>0', '\\text{при}\\;x>0'], ['30^\\circ', '30^\\circ']]) assert.equal(E.rowTex(E.texRow(s)), w);
});
test('заготовки чертежей и построения верны', () => {
  for (const k in E.GEOM) assert.equal(E.figError('geom', [E.GEOM[k]], W, E.DEF), '', k);
  for (const [n, P, s, nw] of E.BUILD) { const cube = n === 'Сечение', A = cube ? ['A', 'B1', 'C'] : n === 'Пересечение' ? ['A', 'M', 'B', 'K'] : ['A', 'B', 'C', 'A'], L = s.replace(/[1-4*t]/g, c => c === '*' ? nw : c === 't' ? '' : A[c - 1]); assert.equal(E.figError('geom', cube ? [E.GEOM['Куб'], L] : [E.GEOM['Треугольник'], 'медиана AM', 'медиана BK', L.replace(/^медиана AM$/, 'медиана CP').replace(/^середина M/, 'середина T')], W, E.DEF), '', n + ': ' + L); assert.equal(P.length, new Set(s.match(/[1-4]/g)).size, n); }
});
