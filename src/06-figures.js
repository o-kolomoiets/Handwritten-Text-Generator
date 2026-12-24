/* ───────────── рисунки: графики, схемы, простые чертежи ─────────────
   cx = { W, r, st, u (мм в единице), width (доступная ширина, единицы), flat (0 — от руки, .85 — по линейке) }
   Возвращают коробку: начало координат слева внизу, y вверх. У штриха может быть свой цвет ink. */
const poly = (P, r, o = {}) => { let a = 0, b = 0; return { K: P.map(p => { a = a * .7 + r.n(o.j ?? 2.2); b = b * .7 + r.n(o.j ?? 2.2); return [p[0] + a, p[1] + b, p[2] || 0]; }), x: 0, y: 0, s: 1, line: o.line || 3, ink: o.ink }; };
const seg = (a, b, c, d, cx, ink) => ({ K: drawLine(a, b, c, d, cx.r, cx.flat), x: 0, y: 0, s: 1, line: 3, ink });
const head = (x, y, an, cx, ink, L = 62) => ({ K: [[x - Math.cos(an - .42) * L, y - Math.sin(an - .42) * L, 0], [x + cx.r.n(2), y + cx.r.n(2), 1], [x - Math.cos(an + .42) * L * .95, y - Math.sin(an + .42) * L * .95, 0]], x: 0, y: 0, s: 1, line: 2, ink });
const dashed = (a, b, c, d, cx, ink) => { const L = Math.hypot(c - a, d - b), n = Math.max(2, Math.round(L / 90)), o = []; for (let i = 0; i < n; i++) { const t = i / n, q = (i + .58) / n; o.push({ K: [[a + (c - a) * t, b + (d - b) * t + cx.r.n(2), 0], [a + (c - a) * q, b + (d - b) * q + cx.r.n(2), 0]], x: 0, y: 0, s: 1, line: 2, ink }); } return o; };
const inkTail = s => { const m = /\|\s*(\S+)\s*$/.exec(s), ink = m && inkByWord(m[1]); return ink ? [s.slice(0, m.index).trim(), ink] : [s.trim(), undefined]; };

