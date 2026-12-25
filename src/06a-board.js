/* ───────────── доска: чем чертят все рисунки ─────────────
   Координаты в миллиметрах, y вниз. Карандаш или чернила задаются для каждой линии. */
function board(cx, def) {
  const { r, u } = cx, m = v => v / u, it = []; let sx = 1;
  const B = {
    it, def, r, cx, get now() { return it.length; },
    line(x1, y1, x2, y2, ink) { it.push(seg(m(x1), -m(y1), m(x2), -m(y2), cx, ink || B.def)); },
    dash(x1, y1, x2, y2, ink) { it.push(...dashed(m(x1), -m(y1), m(x2), -m(y2), cx, ink || B.def)); },
    path(P, ink, o = {}) { const Q = o.closed ? [...P, [P[0][0] + r.n(.15), P[0][1] + r.n(.15), P[0][2]]] : P; it.push(poly(Q.map(([x, y, c]) => [m(x), -m(y), c || 0]), r, { j: o.j ?? 1, ink: ink || B.def, line: o.line })); },
    poly(P, ink, o = {}) { for (let i = 0; i < P.length - (o.open ? 1 : 0); i++) { const a = P[i], b = P[(i + 1) % P.length]; (o.dash ? B.dash : B.line)(a[0], a[1], b[0], b[1], ink); } },
    // дуга в градусах против часовой стрелки
    oval(x, y, a, b, t0 = 0, t1 = 360, ink, o = {}) {
      const full = Math.abs(t1 - t0) >= 360, s0 = full ? r.u(40, 150) : t0, s1 = full ? s0 + 368 : t1, at = t => { const q = t * Math.PI / 180; return [x + Math.cos(q) * a, y - Math.sin(q) * b]; };
      if (o.dash) { const L = Math.abs(s1 - s0) * Math.PI / 180 * (Math.abs(a) + Math.abs(b)) / 2, n = Math.max(3, Math.round(L / 2.5)); for (let i = 0; i < n; i++) { const A = s0 + (s1 - s0) * i / n, D = (s1 - s0) / n * .6; B.path([at(A), at(A + D / 2), at(A + D)], ink, { j: .4, line: 2 }); } return; }
      const n = Math.max(6, Math.round(Math.abs(s1 - s0) / 14)), P = []; for (let i = 0; i <= n; i++) P.push(at(s0 + (s1 - s0) * i / n)); B.path(P, ink, { j: 1.4 }); },
    arrow(x1, y1, x2, y2, ink, L) { B.line(x1, y1, x2, y2, ink); B.head(x2, y2, Math.atan2(-(y2 - y1), x2 - x1), ink, L); },
    head(x, y, an, ink, L = 1.6) { it.push(head(m(x), -m(y), an, cx, ink || B.def, m(L))); },
    dot(x, y, ink, R = .35) { const a = m(R), X = m(x), Y = -m(y); it.push({ K: [[X - a, Y, 0], [X, Y + a, 0], [X + a, Y, 0], [X, Y - a, 0], [X - a, Y + a * .2, 0], [X + a * .3, Y, 0]], x: 0, y: 0, s: 1, line: 1, w: 1.5, ink: ink || B.def }); },
    // размер надписи, мм: обычные слова и формулы в $…$
    box(s, k = .85) { const o = []; let x = 0; for (const [i, q] of String(s).split('$').entries()) { if (!q.trim()) continue; const b = i % 2 ? mathBox(q, cx.W, r, cx.st, false) : lineBox(q, cx, 1); if (o.length) x += 60; o.push(...shift(b, x, 0)); x += b.w; } const b = boxOf(o.map(q => ({ ...q, x: q.x * k, y: q.y * k, s: q.s * k })), x * k); return { ...b, W: b.w * u, U: b.up * u, D: b.dn * u }; },
    // al: 0 слева, .5 по центру, 1 справа; va: 0 — на линии, .5 — по середине строчной буквы
    text(s, x, y, o = {}) { const b = o.box || B.box(s, o.k ?? .85); it.push(...shift(b, m(x) - b.w * (o.al || 0), -m(y) - (o.va ? 100 * (o.k ?? .85) * o.va : 0)).map(q => ({ ...q, ink: o.ink === 'pencil' ? undefined : o.ink }))); return b; },
    // штриховка многоугольника параллельными линиями
    hatch(P, ink, step = 1.8, an = 45) {
      const c = Math.cos(an * Math.PI / 180), s = Math.sin(an * Math.PI / 180), Q = P.map(([x, y]) => [x * c - y * s, x * s + y * c]), ys = Q.map(q => q[1]), back = ([X, Y]) => [X * c + Y * s, -X * s + Y * c];
      for (let y = Math.min(...ys) + step * .5; y < Math.max(...ys); y += step + r.n(step * .1)) { const X = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; if ((a[1] > y) !== (b[1] > y)) X.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) if (X[i + 1] - X[i] > .5) B.line(...back([X[i] + .2, y]), ...back([X[i + 1] - .2, y]), ink); } },
    bounds() { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of it) for (const p of q.K) { const X = q.x + p[0] * q.s, Y = q.y + p[1] * q.s; a = Math.min(a, X); b = Math.max(b, X); c = Math.min(c, Y); d = Math.max(d, Y); } return [a, b, c, d]; },
    done(cap) { if (!it.length) return null; const [a, b, c, d] = B.bounds(); for (const q of it) { q.x -= a; q.y -= c; } return caption(it, b - a, d - c, cap, cx); }
  };
  return B;
}
const numsOf = s => (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
const CAPTION = /^(?:подпись|підпис|caption)\s*:\s*(.+)$/i;

/* ───────────── объёмные тела: видимые рёбра сплошные, невидимые пунктиром ─────────────
   Возвращают точки на листе (мм, y вверх от левого нижнего угла) и рисуют себя через put. */
const SOLID = [['куб', /^(куб|cube)/, 1], ['параллелепипед', /^(паралл?елеп|брус|box)/, 3], ['призма', /^(призм|prism)/, 3], ['пирамида', /^(пирам|пірам|pyram)/, 2], ['тетраэдр', /^(тетра)/, 1], ['октаэдр', /^(окта)/, 1], ['цилиндр', /^(цилинд|циліндр|cylin)/, 2], ['конус', /^(конус|cone)/, 2], ['шар', /^(шар|сфер|куля|sphere|ball)/, 1], ['полушар', /^(полуш|полусф|півкул)/, 1]];
function solid(B, word, n, o = {}) {
  const cut = /^ус[еі]ч/.test(word) || o.cut, kind = o.kind || (SOLID.find(d => d[1].test(word)) || [])[0], ink = o.ink, pts = {}, X0 = o.x || 0, Y0 = o.y || 0, names = o.names || [];
  const at = ([x, y]) => [X0 + x, Y0 - y], line = (a, b, hid) => (hid ? B.dash : B.line)(...at(a), ...at(b), ink), need = k => { for (let i = 0; i < k; i++) if (!(n[i] > 0)) throw Error(`«${word}» ждёт размеры: ${k}`); };
  const label = (def, P) => { def.forEach((q, i) => { pts[names[i] || q] = at(P[i]); }); };
  // выпуклый многогранник: V — вершины [x, y, глубина], F — грани
  const hull = (V, F, kx, ky, def, extra = []) => {
    const pr = ([x, y, z]) => [x + z * kx, y + z * ky], C = [0, 1, 2].map(i => V.reduce((s, v) => s + v[i], 0) / V.length), E = new Map();
    for (const f of F) { const [a, b, c] = f.map(i => V[i]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (N.reduce((s, v, i) => s + v * (a[i] - C[i]), 0) < 0) N = N.map(v => -v); const vis = -N[0] * kx - N[1] * ky + N[2] < -1e-9; f.forEach((p, i) => { const q = f[(i + 1) % f.length], k = Math.min(p, q) + '-' + Math.max(p, q); E.set(k, E.get(k) || vis); }); }
    const all = V.map(pr), x0 = Math.min(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), P = all.map(([x, y]) => [x - (o.pin ? 0 : x0), y - (o.pin ? 0 : y0)]); for (const [k, vis] of [...E].sort((a, b) => b[1] - a[1])) { const [a, b] = k.split('-').map(Number); line(P[a], P[b], !vis); if (o.link) o.link(names[a] || def[a], names[b] || def[b]); }
    label(def, P); return { pts, mid: extra.map(v => { const q = pr(v); return at([q[0] - (o.pin ? 0 : x0), q[1] - (o.pin ? 0 : y0)]); }) };
  };
  const box = (a, b, h, k = 1) => { const s = (1 - k) / 2, t = (x, z) => [a * (s + x * k), h, b * (s + z * k)]; return hull([[0, 0, 0], [0, 0, b], [a, 0, b], [a, 0, 0], t(0, 0), t(0, 1), t(1, 1), t(1, 0)], [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], .38, .33, ['A', 'B', 'C', 'D', 'A1', 'B1', 'C1', 'D1'], [[a / 2, 0, b / 2], [a / 2, h, b / 2]]); };
  const ring = (N, R, y) => { const a0 = { 3: 200, 4: 200, 5: 198, 6: 190 }[N] || 200; return Array.from({ length: N }, (_, i) => { const t = (a0 - i * 360 / N) * Math.PI / 180; return [R * Math.cos(t), y, R * Math.sin(t)]; }); }, rad = (N, side) => side / 2 / Math.sin(Math.PI / N);
  const axis = (a, b, on) => { if (on) { B.dash(...a, ...b, ink); } };
  let R;
  if (kind === 'куб') { need(1); R = box(n[0], n[0], n[0]); }
  else if (kind === 'параллелепипед') { need(3); R = box(n[0], n[1], n[2]); }
  else if (kind === 'призма') { const N = Math.max(3, Math.min(12, Math.round(n[0]))); need(3); if (N === 4) R = box(n[1], n[1], n[2]); else { const q = rad(N, n[1]), V = [...ring(N, q, 0), ...ring(N, q, n[2])], I = Array.from({ length: N }, (_, i) => i); R = hull(V, [I, I.map(i => i + N), ...I.map(i => [i, (i + 1) % N, (i + 1) % N + N, i + N])], .1, .36, [...I.map(i => 'ABCDEFGHIJKL'[i]), ...I.map(i => 'ABCDEFGHIJKL'[i] + '1')], [[0, 0, 0], [0, n[2], 0]]); } }
  else if (kind === 'пирамида' || kind === 'тетраэдр') {
    if (kind === 'тетраэдр') { need(1); n = [3, n[0], n[0] * .816]; } else if (n.length < 3) n = [names.length > 3 ? names.length - 1 : 4, ...n]; need(3); const N = Math.max(3, Math.min(12, Math.round(n[0]))), I = Array.from({ length: N }, (_, i) => i), a = n[1], h = n[2], base = N === 4 ? [[0, 0, 0], [0, 0, a], [a, 0, a], [a, 0, 0]] : ring(N, rad(N, a), 0), c = N === 4 ? [a / 2, a / 2] : [0, 0], kx = N === 4 ? .38 : .1, ky = N === 4 ? .33 : .36;
    if (cut) { const k = .5, top = base.map(([x, , z]) => [c[0] + (x - c[0]) * k, h, c[1] + (z - c[1]) * k]); R = hull([...base, ...top], [I, I.map(i => i + N), ...I.map(i => [i, (i + 1) % N, (i + 1) % N + N, i + N])], kx, ky, [...I.map(i => 'ABCDEFGHIJKL'[i]), ...I.map(i => 'ABCDEFGHIJKL'[i] + '1')], [[c[0], 0, c[1]], [c[0], h, c[1]]]); }
    else { R = hull([[c[0], h, c[1]], ...base], [I.map(i => i + 1), ...I.map(i => [0, i + 1, (i + 1) % N + 1])], kx, ky, ['S', ...I.map(i => 'ABCDEFGHIJKL'[i])], [[c[0], 0, c[1]]]); if (/высот/.test(o.rest || '')) { const S = pts[names[0] || 'S']; axis(S, R.mid[0], true); pts.O = pts.O || R.mid[0]; } } }
  else if (kind === 'октаэдр') { need(1); const a = n[0] / 2 * 1.414; R = hull([...ring(4, a, 0), [0, a, 0], [0, -a, 0]], [0, 1, 2, 3].flatMap(i => [[i, (i + 1) % 4, 4], [i, (i + 1) % 4, 5]]), .1, .3, ['A', 'B', 'C', 'D', 'S', 'S1']); }
  else if (kind === 'цилиндр' || kind === 'конус') {
    need(2); const q = n[0], q2 = cut ? (n.length > 2 ? n[1] : q * .5) : kind === 'конус' ? 0 : q, h = cut && n.length > 2 ? n[2] : n[1], e = .28, O = at([q, q * e]), T = at([q, q * e + h]); B.oval(...O, q, q * e, 180, 360, ink); B.oval(...O, q, q * e, 0, 180, ink, { dash: true }); if (q2) B.oval(...T, q2, q2 * e, 0, 360, ink); B.line(O[0] - q, O[1], T[0] - q2, T[1], ink); B.line(O[0] + q, O[1], T[0] + q2, T[1], ink);
    pts[names[0] || (kind === 'конус' && !cut ? 'S' : 'O1')] = T; pts[names[1] || 'O'] = O; if (/ось|осью|высот|радиус/.test(o.rest || '')) { axis(T, O, true); if (/радиус/.test(o.rest)) B.dash(...O, O[0] + q, O[1], ink); B.dot(...O, ink); } }
  else if (kind === 'шар' || kind === 'полушар') { need(1); const q = n[0], O = at([q, kind === 'шар' ? q : q * .28]); if (kind === 'шар') B.oval(...O, q, q, 0, 360, ink); else B.oval(...O, q, q, 0, 180, ink); B.oval(...O, q, q * .28, 180, 360, ink); B.oval(...O, q, q * .28, 0, 180, ink, { dash: true }); pts[names[0] || 'O'] = O; if (/радиус/.test(o.rest || '')) { B.dash(...O, O[0] + q, O[1], ink); B.dot(...O, ink); } }
  else throw Error('не знаю тело «' + word + '»');
  return pts;
}

/* ───────────── готовые рисунки: рамка 1×1, y вниз ───────────── */
const DOODLES = {
  'дом': b => { b.p([[.1, .45], [.1, 1], [.9, 1], [.9, .45]], 1); b.l([[0, .5], [.5, 0], [1, .5]]); b.p([[.42, 1], [.42, .66], [.62, .66], [.62, 1]]); b.p([[.2, .56], [.2, .74], [.36, .74], [.36, .56]], 1); b.l([[.28, .56], [.28, .74]]); b.l([[.72, .2], [.72, .06], [.82, .06], [.82, .32]]); },
  'дерево': b => { b.c([[.44, 1], [.46, .75], [.44, .58]]); b.c([[.58, 1], [.56, .78], [.58, .58]]); b.c([[.5, .6], [.25, .66], [.06, .5], [.14, .3], [.3, .24], [.34, .06], [.6, .02], [.74, .16], [.92, .26], [.94, .48], [.76, .62], [.5, .6]]); },
  'солнце': b => { b.o(.5, .5, .24); for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4 + .2; b.l([[.5 + Math.cos(t) * .32, .5 + Math.sin(t) * .32], [.5 + Math.cos(t) * .5, .5 + Math.sin(t) * .5]]); } },
  'облако': b => b.c([[.2, .8], [.04, .7], [.06, .5], [.22, .46], [.28, .26], [.5, .2], [.66, .36], [.86, .38], [.98, .56], [.9, .76], [.7, .82], [.45, .8], [.2, .8]]),
  'человек': b => { b.o(.5, .14, .13); b.l([[.5, .27], [.5, .66]]); b.l([[.24, .5], [.5, .36], [.76, .5]]); b.l([[.3, 1], [.5, .66], [.7, 1]]); },
  'сердце': b => b.c([[.5, .28, 1], [.36, .08], [.12, .1], [.04, .34], [.2, .62], [.5, .94, 1], [.8, .62], [.96, .34], [.88, .1], [.64, .08], [.5, .28]]),
  'звезда': b => b.p(Array.from({ length: 10 }, (_, i) => { const t = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .2 : .5; return [.5 + Math.cos(t) * q, .52 + Math.sin(t) * q]; }), 1),
  'смайлик': b => { b.o(.5, .5, .46); b.d(.34, .38); b.d(.66, .38); b.c([[.26, .6], [.38, .74], [.5, .78], [.62, .74], [.74, .6]]); },
  'цветок': b => { for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; b.o(.5 + Math.cos(t) * .19, .28 + Math.sin(t) * .19, .1); } b.o(.5, .28, .09); b.c([[.5, .52], [.52, .76], [.5, 1]]); b.c([[.51, .82], [.68, .66], [.78, .7], [.68, .82], [.51, .84]]); },
  'машина': b => { b.c([[.04, .72], [.02, .52, 1], [.22, .46], [.34, .24, 1], [.66, .24, 1], [.8, .46], [.98, .54], [.97, .72, 1], [.86, .72]]); b.l([[.4, .72], [.64, .72]]); b.l([[.04, .72], [.16, .72]]); b.o(.28, .74, .11); b.o(.75, .74, .11); b.l([[.5, .25], [.5, .46]]); b.l([[.26, .46], [.78, .46]]); },
  'кот': b => { b.o(.5, .34, .24); b.l([[.3, .2], [.28, .02], [.42, .12]]); b.l([[.58, .12], [.72, .02], [.7, .2]]); b.d(.41, .31); b.d(.59, .31); b.l([[.47, .4], [.53, .4], [.5, .44], [.47, .4]]); b.c([[.32, .54], [.22, .8], [.3, 1], [.7, 1], [.78, .8], [.68, .54]]); b.c([[.74, .94], [.94, .9], [.96, .7], [.86, .62]]); b.l([[.2, .38], [.38, .4]]); b.l([[.62, .4], [.8, .38]]); },
  'лампочка': b => { b.c([[.38, .7], [.36, .56], [.2, .4], [.24, .14], [.5, .02], [.76, .14], [.8, .4], [.64, .56], [.62, .7]]); b.l([[.38, .7], [.62, .7]]); b.l([[.39, .8], [.61, .8]]); b.l([[.42, .9], [.58, .9]]); b.c([[.44, .7], [.4, .44], [.5, .52], [.6, .44], [.56, .7]]); },
  'колба': b => { b.l([[.38, .02], [.62, .02]]); b.c([[.42, .02], [.42, .36, 1], [.1, .9], [.16, 1], [.84, 1], [.9, .9], [.58, .36, 1], [.58, .02]]); b.c([[.24, .68], [.4, .72], [.6, .66], [.76, .68]]); b.o(.42, .84, .04); b.o(.6, .8, .03); },
  'галочка': b => b.l([[.05, .55], [.36, .95], [.98, .05]]), 'крест': b => { b.l([[.05, .05], [.95, .95]]); b.l([[.95, .05], [.05, .95]]); }
};
function doodle(B, name, x, y, s, ink) { const X = v => x + v * s, Y = v => y + v * s; DOODLES[name]({ l: P => B.path(P.map(([a, b]) => [X(a), Y(b), 1]), ink, { j: .8 }), p: (P, closed) => B.poly(P.map(([a, b]) => [X(a), Y(b)]), ink, { open: !closed }), c: P => B.path(P.map(([a, b, c]) => [X(a), Y(b), c]), ink, { j: 1.2 }), o: (a, b, q) => B.oval(X(a), Y(b), q * s, q * s, 0, 360, ink), d: (a, b) => B.dot(X(a), Y(b), ink, Math.max(.35, s * .02)) }); }

