// предмет для процессора: оси, расстояние до поверхности и мягкая тень
function objBasis(q) {
  const v = [q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]], L = Math.hypot(...v), x = v.map(a => a / L), e1 = norm3([x[1], -x[0], 0]), e2 = [e1[1] * x[2] - e1[2] * x[1], e1[2] * x[0] - e1[0] * x[2], e1[0] * x[1] - e1[1] * x[0]], c = Math.cos(q.up), n = Math.sin(q.up), up = e2.map((a, i) => a * c + e1[i] * n), sd = e1.map((a, i) => a * c - e2[i] * n), A = q.a, k = q.kind;
  const box3 = (a, b, c) => Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c));
  const nailD = (s, t) => Math.abs((s - 10.7) / 7.7) ** 2.6 + Math.abs(t / 6.2) ** 2.6;
  const s0 = k === 2 ? 8 : 0, O = { ...q, L, x, s0, s: 0, t: 0, h: 0, nailD, sd(X, Y, Z) {
    if (k === 2) { const w0 = X - A[0], w1 = Y - A[1], w2 = Z - A[2], s = w0 * x[0] + w1 * x[1] + w2 * x[2], r0 = w0 - x[0] * s, r1 = w1 - x[1] * s, r2 = w2 - x[2] * s, t = r0 * e1[0] + r1 * e1[1] + r2 * e1[2], h = r0 * e2[0] + r1 * e2[1] + r2 * e2[2]; O.s = s; O.t = t; O.h = h; let d; if (s < 9) d = (Math.hypot((s - 9) / 9, t / fingW(9), h / fingV(9)) - 1) * 5.6; else { const c = Math.min(s, L), a = fingW(c), b = fingV(c); d = (Math.hypot(t / a, h / b) - 1) * Math.min(a, b) * .9; } if (h > 0 && s < 26) { const n = nailD(s, t), q = (n - 1.2) / .16; d -= .30 * Math.exp(-q * q) * sstep(5, 10, s); d = Math.min(d, Math.max(Math.abs(h - 6.72 - .045 * (s - 12) + .0075 * (s - 12) * (s - 12) + t * t * .049) - .28, (n - 1) * 2)); } return d; }
    const w0 = X - A[0], w1 = Y - A[1], w2 = Z - A[2], s = w0 * x[0] + w1 * x[1] + w2 * x[2], r0 = w0 - x[0] * s, r1 = w1 - x[1] * s, r2 = w2 - x[2] * s, r = Math.hypot(r0, r1, r2), sc = s < 0 ? 0 : s > L ? L : s; let R = objR(k, sc); O.s = s;
    if (k === 1 && s > 19 && s < 156) { const a = Math.atan2(r0 * e2[0] + r1 * e2[1] + r2 * e2[2], r0 * e1[0] + r1 * e1[1] + r2 * e1[2]) + 6.2832; R *= .905 / Math.cos(a % 1.0472 - .5236); }
    let d = s === sc ? r - R : Math.hypot(Math.max(r - R, 0), s - sc); if (!k) { const b0 = r0 * up[0] + r1 * up[1] + r2 * up[2], b1 = Math.abs(r0 * sd[0] + r1 * sd[1] + r2 * sd[2]) - 1.2; d = Math.min(d, Math.min(box3(Math.abs(s - L + 28) - 22, Math.abs(b0 - 5.1) - .4, b1), box3(Math.abs(s - L + 7.5) - 1.5, Math.abs(b0 - 3.4) - 1.9, b1)) - .18); } return d; },
    shadow(X, Y, Z, l0, l1, l2, rho) { const w0 = X - A[0], w1 = Y - A[1], w2 = Z - A[2], c = L * L, b = l0 * v[0] + l1 * v[1] + l2 * v[2], d = l0 * w0 + l1 * w1 + l2 * w2, e = v[0] * w0 + v[1] * w1 + v[2] * w2, tc = Math.max(s0 / L, clamp01((e - b * d) / Math.max(c - b * b, 1e-3))), s = Math.max(0, (A[0] + v[0] * tc - X) * l0 + (A[1] + v[1] * tc - Y) * l1 + (A[2] + v[2] * tc - Z) * l2), p0 = w0 + l0 * s, p1 = w1 + l1 * s, p2 = w2 + l2 * s, t2 = Math.max(s0 / L, clamp01((p0 * v[0] + p1 * v[1] + p2 * v[2]) / c)), q9 = Math.hypot(p0 - v[0] * t2, p1 - v[1] * t2, p2 - v[2] * t2), W = s * rho * 1.15 + .22; return sstep(-W, W, q9 - objR(k, tc * L)); } };
  return O;
}
function objColor(O, s, x, y, N) {
  const c = O.c0, d = O.c1; if (O.kind === 3) return [...c, .8, 60];
  if (O.kind === 2) { // кожа: пятна, складки на суставе, ноготь
    const { t, h, up: q } = O, n = O.nailD(s, t), f = 1 + .05 * tile(N.mid, s * .35 + q, t * .35 + 60) + .030 * tile(N.grain, s * 2.4 + q, t * 3.1 + 90) + .035 * tile(N.wide, s * .2 + q, t * .2 + 40); let C = c.map(v => v * f), w = 0; for (let i = 0; i < 4; i++) { const e = s - (27.2 + i * 2.35 + .45 * tile(N.mid, t * .5 + i * 37 + 80, 3) + .012 * t * t * (i - 1.5)); w += Math.exp(-e * e / .05) * (.45 + .25 * i * (3 - i)) * sstep(-1.2, .9, tile(N.wide, t * 1.3 + i * 91, s * .2 + 30)) + .25 * Math.exp(-e * e / .9); }
    const k = 1 - .26 * w * sstep(9.5, 5, Math.abs(t)) * (h > 0 ? 1 : 0), p = sstep(17, 6, s) * .55, j = .5 * Math.exp(-(((s - 31) / 7) ** 2)); C = [C[0] * k * (1 + .06 * p) * (1 + .02 * j), C[1] * k * (1 - .13 * p) * (1 - .10 * j), C[2] * k * (1 - .15 * p) * (1 - .12 * j)]; if (!(h > 0 && n < 1.3 && s < 24)) return [...C, .05, 14];
    const e = sstep(4.9, 4.2, s - .020 * t * t), m = sstep(15.1, 16.3, s + .036 * t * t) * .5, g = sstep(1.04, .97, n), dk = 1 - .42 * Math.exp(-(n - 1.05) * (n - 1.05) / .0035) * sstep(4, 9, s), D = [0, 1, 2].map(i => { let v = d[i]; v += ([.82, .75, .66][i] - v) * e; v += (d[i] * 1.06 + .045 - v) * m; return (C[i] + (v * (1 + .014 * tile(N.grain, t * 3, s * .3)) - C[i]) * g) * dk; }); return [...D, .05 + .13 * g, 14 + 26 * g]; }
 if (O.kind === 0) { if (s < 2.5) return [.42, .42, .42, .9, 90]; if (s < 15) return [c[0] * .75, c[1] * .75, c[2] * .75, .32, 90]; if (s < 42 && c[0] < .5) return [.022, .022, .022, .06, 18]; return s > 137 ? [...d, .32, 90] : [...c, .32, 90]; }
  if (s < 3) return [.03, .03, .03, .2, 20]; if (s < 21) { const k = 1 + .07 * tile(N.grain, s * 1.2, x * 5 + y * 5); return [.55 * k, .36 * k, .20 * k, .02, 90]; } if (s < 156) return [...c, .32, 90]; if (s < 166) { const k = .8 + .2 * Math.sin(s * 2.4); return [.46 * k, .42 * k, .30 * k, .8, 90]; } return [...d, .03, 90];
}
/* ───────────── запасной путь без видеокарты: та же картина, но считает процессор ─────────────
   Формулы повторяют шейдер GL_PHOTO; правки вносятся в оба места, сверка — tests/browser.py. */