// калькулятор выражений для графиков: без eval, только арифметика и известные функции
function compileExpr(src) {
  const T = src.toLowerCase().replace(/\\/g, '').replace(/π|\bpi\b/g, 'π').replace(/·|×/g, '*').replace(/−|–/g, '-').replace(/,/g, '.').match(/\d+(?:\.\d+)?|[a-zа-яπ]+|[-+*/^()|]/g) || []; let i = 0, bars = 0;
  const F = { sin: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan, ctg: x => 1 / Math.tan(x), sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, lg: Math.log10, exp: Math.exp, arcsin: Math.asin, arccos: Math.acos, arctg: Math.atan, arctan: Math.atan, atan: Math.atan, sh: Math.sinh, ch: Math.cosh, th: Math.tanh, sign: Math.sign };
  const add = () => { let a = mul(); while (T[i] === '+' || T[i] === '-') { const o = T[i++], b = mul(), p = a; a = o === '+' ? x => p(x) + b(x) : x => p(x) - b(x); } return a; };
  const starts = t => t !== undefined && (/^[\da-zа-яπ(]/.test(t) || (t === '|' && !bars));
  const mul = () => { let a = una(); for (;;) { if (T[i] === '*' || T[i] === '/') { const o = T[i++], b = una(), p = a; a = o === '*' ? x => p(x) * b(x) : x => p(x) / b(x); } else if (starts(T[i])) { const b = pow(), p = a; a = x => p(x) * b(x); } else return a; } };
  const una = () => { if (T[i] === '-') { i++; const a = una(); return x => -a(x); } if (T[i] === '+') i++; return pow(); };
  const pow = () => { const a = prim(); if (T[i] === '^') { i++; const b = una(); return x => { const v = Math.pow(a(x), b(x)); return Number.isNaN(v) && a(x) < 0 && Math.abs(b(x) * 3 - Math.round(b(x) * 3)) < 1e-9 && Math.round(b(x) * 3) % 2 ? -Math.pow(-a(x), b(x)) : v; }; } return a; };
  const prim = () => { const t = T[i++]; if (t === undefined) throw Error('выражение оборвано'); if (/^\d/.test(t)) { const v = +t; return () => v; } if (t === '(') { const a = add(); if (T[i++] !== ')') throw Error('нет скобки'); return a; } if (t === '|') { bars++; const a = add(); bars--; if (T[i++] !== '|') throw Error('нет |'); return x => Math.abs(a(x)); }
    if (t === 'x' || t === 'х' || t === 't') return x => x; if (t === 'π') return () => Math.PI; if (t === 'e' || t === 'е') return () => Math.E; if (F[t]) { const f = F[t]; let e = null; if (T[i] === '^') { i++; const p = prim(); e = p; } const a = T[i] === '(' ? prim() : una(); return e ? x => Math.pow(f(a(x)), e(x)) : x => f(a(x)); }
    const k = Object.keys(F).find(q => t.startsWith(q)); if (k) { T.splice(i, 0, t.slice(k.length)); T.splice(i, 0, ...[]); i--; T[i] = k; return prim(); } throw Error('не понимаю «' + t + '»'); };
  const f = add(); if (i < T.length) throw Error('лишнее: ' + T[i]); return f;
}
const niceStep = q => { const p = Math.pow(10, Math.floor(Math.log10(q))), m = q / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };

function figGraph(src, cx) {
  const { W, r, st, u } = cx, mm = v => v / u, fs = [], pts = [], it = []; let X = null, Y = null, cap = '', ax = ['x', 'y'];
  for (const L0 of src.flatMap(l => l.split(';'))) {
    let [L, ink] = inkTail(L0), m; if (!L) continue;
    if ((m = /^([xyху])\s*:\s*(-?[\d.,]+)\s*\.\.+\s*(-?[\d.,]+)$/i.exec(L))) { const v = [+m[2].replace(',', '.'), +m[3].replace(',', '.')].sort((a, b) => a - b); /[xх]/i.test(m[1]) ? X = v : Y = v; continue; }
    if ((m = /^(?:точка|point)\s+(-?[\d.]+)\s*[,;]\s*(-?[\d.]+)\s*(.*)$/i.exec(L))) { pts.push([+m[1], +m[2], m[3], ink]); continue; }
    if ((m = /^(?:подпись|підпис|title)\s*:\s*(.+)$/i.exec(L))) { cap = m[1]; continue; }
    if ((m = /^(?:оси|осі|axes)\s*:\s*(.+?)\s*,\s*(.+)$/i.exec(L))) { ax = [m[1], m[2]]; continue; }
    m = /^(?:([a-zа-я]\w*(?:\(\s*[xх]\s*\))?)\s*=\s*)?(.+)$/i.exec(L); fs.push({ f: compileExpr(m[2]), tex: L, ink });
  }
  if (!X || X[1] - X[0] < 1e-9) X = [-5, 5]; if (Y && Y[1] - Y[0] < 1e-9) Y = null; const N = 130, S = fs.map(q => Array.from({ length: N + 1 }, (_, i) => { const x = X[0] + (X[1] - X[0]) * i / N; return [x, q.f(x)]; }));
  if (!Y) { const v = [...S.flat().map(p => p[1]).filter(Number.isFinite), ...pts.map(p => p[1])].sort((a, b) => a - b), a = v[Math.floor(v.length * .03)] ?? -1, b = v[Math.floor(v.length * .97)] ?? 1, d = (b - a || 2) * .14; Y = [Math.min(a - d, 0), Math.max(b + d, 0)]; }
  const w = Math.min(cx.width * .92, mm(cx.wide ? 96 : 78)), h = w * .72, pad = mm(5), sx = x => pad + (x - X[0]) / (X[1] - X[0]) * (w - 2 * pad), sy = y => pad + (y - Y[0]) / (Y[1] - Y[0]) * (h - 2 * pad), ox = sx(Math.max(X[0], Math.min(X[1], 0))), oy = sy(Math.max(Y[0], Math.min(Y[1], 0)));
  it.push(seg(0, oy, w, oy + r.n(4), cx), head(w, oy, 0, cx), seg(ox, 0, ox + r.n(4), h, cx), head(ox, h, Math.PI / 2, cx));
  const txt = (s, x, y, k, al = 0, ink) => { const B = wordBox(s, W, r, st, { s: k }); it.push(...shift(B, x - B.w * al, y).map(q => ({ ...q, ink }))); return B; };
  txt(ax[0], w - mm(2), oy - mm(4.6), .8, 1); txt(ax[1], ox - mm(2.4), h - mm(3), .8, 1); if (X[0] < 0 && X[1] > 0 && Y[0] < 0) txt('0', ox - 18, oy - mm(3.4), .6, 1);
  const tick = (a, b, f) => { const q = niceStep((b - a) / 6); for (let v = Math.ceil(a / q + .01) * q; v < b - q * .35; v += q) if (Math.abs(v) > q * .01) f(v, String(+v.toFixed(6)).replace('-', '–').replace('.', ',')); };
  tick(X[0], X[1], (v, s) => { const x = sx(v); it.push(poly([[x, oy - 16], [x + 1, oy + 16]], r)); txt(s, x, oy - mm(3.6), .56, .5); }); tick(Y[0], Y[1], (v, s) => { const y = sy(v); it.push(poly([[ox - 16, y], [ox + 16, y + 1]], r)); txt(s, ox - 66, y - 26, .56, 1); });
  fs.forEach((q, k) => { let run = []; const cut = () => { if (run.length > 3) it.push(poly(run, r, { j: .8, ink: q.ink })); run = []; }; let last = null, end = null;
    for (const [x, y] of S[k]) { if (!Number.isFinite(y) || y < Y[0] || y > Y[1] || (last !== null && Math.abs(y - last) > (Y[1] - Y[0]) * .6)) { cut(); last = Number.isFinite(y) ? y : null; continue; } run.push([sx(x), sy(y)]); end = [sx(x), sy(y)]; last = y; } cut();
    if (end) { const B = mathBox(q.tex, W, r, st, false), s = .74, x = Math.min(end[0] - B.w * s * .4, w - B.w * s), y = Math.min(h + 10, end[1] + 44 + k * 10); it.push(...shift(B, x, y, s).map(i => ({ ...i, ink: q.ink }))); } });
  for (const [x, y, s, ink] of pts) { const a = sx(x), b = sy(y); if (Math.abs(b - oy) > 30 && Math.abs(a - ox) > 30) it.push(...dashed(a, b, a, oy, cx, ink), ...dashed(a, b, ox, b, cx, ink)); it.push({ K: [[a - 6, b, 0], [a, b + 7, 0], [a + 6, b, 0], [a, b - 7, 0], [a - 5, b + 1, 0]], x: 0, y: 0, s: 1, line: 1, ink, w: 1.5 }); if (s) txt(s, a + 26, b + 22, .85, 0, ink); }
  return caption(it, w, h, cap, cx);
}
function caption(it, w, h, cap, cx) { if (cap) { const B = lineBox(cap, cx, .82), y = -Math.max(120, 330 * .0 + 5.2 / cx.u); it.push(...shift(B, (w - B.w) / 2, y)); } const b = boxOf(it, w); b.up = Math.max(b.up, h); return b; }
function lineBox(s, cx, k = 1) { let x = 0; const o = []; for (const w of s.split(/\s+/).filter(Boolean)) { const B = wordBox(w, cx.W, cx.r, cx.st, { s: k }); if (o.length) x += 95 * k * (1 + cx.r.n(.12)); o.push(...shift(B, x, cx.r.n(5) * k)); x += B.w; } return boxOf(o, x); }

function figScheme(src, cx) {
  const { r, u } = cx, mm = v => v / u, nodes = new Map(), edges = []; let dir = '', cap = '';
  const node = s => { s = s.trim(); let shape = 'box', m; if ((m = /^\((.+)\)$/.exec(s))) { shape = 'oval'; s = m[1]; } else if ((m = /^<(.+)>$/.exec(s))) { shape = 'rhomb'; s = m[1]; } else if ((m = /^\[(.+)\]$/.exec(s))) s = m[1]; let ink; [s, ink] = inkTail(s); s = s.trim(); if (!nodes.has(s)) nodes.set(s, { s, shape, ink, id: nodes.size }); else if (shape !== 'box') nodes.get(s).shape = shape; return nodes.get(s); };
  for (const L0 of src) { const L = L0.trim(); let m; if (!L) continue; if (/^(вниз|вправо|down|right)$/i.test(L)) { dir = /^(вниз|down)$/i.test(L) ? 'v' : 'h'; continue; } if ((m = /^(?:подпись|підпис)\s*:\s*(.+)$/i.exec(L))) { cap = m[1]; continue; }
    const P = L.split(/\s*(->|→|=>|<->|--)\s*/); if (P.length === 1) { node(P[0]); continue; }
    for (let i = 0; i + 2 < P.length; i += 2) { let b = P[i + 2], lab = ''; const q = /^(.*?[^:\s])\s*:\s+(.+)$/.exec(b); if (q) { b = q[1]; lab = q[2]; P[i + 2] = b; } edges.push({ a: node(P[i]), b: node(b), lab, k: P[i + 1] }); } }
  const V = [...nodes.values()]; if (!V.length) return null;
  // слой узла — длина самого длинного пути до него; циклы обрываем
  for (const n of V) n.l = 0; for (let k = 0; k < V.length; k++) { let ch = false; for (const e of edges) if (e.b.l < e.a.l + 1 && e.a.l + 1 < V.length && !(e.back = e.back || reaches(e.b, e.a, edges, V.length))) { e.b.l = e.a.l + 1; ch = true; } if (!ch) break; }
  const maxW = mm(38), row = 5.4 / u;
  for (const n of V) { const ws = n.s.split(/\s+/).map(w => wordBox(w, cx.W, r, cx.st, { s: .88 })), lines = [[]]; let x = 0; for (const b of ws) { if (x && x + 60 + b.w > maxW) { lines.push([]); x = 0; } lines[lines.length - 1].push([b, x ? x + 60 : 0]); x = (x ? x + 60 : 0) + b.w; } n.L = lines; n.tw = Math.max(...lines.map(l => { const [b, q] = l[l.length - 1]; return q + b.w; })); const k = n.shape === 'rhomb' ? 1.75 : n.shape === 'oval' ? 1.28 : 1; n.w = n.tw * (k > 1.5 ? 1.5 : k) + mm(5); n.h = (lines.length * row + mm(2.6)) * (n.shape === 'rhomb' ? 1.7 : k); }
  const LY = []; for (const n of V) (LY[n.l] = LY[n.l] || []).push(n); const rows = LY.filter(Boolean), labW = Math.max(0, ...edges.map(e => e.lab ? lineBox(e.lab, cx, .7).w : 0));
  const hGap = Math.max(mm(13), labW + mm(5)), needH = rows.reduce((s, R) => s + Math.max(...R.map(n => n.w)), 0) + hGap * (rows.length - 1); if (!dir) dir = needH <= cx.width ? 'h' : 'v';
  const it = [], gapS = mm(6); let w, h;
  if (dir === 'h') { h = Math.max(...rows.map(R => R.reduce((s, n) => s + n.h, 0) + gapS * (R.length - 1))); let x = 0; for (const R of rows) { const W1 = Math.max(...R.map(n => n.w)), H1 = R.reduce((s, n) => s + n.h, 0) + gapS * (R.length - 1); let y = h - (h - H1) / 2; for (const n of R) { n.x = x + W1 / 2; n.y = y - n.h / 2; y -= n.h + gapS; } x += W1 + hGap; } w = x - hGap; }
  else { const vGap = mm(labW ? 11 : 9), RW = R => R.reduce((s, n) => s + n.w, 0) + gapS * (R.length - 1); w = Math.max(...rows.map(RW)); h = rows.reduce((s, R) => s + Math.max(...R.map(n => n.h)), 0) + vGap * (rows.length - 1); let y = h; for (const R of rows) { const H1 = Math.max(...R.map(n => n.h)); let x = (w - RW(R)) / 2; for (const n of R) { n.x = x + n.w / 2; n.y = y - H1 / 2; x += n.w + gapS; } y -= H1 + vGap; } }
  for (const n of V) { const a = n.w / 2, b = n.h / 2, X = n.x, Y = n.y, j = () => r.n(5);
    if (n.shape === 'oval') { const P = [], a0 = r.u(1.8, 2.6); for (let i = 0; i <= 26; i++) { const t = a0 + i / 24 * 6.283; P.push([X + Math.cos(t) * a * (1 + i * .0012), Y + Math.sin(t) * b * (1 + i * .0012)]); } it.push(poly(P, r, { j: 2.4, ink: n.ink })); }
    else if (n.shape === 'rhomb') it.push(poly([[X - a, Y], [X, Y + b, 1], [X + a, Y, 1], [X, Y - b, 1], [X - a - 4, Y + 5]], r, { ink: n.ink }));
    else for (const [p, q, s, t] of [[X - a, Y + b, X + a, Y + b], [X + a, Y + b, X + a, Y - b], [X + a, Y - b, X - a, Y - b], [X - a, Y - b, X - a, Y + b]]) it.push(seg(p + j(), q + j(), s + j(), t + j(), cx, n.ink));
    n.L.forEach((l, i) => { const [bq, q] = l[l.length - 1], lw = q + bq.w, x = X - lw / 2, y = Y + ((n.L.length - 1) / 2 - i) * row - 40; for (const [b1, xx] of l) it.push(...shift(b1, x + xx, y + r.n(5)).map(e => ({ ...e, ink: n.ink }))); }); }
  const border = (n, dx, dy) => { const a = n.w / 2 + 14, b = n.h / 2 + 14, q = n.shape === 'rhomb' ? 1 / (Math.abs(dx) / a + Math.abs(dy) / b) : n.shape === 'oval' ? 1 / Math.hypot(dx / a, dy / b) : Math.min(a / (Math.abs(dx) || 1e-6), b / (Math.abs(dy) || 1e-6)); return [n.x + dx * q, n.y + dy * q]; };
  for (const e of edges) { const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, L = Math.hypot(dx, dy) || 1, far = Math.abs(e.b.l - e.a.l) > 1 || e.back || e.a.l === e.b.l && V.length > 2 && dir === 'h' && Math.abs(dy) > e.a.h + e.b.h + gapS * 1.5; let P;
    if (far) { const side = dir === 'h' ? [0, 1] : [1, 0], off = (dir === 'h' ? Math.max(e.a.h, e.b.h) : Math.max(e.a.w, e.b.w)) * .5 + mm(7), c = [(e.a.x + e.b.x) / 2 + side[0] * (off + (dir === 'v' ? w * .12 : 0)), (e.a.y + e.b.y) / 2 + side[1] * off * 1.5], p = border(e.a, c[0] - e.a.x, c[1] - e.a.y), q = border(e.b, c[0] - e.b.x, c[1] - e.b.y); P = []; for (let i = 0; i <= 8; i++) { const t = i / 8, k = 1 - t; P.push([k * k * p[0] + 2 * k * t * c[0] + t * t * q[0], k * k * p[1] + 2 * k * t * c[1] + t * t * q[1]]); } it.push(poly(P, r)); }
    else { const p = border(e.a, dx, dy), q = border(e.b, -dx, -dy); P = [p, q]; it.push(seg(...p, ...q, cx)); }
    const n = P.length, q = P[n - 1], p = P[n - 2]; if (e.k !== '--') it.push(head(q[0], q[1], Math.atan2(q[1] - p[1], q[0] - p[0]), cx)); if (e.k === '<->') it.push(head(P[0][0], P[0][1], Math.atan2(P[0][1] - P[1][1], P[0][0] - P[1][0]), cx));
    if (e.lab) { const B = lineBox(e.lab, cx, .7), m = far ? P[4] : [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2], vert = Math.abs(dy) > Math.abs(dx); it.push(...shift(B, vert ? m[0] + 26 : m[0] - B.w / 2, vert ? m[1] - 30 : m[1] + 26)); } }
  // если схема шире строки — ужимаем целиком
  let B = caption(it, w, h, cap, cx); if (B.w > cx.width) { const k = cx.width / B.w; B = { w: B.w * k, up: B.up * k, dn: B.dn * k, items: shift(B, 0, 0, k) }; } return B;
}
function reaches(a, b, E, lim) { const seen = new Set([a]); let q = [a]; while (q.length && lim-- > 0) { const n = []; for (const v of q) for (const e of E) if (e.a === v && !e.back && !seen.has(e.b)) { seen.add(e.b); n.push(e.b); } q = n; } return seen.has(b); }

const DRAW = [['линия', /^(лин|лін|line)/, 4], ['пунктир', /^(пункт|dash)/, 4], ['стрелка', /^(стрел|стріл|arrow)/, 4], ['круг', /^(круг|коло|circle)/, 3], ['эллипс', /^(эллипс|еліпс|ellipse)/, 4], ['дуга', /^(дуга|arc)/, 3], ['прямоугольник', /^(прям|rect)/, 4], ['штриховка', /^(штрих|hatch)/, 4], ['точка', /^(точка|point)/, 2], ['текст', /^(текст|text)/, 2]];
function figDraw(src, cx) {
  const { r, u } = cx, mm = v => v / u, it = [], T = []; let cap = '', def = 'pencil', x1 = 0, y1 = 0; const see = (x, y) => { x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const L0 of src.flatMap(l => /текст|text|подпись|підпис/i.test(l) ? [l] : l.split(';'))) {
    const [L, ic] = inkTail(L0); if (!L) continue; let m; if ((m = /^(?:подпись|підпис)\s*:\s*(.+)$/i.exec(L))) { cap = m[1]; continue; } if ((m = /^(?:цвет|колір)\s*:?\s*(\S+)$/i.exec(L))) { def = inkByWord(m[1]) || def; continue; }
    const c = /^\S+/.exec(L)[0].toLowerCase(), rest = L.slice(c.length), n = (rest.match(/-?\d+(?:\.\d+)?/g) || []).map(Number), D = DRAW.find(d => d[1].test(c)); if (!D) throw Error(`не знаю слово «${c}»`); if (n.length < D[2]) throw Error(`«${D[0]}» ждёт чисел: ${D[2]}, а их ${n.length}`); T.push([c, rest, n, ic || def]); if (/^(текст|text)/.test(c)) see(n[0] + 8, n[1]); else if (/^(круг|коло|circle)/.test(c)) see(n[0] + n[2], n[1] + n[2]); else if (/^(эллипс|еліпс|ellipse)/.test(c)) see(n[0] + n[2], n[1] + n[3]); else if (/^(прям|rect|штрих|hatch)/.test(c)) see(n[0] + n[2], n[1] + n[3]); else if (/^(дуга|arc)/.test(c)) for (let a = n[3] || 0; a <= (n[4] ?? 90); a += 10) see(n[0] + n[2] * Math.cos(a * Math.PI / 180), n[1] - n[2] * Math.sin(a * Math.PI / 180)); else for (let i = 0; i + 1 < n.length; i += 2) see(n[i], n[i + 1]);
  }
  const X = x => mm(x), Y = y => mm(y1 - y), ell = (x, y, a, b, t0, t1, ink) => { const P = [], k = Math.max(8, Math.round((t1 - t0) * 5)); for (let i = 0; i <= k; i++) { const t = t0 + (t1 - t0) * i / k; P.push([X(x) + Math.cos(t) * mm(a), Y(y) + Math.sin(t) * mm(b)]); } it.push(poly(P, r, { j: 1.6, ink })); };
  for (const [c, rest, n, ink] of T) {
    if (/^(лин|лін|line)/.test(c)) for (let i = 0; i + 3 < n.length; i += 2) it.push(seg(X(n[i]), Y(n[i + 1]), X(n[i + 2]), Y(n[i + 3]), cx, ink));
    else if (/^(пункт|dash)/.test(c)) for (let i = 0; i + 3 < n.length; i += 2) it.push(...dashed(X(n[i]), Y(n[i + 1]), X(n[i + 2]), Y(n[i + 3]), cx, ink));
    else if (/^(стрел|стріл|arrow)/.test(c)) { it.push(seg(X(n[0]), Y(n[1]), X(n[2]), Y(n[3]), cx, ink), head(X(n[2]), Y(n[3]), Math.atan2(Y(n[3]) - Y(n[1]), X(n[2]) - X(n[0])), cx, ink)); }
    else if (/^(круг|коло|circle)/.test(c)) { const a = r.u(1, 3); ell(n[0], n[1], n[2], n[2], a, a + 6.45, ink); } else if (/^(эллипс|еліпс|ellipse)/.test(c)) { const a = r.u(1, 3); ell(n[0], n[1], n[2], n[3], a, a + 6.4, ink); }
    else if (/^(дуга|arc)/.test(c)) ell(n[0], n[1], n[2], n[2], (n[3] || 0) * Math.PI / 180, (n[4] ?? 90) * Math.PI / 180, ink);
    else if (/^(прям|rect)/.test(c)) for (const [a, b, d, e] of [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]) it.push(seg(X(n[0] + a * n[2]), Y(n[1] + b * n[3]), X(n[0] + d * n[2]), Y(n[1] + e * n[3]), cx, ink));
    else if (/^(штрих|hatch)/.test(c)) { for (let q = 2.2; q < n[2] + n[3]; q += 2.4 + r.n(.3)) { const a = Math.max(0, q - n[3]), b = Math.min(q, n[2]); it.push(seg(X(n[0] + a), Y(n[1] + q - a), X(n[0] + b), Y(n[1] + q - b), cx, ink)); } }
    else if (/^(точка|point)/.test(c)) it.push({ K: [[X(n[0]) - 5, Y(n[1]), 0], [X(n[0]), Y(n[1]) + 6, 0], [X(n[0]) + 5, Y(n[1]), 0], [X(n[0]), Y(n[1]) - 5, 0]], x: 0, y: 0, s: 1, line: 1, w: 1.5, ink });
    else if (/^(текст|text)/.test(c)) { const s = rest.replace(/^\s*-?[\d.]+\s*,\s*-?[\d.]+\s*/, '').replace(/^["«]|["»]$/g, ''), B = /^\$.*\$$/.test(s) ? mathBox(s.slice(1, -1), cx.W, r, cx.st, false) : lineBox(s, cx, .85), k = /^\$/.test(s) ? .85 : 1; it.push(...shift(B, X(n[0]), Y(n[1]), k).map(e => ({ ...e, ink: ink === 'pencil' ? undefined : ink }))); x1 = Math.max(x1, n[0] + B.w * k * u); }
  }
  return it.length ? caption(it, mm(x1), mm(y1), cap, cx) : null;
}
function figBox(f, cx) {
  try { const B = f.kind === 'graph' ? figGraph(f.src, cx) : f.kind === 'scheme' ? figScheme(f.src, cx) : f.kind === 'draw' ? figDraw(f.src, cx) : null; return B; }
  catch (e) { return { err: e.message }; }
}