/* ───────────── блок «рисунок»: фигуры по координатам, y вниз ───────────── */
const DRAW = [['линия', /^(лин|лін|ломан|ламан|line)/, 4], ['пунктир', /^(пункт|dash)/, 4], ['стрелка', /^(стрел|стріл|arrow)/, 4], ['круг', /^(круг|коло|окруж|circle)/, 3], ['эллипс', /^(эллипс|еліпс|овал|ellipse)/, 4], ['дуга', /^(дуга|arc)/, 3], ['прямоугольник', /^(прямоуг|прямок|прям|rect)/, 4], ['квадрат', /^(квадрат|square)/, 3], ['треугольник', /^(треуг|трикут|triang)/, 6], ['многоугольник', /^(многоуг|багатокут|polygon)/, 6], ['кривая', /^(крив|curve)/, 4], ['штриховка', /^(штрих|hatch)/, 4], ['закрасить', /^(закрас|заливк|зафарб|fill)/, 6], ['точка', /^(точка|крапка|point)/, 2], ['пружина', /^(пруж|spring)/, 4], ['волна', /^(волн|хвил|wave)/, 4], ['размер', /^(размер|розмір|dim)/, 4], ['текст', /^(текст|надпис|напис|text)/, 2]];
// «;» разделяет фигуры, но в подписи может быть просто точкой с запятой
const known = w => DRAW.some(d => d[1].test(w)) || partOf(w) || SOLID.some(d => d[1].test(w)) || /^(ус[еі]ч|подпись|підпис|цвет|колір)/.test(w) || Object.keys(DOODLES).some(k => w.startsWith(k.slice(0, Math.max(3, k.length - 1))));
const splitFigs = l => { const o = []; for (const q of l.split(';')) { const w = (/^\s*(\S+)/.exec(q) || [])[1]; if (o.length && !(w && known(w.toLowerCase()))) o[o.length - 1] += ';' + q; else o.push(q); } return o; };
// одна фигура строкой: «круг 30,20 8 | красным»
function drawStmt(B, L, ic) {
  const { r } = B;
  const c = /^\S+/.exec(L)[0].toLowerCase(), rest = L.slice(c.length), n = numsOf(rest), ink = ic || B.def, D = DRAW.find(d => d[1].test(c)), S = SOLID.find(d => d[1].test(c)) || (/^ус[еі]ч/.test(c) ? [] : null), E = partOf(c), Z = Object.keys(DOODLES).find(k => c.startsWith(k.slice(0, Math.max(3, k.length - 1)))), pts = () => { const P = []; for (let i = 0; i + 1 < n.length; i += 2) P.push([n[i], n[i + 1]]); return P; };
  if (S) { if (n.length < 3) throw Error(`«${c}» ждёт место x,y и размеры`); const w = /^ус/.test(c) ? rest.trim().split(/\s+/)[0].toLowerCase() : c; solid(B, w, n.slice(2), { x: n[0], y: n[1], ink, rest, cut: /^ус/.test(c) }); return; }
  if (E) { if (n.length < 4) throw Error(`«${E}» ждёт две точки: откуда и куда`); drawPart(B, E, [n[0], n[1]], [n[2], n[3]], rest.replace(/^\s*(?:-?[\d.]+\s*,\s*-?[\d.]+\s*){2}/, '').trim(), ink); return; }
  if (Z && !D) { if (n.length < 2) throw Error(`«${Z}» ждёт место x,y и размер`); doodle(B, Z, n[0], n[1], n[2] || 20, ink); return; }
  if (!D) throw Error(`не знаю слово «${c}»`); if (n.length < D[2]) throw Error(`«${D[0]}» ждёт чисел: ${D[2]}, а их ${n.length}`);
  switch (D[0]) {
    case 'линия': B.poly(pts(), ink, { open: true }); break; case 'пунктир': B.poly(pts(), ink, { open: true, dash: true }); break;
    case 'стрелка': { const P = pts(); for (let i = 0; i + 2 < P.length; i++) B.line(...P[i], ...P[i + 1], ink); B.arrow(...P[P.length - 2], ...P[P.length - 1], ink); break; }
    case 'круг': B.oval(n[0], n[1], n[2], n[2], 0, 360, ink); break; case 'эллипс': B.oval(n[0], n[1], n[2], n[3], 0, 360, ink); break; case 'дуга': B.oval(n[0], n[1], n[2], n[2], n[3] || 0, n[4] ?? 90, ink); break;
    case 'прямоугольник': B.poly([[n[0], n[1]], [n[0] + n[2], n[1]], [n[0] + n[2], n[1] + n[3]], [n[0], n[1] + n[3]]], ink); break; case 'квадрат': B.poly([[n[0], n[1]], [n[0] + n[2], n[1]], [n[0] + n[2], n[1] + n[2]], [n[0], n[1] + n[2]]], ink); break;
    case 'треугольник': case 'многоугольник': B.poly(pts(), ink); break; case 'кривая': B.path(pts(), ink, { j: 1.2 }); break;
    case 'штриховка': if (n.length >= 6) B.hatch(pts(), ink); else B.hatch([[n[0], n[1]], [n[0] + n[2], n[1]], [n[0] + n[2], n[1] + n[3]], [n[0], n[1] + n[3]]], ink); break; case 'закрасить': B.hatch(pts(), ink, .7, 38); break;
    case 'точка': B.dot(n[0], n[1], ink); break;
    case 'пружина': case 'волна': { const [a, b, c2, d] = n, L2 = Math.hypot(c2 - a, d - b) || 1, ux = (c2 - a) / L2, uy = (d - b) / L2, w = D[0] === 'волна', k = Math.max(3, Math.round(L2 / (w ? 6 : 3.4))), q = n[4] || (w ? 2 : 2.6), P = [[a, b]], st = w ? 0 : 2.5; if (!w) P.push([a + ux * st, b + uy * st, 1]); for (let i = 0; i < k * 2; i++) { const t = st + (L2 - 2 * st) * (i + .5) / (k * 2), s = i % 2 ? q : -q; P.push([a + ux * t - uy * s, b + uy * t + ux * s, w ? 0 : 1]); } if (!w) P.push([c2 - ux * st, d - uy * st, 1]); P.push([c2, d]); B.path(P, ink, { j: .7 }); break; }
    case 'размер': { const [a, b, c2, d] = n, an = Math.atan2(-(d - b), c2 - a), s = rest.replace(/^\s*(?:-?[\d.]+\s*,\s*-?[\d.]+\s*){2}/, '').trim() || String(Math.round(Math.hypot(c2 - a, d - b))); B.arrow(a, b, c2, d, ink, 1.4); B.head(a, b, an + Math.PI, ink, 1.4); const vert = Math.abs(d - b) > Math.abs(c2 - a); B.text(s, (a + c2) / 2 + (vert ? 1.2 : 0), (b + d) / 2 - (vert ? 0 : 1), { al: vert ? 0 : .5, va: vert ? .5 : 0, k: .75, ink }); break; }
    case 'текст': B.text(rest.replace(/^\s*-?[\d.]+\s*,\s*-?[\d.]+\s*/, '').replace(/^["«]|["»]$/g, ''), n[0], n[1], { ink }); break;
  }
}
function figDraw(src, cx) {
  const B = board(cx, 'pencil'); let cap = '';
  for (const L0 of src.flatMap(splitFigs)) { const [L, ic] = inkTail(L0); if (!L) continue; let m; if ((m = CAPTION.exec(L))) { cap = m[1]; continue; } if ((m = /^(?:цвет|колір)\s*:?\s*(\S+)$/i.exec(L))) { B.def = inkByWord(m[1]) || B.def; continue; } drawStmt(B, L, ic); }
  return B.done(cap);
}
FIGS.draw = figDraw;