function renderPhoto(getPage, V, st0, size, low) {
  const Q = shotSetup(st0, V.flip), { st, pg, pw, ph, ML, M, book, flip: mir, shape, T, arcs, xEnd, xEndL, torn, nX, dist, C, fw, rt, dn, tilt, yaw, stackW, cover, coverC, light, lefty, one, DS, alb, ab, k1, wear, ring, turn, blots, coil, spring, wire, punch, lap, mat } = Q, W = Q.spread ? Math.round(size * 4 / 3) : size, H = Q.spread ? size : Math.round(size * 4 / 3), F = Q.F1 * size, N = noiseTiles();
  const loopAt = y => { const k = Math.max(0, Math.min(spring[2] - 1, Math.round((y - spring[1]) / spring[0]))); return y - spring[1] - k * spring[0]; }, rough = y => torn ? .45 * tile(N.wide, 3.1, y * 1.3 + nX) + .16 * tile(N.mid, 9.4, y * 2.3 + nX) + .07 * tile(N.grain, 5, y * 4 + nX) + 1.1 * Math.max(0, tile(N.wide, 60, y * 2.1 + nX) - 1.1) + .5 : .06 * tile(N.mid, 5, y + nX), edgeL = y => coil && torn ? Math.max(rough(y) * .8, (7 + .5 * tile(N.mid, 33, y * 1.7 + nX)) * sstep(2.5, 2.05, Math.abs(loopAt(y)) + .16 * tile(N.grain, 71, y * 2.2 + nX))) : rough(y);
  // отверстия под пружину и от дырокола
  const cutAt = (ax, x, y) => { if (coil && book) { if (ax < 1.9) return true; const a = Math.max(Math.abs(ax - 5.2) - 1.5, 0), b = Math.max(Math.abs(loopAt(y)) - 1.6, 0); return a * a + b * b < .25; } if (punch) for (const h of punch) if ((x - 12) * (x - 12) + (y - h) * (y - h) < 7.5) return true; return false; };
  // замазка: сколько закрыто в точке листа
  const fixAt = (t, X, Y) => { X = X * t.s - .5; Y = Y * t.s - .5; const w = t.w; if (X < 0 || Y < 0 || X >= w - 1 || Y >= t.h - 1) return 0; const A = t.F, a = X | 0, b = Y | 0, fx = X - a, fy = Y - b, i = b * w + a; return ((A[i] * (1 - fx) + A[i + 1] * fx) * (1 - fy) + (A[i + w] * (1 - fx) + A[i + w + 1] * fx) * fy) / 255; };
  // петли пружины
  const coilSd = (X, Y, Z) => Math.hypot(Math.hypot(X, Z - T + 2) - 6.6, Math.abs(loopAt(Y)) - .95) - .5, coilSh = (X, Y, Z, l0, l1, l2, rho) => { let v = 1; for (let i = 0, t = .7; i < 12 && t < 16; i++) { const d = coilSd(X + l0 * t, Y + l1 * t, Z + l2 * t), w = t * rho * 1.15 + .2; v = Math.min(v, sstep(-w, w, d)); if (v <= 0) break; t += Math.max(.45, d * .8); } return v; };
  /* сетка рельефа, нормали, тени */
  const big = size > 1700, G = paperGrid(Q, big ? .5 : .85), { Z, gw, gh, g, gx0, gy0 } = G, OBJ = placeObjects(Q, G, low || ph, getPage(V.main)?.page.side).map(q => objBasis(q));
  const SX = new Float32Array(gw * gh), SY = new Float32Array(gw * gh);
  for (let j = 1; j < gh - 1; j++) for (let k = 1; k < gw - 1; k++) { const i = j * gw + k; SX[i] = (Z[i + 1] - Z[i - 1]) / (2 * g); SY[i] = (Z[i + gw] - Z[i - gw]) / (2 * g); }
  const sampler = (w, h, st1) => (A, x, y) => { let X = (x - gx0) / st1, Y = (y - gy0) / st1; X = X < 0 ? 0 : X > w - 1.001 ? w - 1.001 : X; Y = Y < 0 ? 0 : Y > h - 1.001 ? h - 1.001 : Y; const a = X | 0, b = Y | 0, fx = X - a, fy = Y - b, i = b * w + a; return (A[i] * (1 - fx) + A[i + 1] * fx) * (1 - fy) + (A[i + w] * (1 - fx) + A[i + w + 1] * fx) * fy; };
  const smp = sampler(gw, gh, g), gW = (gw - 1) * g, gH = (gh - 1) * g;
  // сплошная высота над столом — то, что отбрасывает тень
  const c1 = big ? .9 : 1.3, cw = Math.ceil(gW / c1) + 1, ch = Math.ceil(gH / c1) + 1, HT = new Float32Array(cw * ch), ZP = new Float32Array(cw * ch), cs = sampler(cw, ch, c1);
  for (let j = 0, i = 0; j < ch; j++) for (let k = 0; k < cw; k++, i++) { const x = gx0 + k * c1, y = gy0 + j * c1, z = smp(Z, x, y); ZP[i] = z; const ex = Math.max(book ? Math.abs(x) - (x < 0 ? xEndL : xEnd) : Math.max(x - xEnd, -x), y - ph, -y), lo = ex < stackW + cover ? T * .6 : 0, k0 = clamp01(.5 - ex / c1); HT[i] = z * k0 + lo * (1 - k0); }
  const B1 = boxBlur(HT, cw, ch, Math.round(3.9 / c1)), B2 = boxBlur(HT, cw, ch, Math.round(14 / c1)), aoP = new Float32Array(cw * ch), aoD = new Float32Array(cw * ch);
  for (let i = 0; i < aoP.length; i++) { aoP[i] = 1 - .34 * clamp01((B1[i] - ZP[i]) / 3) - .20 * clamp01((B2[i] - ZP[i]) / 5); aoD[i] = 1 - .50 * clamp01(B1[i] / 2.6) - .22 * clamp01(B2[i] / 4); }
  const steps = q => { const o = []; for (let t = .8; t < 62; t = t * q + .25) o.push(t); return o; };
  for (const L of light.L) {
    const TS = steps(L.rho < .03 ? 1.025 : L.rho < .15 ? 1.13 : 1.4);
    const mk = desk => { const o = new Float32Array(cw * ch); for (let j = 0, i = 0; j < ch; j++) for (let k = 0; k < cw; k++, i++) { const x = gx0 + k * c1, y = gy0 + j * c1, z = desk ? 0 : ZP[i], dx = L.p[0] - x, dy = L.p[1] - y, dz = L.p[2] - z, dh = Math.hypot(dx, dy) + 1e-3, sl = dz / dh, sp = 2 * L.rho * (1 + sl * sl); const sf = c1 * sl * (desk ? 1.1 : .55) + .08; let oc = 0; if (sl < 5) for (const t of TS) { if (t > dh) break; const v = (cs(HT, x + dx / dh * t, y + dy / dh * t) - z - .03 - t * sl) / (sp * t + sf) + .5; if (v > oc) { oc = v; if (oc >= 1) { oc = 1; break; } } } o[i] = 1 - oc; } return o; };
    L.vp = mk(false); L.vd = mk(true);
  }
  /* тень снимающего: телефон в руках и голова стоят на своих местах, куда упадёт тень — решает свет */
  const hz = C[2];
  const bodySdf = (x, y) => { // в плоскости телефона, мм
    const rb = (px, py, hx, hy, q) => { const a = Math.abs(px) - hx + q, b = Math.abs(py) - hy + q; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)) - q; };
    const cap = (px, py, ax, ay, bx, by, q) => { const ux = bx - ax, uy = by - ay, t = clamp01(((px - ax) * ux + (py - ay) * uy) / (ux * ux + uy * uy)); return Math.hypot(px - ax - ux * t, py - ay - uy * t) - q; };
    const land = Q.spread, ex = land ? 40 : 0, ey = land ? -14 : 0, X = x * lefty; y -= ey; let d = land ? rb(X, y + ey, 78, 37, 9) : rb(X, y, 37, 78, 9); const R = X - ex, L = X + ex;
    d = Math.min(d, cap(R, y, 36, 34, 62, 92, 23), cap(R, y, 62, 92, 105, 330, 33), cap(R, y, 36, -8, 44, 22, 11));
    if (!one || land) d = Math.min(d, cap(L, y, -36, 40, -62, 98, 22), cap(L, y, -62, 98, -110, 330, 33)); return d;
  };
  const person = (L, x, y, z) => {
    const k = (hz - z) / (L.p[2] - z); if (k <= 0 || k >= .98) return 1; const X = x + (L.p[0] - x) * k - C[0], Y = y + (L.p[1] - y) * k - C[1], w = Math.max(2.5, (hz - z) / Math.max(.25, L.ref) * L.rho * 1.15);
    let v = sstep(-w, w, bodySdf(X, Y));
    const kh = (hz + 210 - z) / (L.p[2] - z); if (kh < .98 && kh > 0) { const X2 = x + (L.p[0] - x) * kh - C[0], Y2 = y + (L.p[1] - y) * kh - C[1] - 235, w2 = w * 1.7; v *= sstep(-w2, w2, Math.hypot(X2, Y2 * .85) - 98) * sstep(-w2, w2, Math.max(Math.abs(X2) - 215, 95 - Y2)); }
    return v;
  };
  // низкочастотный свет считаем на грубой сетке
  const q1 = 2.5, qw = Math.ceil(gW / q1) + 2, qh = Math.ceil(gH / q1) + 2;
  for (const L of light.L) { L.q = new Float32Array(qw * qh); if (st.light !== 'flash') for (let j = 0, i = 0; j < qh; j++) for (let k = 0; k < qw; k++, i++) { const p = person(L, gx0 + k * q1, gy0 + j * q1, T); L.q[i] = 1 - (1 - p) * Math.min(1, st.shade * 1.25); } else L.q.fill(1); }
  const qs = sampler(qw, qh, q1);

  for (const L of light.L) for (let j = 0, i = 0; j < ch; j++) for (let k = 0; k < cw; k++, i++) { const v = qs(L.q, gx0 + k * c1, gy0 + j * c1); L.vp[i] *= v; L.vd[i] *= v; }
  const nearL = 9, fixOf = q => { const F = q && fixLayer(q.page.fix, FIXS, Math.round(pw * FIXS), Math.round(ph * FIXS)); return F && { F, s: FIXS, w: Math.round(pw * FIXS), h: Math.round(ph * FIXS) }; }, fixes = [fixOf(getPage(V.main)), Q.spread || Q.note ? fixOf(getPage(V.left)) : null];

  /* чернила как текстура листа */
  const s = Math.min(300, Math.max(120, F / dist * 25.4 * 1.05)) / 25.4, lay = (q, k) => { if (!q) return null; const w = Math.round(pw * k), h = Math.round(ph * k); return { D: inkLayer(q.strokes, q.page, st, k, w, h), w, h, s: k }; };
  const TM = lay(getPage(V.main), s), TB = lay(getPage(V.back), Math.min(s, 5.2)), TL = Q.spread || Q.note ? lay(getPage(V.left), Q.spread ? s : Math.min(s, 5.2)) : null;
  const tex = (t, X, Y, c) => { X = X * t.s - .5; Y = Y * t.s - .5; const w = t.w; if (X < 0 || Y < 0 || X >= w - 1 || Y >= t.h - 1) return 0; const A = t.D, a = X | 0, b = Y | 0, fx = X - a, fy = Y - b, i = (b * w + a) * 4 + c, v = (A[i] * (1 - fx) + A[i + 4] * fx) * (1 - fy) + (A[i + w * 4] * (1 - fx) + A[i + w * 4 + 4] * fx) * fy; return v * v * (DMAX / 65025); };

  const pen = PENS[st.pen], RUL = [.42, .235, .10], pxmm = dist / F, lineW = .15, aa = Math.max(.5 * pxmm, .04), mar = pg.margin, emb = st.pen === 'ball' ? .03 : .009;
  const ruleAt = (v, p) => { let d = v / p; d = Math.abs(d - Math.round(d)) * p; return clamp01((lineW / 2 + aa - d) / (2 * aa)) * Math.min(1, lineW / (2 * aa) + .35); };
  const ruling = (u, v) => pg.rule === 'grid' ? Math.max(ruleAt(u - pg.ox, pg.rp), ruleAt(v - pg.oy, pg.rp)) : pg.rule === 'line' ? (v > pg.oy - 1 ? ruleAt(v - pg.oy, pg.rp) : 0) : pg.rule === 'dot' ? (() => { const a = (u - pg.ox) / pg.rp, b = (v - pg.oy) / pg.rp, q = Math.max(.5 * pxmm, .05), d = Math.hypot(a - Math.round(a), b - Math.round(b)) * pg.rp; return 1.5 * clamp01((.24 + q - d) / (2 * q)) * Math.min(1, .24 / q + .2); })() : 0;

  const out = new Uint8ClampedArray(W * H * 4), col = [0, 0, 0], lin = new Float32Array(W * 3 * H);
  const ex = light.L.length, gloss = st.pen === 'fountain' ? .25 : 1; let hz0 = T;
  const cx = W / 2, cy = H / 2;
  let r0 = 0, r1 = 0, r2 = 0;
  const trace = (px, py) => {
    if (mir) px = W - px;                                              // левая страница: весь мир зеркален
    let nx = (px - cx) / F, ny = (py - cy) / F; const rr = 1 + k1 * (nx * nx + ny * ny) * 4; nx *= rr; ny *= rr;
    const dx = fw[0] + nx * rt[0] + ny * dn[0], dy = fw[1] + nx * rt[1] + ny * dn[1], dz = fw[2] + nx * rt[2] + ny * dn[2];
    let t = (hz0 - C[2]) / dz, x = C[0] + t * dx, y = C[1] + t * dy, z = smp(Z, x, y); for (let i = 0; i < 2; i++) { t = (z - C[2]) / dz; x = C[0] + t * dx; y = C[1] + t * dy; z = smp(Z, x, y); }
    const lf = book && x < 0, ax = book ? Math.abs(x) : x, E9 = lf ? xEndL : xEnd, inside = y >= 0 && y <= ph && (ax < E9 - 1 || ax <= E9 + (book ? 0 : .05 * tile(N.mid, 7, y + 60))) && (book || x > nearL || x >= edgeL(y)) && !((coil && book || punch) && cutAt(ax, x, y));
    let A0, A1, A2, n0 = 0, n1 = 0, n2 = 1, spec = .035, sexp = 9, ik = 0, paper = inside, u = 0, code = 1, onP = inside, skin = false, aoX = 0;
    if (inside) {
      hz0 = z; n0 = -smp(SX, x, y); n1 = -smp(SY, x, y);
      u = book ? arcs[(lf ? 2400 : 0) + Math.min(2399, (ax * 10) | 0)] : x; const v = y, X = book ? (lf === mir ? u : pw - u) : mir ? pw - u : u, sX = book ? ((x < 0) === mir ? 1 : -1) : mir ? -1 : 1, nX2 = X + (lf ? 310 : 0), ver = lf !== mir;
      const gr = tile(N.grain, nX2 * 5.2, v * 5.2), md = tile(N.mid, nX2 * 3.1 + 70, v * 3.1), wd = tile(N.wide, nX2 * 2.2, v * 2.2);
      let a = 1 + gr * .008 + md * .006 + wd * .008, line = ruling(X, v) * (.85 + .12 * gr), I0 = 0, I1 = 0, I2 = 0, fc = 0; let red = mar ? clamp01((.12 + aa - Math.abs(X - (ver ? pw - mar : mar))) / (2 * aa)) * .8 : 0, t9 = lf ? TL : TM;
      if (t9) {
        ik = tex(t9, X, v, 3); I0 = tex(t9, X, v, 0); I1 = tex(t9, X, v, 1); I2 = tex(t9, X, v, 2); const L = light.L[0], q = .14 / Math.hypot(L.p[0] - x, L.p[1] - y, L.p[2]), lx = (L.p[0] - x) * q * sX, ly = (L.p[1] - y) * q;
        a *= 1 + Math.max(-.05, Math.min(.05, (tex(t9, X - lx, v - ly, 3) - tex(t9, X + lx, v + ly, 3)) * emb));
      }
      if (TB && !lf) a *= 1 - .055 * Math.min(1.4, tex(TB, pw - X, v, 3));
      if (ik > .002) { const t1 = .5 + .5 * Math.max(-1, Math.min(1, gr * .55 + md * .25 + .55)), k = Math.max(0, 1 - pen.tooth * (1 - t1) * (1.9 - Math.min(1.4, ik))); ik *= k; I0 *= k; I1 *= k; I2 *= k; } // зерно бумаги
      for (const f of shape.fold) { const d = u * f[0] + v * f[1] - f[2] + .10 * tile(N.mid, 11, (u + v) * 1.3); if (d < 1.2 && d > -1.2) { const e = Math.exp(-(d * d) / .035) * f[3], k = 1 - .55 * e; a *= 1 - .10 * e * (1 + .5 * gr); ik *= k; I0 *= k; I1 *= k; I2 *= k; } }
      if (torn && x < nearL && x < edgeL(y) + .7) { a *= 1.05; line *= .3; }
      const F9 = fixes[lf ? 1 : 0]; if (F9) { const L = light.L[0], q = .21 / Math.hypot(L.p[0] - x, L.p[1] - y, L.p[2]), lx = (L.p[0] - x) * q * sX, ly = (L.p[1] - y) * q, fe = fixAt(F9, X - lx, v - ly) - fixAt(F9, X + lx, v + ly); fc = fixAt(F9, X, v); if (fc || fe) { line *= 1 - fc; red *= 1 - fc; a += (fixTone(N, X, v) - a) * fc + .16 * fe; } }
      A0 = (alb[0] + (FIXC[0] - alb[0]) * fc) * a * Math.exp(-I0 * ab[0] - line * RUL[0] - red * .16); A1 = (alb[1] + (FIXC[1] - alb[1]) * fc) * a * Math.exp(-I1 * ab[1] - line * RUL[1] - red * .95); A2 = (alb[2] + (FIXC[2] - alb[2]) * fc) * a * Math.exp(-I2 * ab[2] - line * RUL[2] - red * .8);
      if (wear > 0) { // следы использования
        let ed = Math.min(E9 - ax, y, ph - y); if (!book) ed = Math.min(ed, x); const e = wear * Math.exp(-Math.max(ed, 0) / 6) * (.10 + .05 * md); A0 *= 1 - e * .8; A1 *= 1 - e * .95; A2 *= 1 - e * 1.2;
        if (!lf) { if (ring[3] > 0) { const qx = u - ring[0], qy = v - ring[1], e1 = Math.hypot(qx, qy) - ring[2]; if (e1 < 6) { const th = Math.atan2(qy, qx), gp = sstep(-.55, .25, Math.sin(th + turn) + .35 * tile(N.wide, th * 30 + 9, 5)), k = (Math.exp(-e1 * e1 / .42) * (.75 + .25 * md) + .5 * Math.exp(-(e1 + 2.2) * (e1 + 2.2) / 1.6) * sstep(.2, 1.4, tile(N.wide, th * 44, 90)) + .045 * sstep(0, -9, e1)) * gp * ring[3]; A0 *= Math.exp(-k * .30); A1 *= Math.exp(-k * .62); A2 *= Math.exp(-k * 1.25); } }
          for (const q of blots) { const b = sstep(1, .25, Math.hypot(u - q[0], v - q[1]) / q[2]) * q[3] * (.045 + .02 * md); if (b) { A0 *= 1 - b * .8; A1 *= 1 - b * .95; A2 *= 1 - b * 1.25; } } }
      }
    } else {
      let e = 1e9; if (book) { const z1 = T * .55, t1 = (z1 - C[2]) / dz, X = C[0] + t1 * dx, Y = C[1] + t1 * dy; e = Math.max(Math.abs(X) - (X < 0 ? xEndL : xEnd), Y - ph, -Y); if (e < stackW + cover) { x = X; y = Y; z = z1; } }
      if (coil && book && e < -1.5) { A0 = alb[0] * .07; A1 = alb[1] * .07; A2 = alb[2] * .07; aoX = .4; code = 6; } // темнота в отверстии
      else if (e < stackW) { const l = .5 + .5 * Math.sin(e / stackW * 6.283 * 5 + tile(N.mid, x * .3, y * .3)), q = (.52 + .30 * l) * (1 - .45 * Math.max(0, e) / stackW); A0 = alb[0] * q; A1 = alb[1] * q; A2 = alb[2] * q; paper = true; code = 2; }
      else if (e < stackW + cover) { A0 = coverC[0]; A1 = coverC[1]; A2 = coverC[2]; code = 3; }
      else { t = -C[2] / dz; x = C[0] + t * dx; y = C[1] + t * dy; z = 0; spec = deskColor(st.desk, x, y, DS, N, col); sexp = 46; A0 = col[0]; A1 = col[1]; A2 = col[2]; code = 4;
        if (mat) { const m = x * mat.n[0] + y * mat.n[1] - mat.d, tt = y * mat.n[0] - x * mat.n[1]; if (m > 0) { const q = 1 - .5 * Math.exp(-m / 1.3); A0 *= q; A1 *= q; A2 *= q; } else { spec = .03; code = 7; const w = 1 + .10 * tile(N.grain, x * 5, y * 5) + .08 * tile(N.mid, x * 1.3, y * 1.3), b = sstep(.25, 0, Math.abs(m + 1.4) - .45) * (.55 + .45 * Math.sin(tt * 6.283 / 1.25)), q = 1 - .35 * sstep(-.5, 0, m), M = mat.c.map(c => (c * w + (c * 1.9 + .02 - c * w) * b) * q); A0 = M[0]; A1 = M[1]; A2 = M[2]; } } }
    }
    const vl = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz), wx = dx * vl, wy = dy * vl, wz = dz * vl; let ao = aoX || (inside ? cs(aoP, x, y) : paper ? .75 : cs(aoD, x, y)), obj = false;
    if (lap) { // край ноутбука: верх, передняя кромка, тень под ней
      const tl = (lap.h - C[2]) / dz, X = C[0] + tl * dx, Y = C[1] + tl * dy, m = X * lap.n[0] + Y * lap.n[1] - lap.d, m0 = x * lap.n[0] + y * lap.n[1] - lap.d; if (m < 0) { x = X; y = Y; z = lap.h; const b = sstep(-1.7, 0, m) * .8, q = [lap.n[0] * b, lap.n[1] * b, 1 - b + .35 * b], l = 1 / Math.hypot(...q); n0 = q[0] * l; n1 = q[1] * l; n2 = q[2] * l; const px = X - lap.x, tr = Math.max(Math.abs(px) - 54, -(m + 9)), k = (1 + .02 * tile(N.grain, X * 3, Y * 3)) * (1 - .45 * Math.exp(-(tr * tr) / .05)) * (tr < 0 ? .96 : 1); A0 = lap.c[0] * k; A1 = lap.c[1] * k; A2 = lap.c[2] * k; spec = .30; sexp = 26; ik = 0; ao = 1; obj = true; onP = false; code = 101; } else if (!inside && m0 < 0) { const h = lap.h * m0 / (m0 - m), t2 = (h - C[2]) / dz, k = .85 * sstep(0, 2.2, h) + .05; x = C[0] + t2 * dx; y = C[1] + t2 * dy; z = h; n0 = lap.n[0]; n1 = lap.n[1]; n2 = .02; A0 = lap.c[0] * k; A1 = lap.c[1] * k; A2 = lap.c[2] * k; spec = .2; sexp = 20; ik = 0; ao = .7; obj = true; onP = false; code = 102; } else ao *= 1 - .45 * Math.exp(-Math.max(0, m0) / 7); }
    for (const O of OBJ) { // луч задел предмет раньше бумаги?
      const ox = x - O.a[0], oy = y - O.a[1], oz = z - O.a[2], sc = Math.max(O.s0, Math.min(O.L, ox * O.x[0] + oy * O.x[1] + oz * O.x[2])), q = Math.hypot(ox - O.x[0] * sc, oy - O.x[1] * sc, oz - O.x[2] * sc); if (q > 44) continue; ao *= 1 - .42 * Math.exp(-Math.max(q - objR(O.kind, sc), 0) / 2); if (q > (O.kind === 2 ? 38 : 20)) continue;
      const tm = (z - C[2]) / wz, zp = z; let tt = Math.max(0, (Math.max(O.a[2], O.b[2]) + (O.kind === 2 ? 13 : 6.5) - C[2]) / wz), hit = false; for (let i = 0; i < 40 && tt < tm; i++) { const h = O.sd(C[0] + wx * tt, C[1] + wy * tt, C[2] + wz * tt); if (h < .025) { hit = true; break; } tt += h * .82; }
      if (hit) { x = C[0] + wx * tt; y = C[1] + wy * tt; z = C[2] + wz * tt; O.sd(x, y, z); const s0 = O.s, t0 = O.t, h0 = O.h, e = [.06, .22, .16, .05][O.kind], a = O.sd(x + e, y - e, z - e), b = O.sd(x - e, y - e, z + e), c = O.sd(x - e, y + e, z - e), d = O.sd(x + e, y + e, z + e); n0 = a - b - c + d; n1 = -a - b + c + d; n2 = -a + b - c + d; const l = 1 / Math.hypot(n0, n1, n2); n0 *= l; n1 *= l; n2 *= l; O.t = t0; O.h = h0; [A0, A1, A2, spec, sexp] = objColor(O, s0, x, y, N); ik = 0; obj = true; onP = false; ao = .62 + .38 * n2; if (O.kind === 2) { skin = true; ao *= .5 + .5 * clamp01((z - zp) / 7); } code = 5 + ((s0 / 12) | 0) + (-(n0 * wx + n1 * wy + n2 * wz) < .34 ? 40 : 0); }
    }
    if (coil && book && Math.abs(x) < 24) { // петли проволоки над корешком
      const tm = (z - C[2]) / wz; let tt = Math.max(0, (T + 5.2 - C[2]) / wz), hit = false; for (let i = 0; i < 44 && tt < tm; i++) { const h = coilSd(C[0] + wx * tt, C[1] + wy * tt, C[2] + wz * tt); if (h < .02) { hit = true; break; } tt += h * .9; }
      if (hit) { x = C[0] + wx * tt; y = C[1] + wy * tt; z = C[2] + wz * tt; const e = .05, a = coilSd(x + e, y - e, z - e), b = coilSd(x - e, y - e, z + e), c = coilSd(x - e, y + e, z - e), d = coilSd(x + e, y + e, z + e); n0 = a - b - c + d; n1 = -a - b + c + d; n2 = -a + b - c + d; const l = 1 / Math.hypot(n0, n1, n2); n0 *= l; n1 *= l; n2 *= l; const k = .45 + .75 * sstep(-.4, .9, n2); A0 = wire[0] * k; A1 = wire[1] * k; A2 = wire[2] * k; spec = .75; sexp = 48; ik = 0; obj = true; onP = false; skin = false; ao = .7 + .3 * n2; code = 103 + (-(n0 * wx + n1 * wy + n2 * wz) < .34 ? 1 : 0); }
    }
    /* освещение */
    let E0 = light.amb[0] * ao, E1 = light.amb[1] * ao, E2 = light.amb[2] * ao, G0 = 0, G1 = 0, G2 = 0; const nl = 1 / Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2);
    for (let k = 0; k < ex; k++) {
      const L = light.L[k], lx = L.p[0] - x, ly = L.p[1] - y, lz = L.p[2] - z, d2 = lx * lx + ly * ly + lz * lz, il = 1 / Math.sqrt(d2);
      const c = Math.max(0, (n0 * lx + n1 * ly + n2 * lz) * il * nl);
      let V9 = obj ? Math.max(cs(L.vp, x, y), cs(L.vd, x, y)) : cs(onP ? L.vp : L.vd, x, y); if (L.gobo) V9 *= 1 - (1 - goboAt(L.gobo, x, y)) * Math.min(1, .25 + st.shade);
      if (L.beam) { const q = lz * il; V9 *= q * q * q; } if (!obj) for (const O of OBJ) V9 *= O.shadow(x, y, z, lx * il, ly * il, lz * il, L.rho);
      if (coil && book && !obj && Math.abs(x) < 26) V9 *= coilSh(x, y, z, lx * il, ly * il, lz * il, L.rho); if (lap && !(obj && code < 103 && code > 100)) { const ln = (lx * lap.n[0] + ly * lap.n[1]) * il, m = x * lap.n[0] + y * lap.n[1] - lap.d; if (ln < 0 && m > 0) { const q = m / -ln, w = q * L.rho * 1.2 + .4; V9 *= sstep(-w, w, z + lz * il * q - lap.h); } }
      const f = V9 * L.s * L.d2 / d2, e = f * c / L.ref; if (skin) { const q = (n0 * lx + n1 * ly + n2 * lz) * il * nl, g = f / L.ref, b = .10 * clamp01(.35 - n2 * .6); E0 += g * L.c[0] * (Math.max(0, (q + .34) / 1.34) + b); E1 += g * L.c[1] * (Math.max(0, (q + .17) / 1.17) + b * .9); E2 += g * L.c[2] * (Math.max(0, (q + .11) / 1.11) + b * .8); } else { E0 += e * L.c[0]; E1 += e * L.c[1]; E2 += e * L.c[2]; }
      const hx = lx * il - wx, hy = ly * il - wy, hz1 = lz * il - wz, hl = 1 / Math.sqrt(hx * hx + hy * hy + hz1 * hz1), nh = (n0 * hx + n1 * hy + n2 * hz1) * hl * nl;
      if (nh > .7) { const vh = clamp01(1 + (hx * wx + hy * wy + hz1 * wz) * hl), fr = 1 + 9 * vh * vh * vh * vh * vh; // Френель: к касательным углам блеск растёт
        const g1 = f * spec * fr * Math.pow(nh, sexp); G0 += g1 * L.c[0]; G1 += g1 * L.c[1]; G2 += g1 * L.c[2];
        if (ik > .15 && onP) { const g2 = f * .20 * gloss * fr * Math.min(1, ik) * Math.pow(nh, 70); G0 += g2 * 1.05; G1 += g2 * .82; G2 += g2 * .95; } }
    }
    const hzv = light.haze; r0 = A0 * E0 + G0 + hzv; r1 = A1 * E1 + G1 + hzv; r2 = A2 * E2 + G2 + hzv; return code;
  };
  const ID = new Uint8Array(W * H);
  for (let j = 0, o = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, o += 3, q++) { ID[q] = trace(i + .5, j + .5); lin[o] = r0; lin[o + 1] = r1; lin[o + 2] = r2; }
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
    const q = j * W + i, v = ID[q]; if (v === ID[q - 1] && v === ID[q + 1] && v === ID[q - W] && v === ID[q + W]) continue;
    let a = 0, b = 0, c = 0; for (let k = 0; k < 9; k++) { trace(i + (k % 3 + .5) / 3, j + ((k / 3 | 0) + .5) / 3); a += Math.min(1.2, r0); b += Math.min(1.2, r1); c += Math.min(1.2, r2); }
    const o = q * 3; lin[o] = a / 9; lin[o + 1] = b / 9; lin[o + 2] = c / 9;
  }

  /* обработка в телефоне: экспозиция, баланс белого, тональная кривая, виньетка */
  const hist = new Uint32Array(1024); let cnt = 0; for (let j = (H * .08) | 0; j < H * .92; j += 7) for (let i = (W * .08) | 0; i < W * .92; i += 7) { const v = lin[(j * W + i) * 3 + 1]; hist[Math.min(1023, (v * 512) | 0)]++; cnt++; }
  let acc = 0, p9 = 0; for (; p9 < 1023; p9++) { acc += hist[p9]; if (acc > cnt * .86) break; }
  const expo = Q.exK / Math.max(.05, p9 / 512), wbr = light.wb, vig = Q.vig;
  const LUT = new Uint8Array(4097); for (let i = 0; i < 4097; i++) { let v = i / 4096 * 1.5; v = v < .62 ? v : .62 + (1 - Math.exp(-(v - .62) / .36)) * .36; let q = v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055; q = q + .055 * Math.sin((q - .5) * 6.283) * .75 * (q < .5 ? 1 : .55); LUT[i] = Math.max(0, Math.min(255, Math.round(q * 255))); }
  const RD = cx * cx + cy * cy;
  for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) {
    const rad = ((k - cx) * (k - cx) + (j - cy) * (j - cy)) / RD, m = expo * (1 - vig * rad * (.55 + .45 * rad)) * 2730.67, a = i * 4, b = i * 3;
    const v0 = lin[b] * m * wbr[0], v1 = lin[b + 1] * m * wbr[1], v2 = lin[b + 2] * m * wbr[2]; out[a] = LUT[v0 > 4096 ? 4096 : v0 | 0]; out[a + 1] = LUT[v1 > 4096 ? 4096 : v1 | 0]; out[a + 2] = LUT[v2 > 4096 ? 4096 : v2 | 0]; out[a + 3] = 255;
  }
  finishPhoto(out, W, H, st, Q, light.noise, tilt, mir ? -yaw : yaw, N);
  return { w: W, h: H, img: out, mm: Q.spread ? [240, 180] : [180, 240] };
}

// объектив и матрица: лёгкая потеря резкости к краям, шум, доводка резкости
function finishPhoto(px, W, H, st, Q, nk, tilt, yaw, N) {
  const q = st.cam, hw = W >> 1, hh = H >> 1, half = new Uint8ClampedArray(hw * hh * 3);
  for (let y = 0, o = 0; y < hh; y++) for (let x = 0; x < hw; x++, o += 3) { const i = (y * 2 * W + x * 2) * 4; for (let c = 0; c < 3; c++) half[o + c] = (px[i + c] + px[i + 4 + c] + px[i + W * 4 + c] + px[i + W * 4 + 4 + c]) >> 2; }
  const R = Math.max(1, Math.round(Math.min(W, H) / 1500 * (.8 + q))), tmp = new Uint8ClampedArray(half.length), n = 2 * R + 1;
  for (let c = 0; c < 3; c++) for (let y = 0; y < hh; y++) { let v = 0; const b = y * hw; for (let k = -R; k <= R; k++) v += half[(b + Math.max(0, Math.min(hw - 1, k))) * 3 + c]; for (let x = 0; x < hw; x++) { tmp[(b + x) * 3 + c] = v / n; v += half[(b + Math.min(hw - 1, x + R + 1)) * 3 + c] - half[(b + Math.max(0, x - R)) * 3 + c]; } }
  for (let c = 0; c < 3; c++) for (let x = 0; x < hw; x++) { let v = 0; for (let k = -R; k <= R; k++) v += tmp[(Math.max(0, Math.min(hh - 1, k)) * hw + x) * 3 + c]; for (let y = 0; y < hh; y++) { half[(y * hw + x) * 3 + c] = v / n; v += tmp[(Math.min(hh - 1, y + R + 1) * hw + x) * 3 + c] - tmp[(Math.max(0, y - R) * hw + x) * 3 + c]; } }
  const fy = Q.fy, gx = Math.sin(yaw) * Math.sin(tilt) * 1.6, gy = Math.sin(tilt) * 2.1, amp = (1.1 + 2.6 * q) * nk, ox = Q.ox, oy = Q.oy, sh = .30 + .25 * q;
  for (let y = 0; y < H; y++) {
    const Y = y / H - .5, ny = ((y + oy) & 511) << 9, nc = (((y >> 1) + oy) & 511) << 9;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, X = x / W - .5, def = Math.abs((Y - fy) * gy + X * gx), rad = X * X + Y * Y;
      let m = (def * 1.1 + rad * .55) * (.45 + .9 * q) + .10 * q; m = m > .92 ? .92 : m;
      const hx = Math.min(hw - 1, x >> 1), hy = Math.min(hh - 1, y >> 1), hx2 = Math.min(hw - 1, Math.max(0, hx + ((x & 1) ? 1 : -1))), hy2 = Math.min(hh - 1, Math.max(0, hy + ((y & 1) ? 1 : -1)));
      const nx = (x + ox) & 511, lum = px[i + 1] / 255, na = amp * (1.35 - .95 * lum), n1 = (N.fine[ny + nx] * .55 + N.grain[ny + nx] * .75) * na, cx = ((x >> 1) + ox) & 511, n2 = N.grain[nc + cx] * na * .55, n3 = N.grain[nc + ((cx + 211) & 511)] * na * .75;
      for (let c = 0; c < 3; c++) {
        const b = (half[(hy * hw + hx) * 3 + c] * 9 + half[(hy * hw + hx2) * 3 + c] * 3 + half[(hy2 * hw + hx) * 3 + c] * 3 + half[(hy2 * hw + hx2) * 3 + c]) / 16, p = px[i + c];
        px[i + c] = p + (b - p) * m + (p - b) * (1 - m) * sh * .55 + n1 + (c === 0 ? n2 : c === 2 ? n3 : 0);
      }
    }
  }
}
