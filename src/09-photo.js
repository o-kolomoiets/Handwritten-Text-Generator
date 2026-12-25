/* ═════════════ снимок листа телефоном ═════════════
   Мир в миллиметрах: x вправо, y вниз по листу, z от стола к камере. У тетради корешок стоит в x = 0.
   Лист — поверхность с рельефом, освещённая источниками с реальными размерами;
   тени и блики получаются из геометрии, а не рисуются отдельно.
   Левая страница (flip) считается зеркально: корешок всё равно слева, а кадр и текст отражаются обратно. */
const DESKS = { oak: 'Дуб', walnut: 'Орех', white: 'Белый', dark: 'Тёмный', stone: 'Камень', cloth: 'Скатерть' };

/* ── рельеф бумаги ──
   Бумага не растягивается, поэтому гнётся цилиндрами: углы и края отходят дугой,
   сгиб даёт излом с двумя расходящимися плоскостями, залом от пальцев — короткий острый гребень. */
function paperShape(r, pw, ph, scene, bend, crump) {
  const cyl = [], wav = [], fold = [], rid = [], note = scene === 'note' || scene === 'spread';
  [[0, 0], [pw, 0], [pw, ph], [0, ph]].forEach(([cx, cy], i) => {
    if (note && cx === 0) return;                                  // у корешка углы прижаты
    const an = Math.atan2(ph / 2 - cy, pw / 2 - cx) + r.n(.35), k = Math.pow(r(), 1.7) * (i === 2 ? 1.5 : 1);
    cyl.push([cx, cy, Math.cos(an), Math.sin(an), r.u(38, 95), bend * k * (note ? 11 : 21)]);
  });
  if (r.p(.7)) { const e = r.pick(note ? [1, 2] : [0, 1, 2, 3]), a = bend * r.u(1.2, 8), L = r.u(35, 85), q = r.n(.12); cyl.push([[0, 0, 1, q, L, a], [pw, 0, -1, q, L, a], [0, ph, q, -1, L, a], [0, 0, q, 1, L, a]][e]); }
  { // общий плавный прогиб
    const t = (r.p(.5) ? 0 : Math.PI / 2) + r.n(.35), k = 6.283 / r.u(150, 330), f = r.u(0, 6.28), b = bend * r.u(1.4, 5.2) * (note ? .5 : 1);
    wav.push([Math.cos(t) * k, Math.sin(t) * k, f, b / 2, b / 2]);
  }
  for (let i = 0; i < 6; i++) { // лёгкая волнистость от влажности и нажима
    const t = r.u(0, 3.14), k = 6.283 / r.u(17, 58), f = r.u(0, 6.28);
    wav.push([Math.cos(t) * k, Math.sin(t) * k, f, r.u(.02, .065) * (.35 + bend * .8 + crump * .6), 0]);
  }
  // лист сложили пополам или вчетверо и развернули: [nx, ny, d0, износ, вверх?, высота, длина]
  if (!note && r.p(.18 + .75 * Math.min(1, crump * 1.6))) {
    const add = (nx, ny, d0) => { const up = r.p(.5), a = r.u(1.2, 4) * (.4 + crump), L = r.u(14, 32); fold.push([nx, ny, d0, r.u(.5, 1), up, a, L]); };
    const q = r.n(.008); add(q, 1, ph / 2 + r.n(2.5) + q * pw / 2); if (r.p(.55)) add(1, r.n(.008), pw / 2 + r.n(2.5));
  }
  const near = () => { const e = r(); return e < .6 ? (r.p(.5) ? [r.p(.5) && !note ? r.u(0, 30) : pw - r.u(0, 30), r.u(0, ph)] : [r.u(note ? 25 : 0, pw), r.p(.5) ? r.u(0, 30) : ph - r.u(0, 30)]) : [r.u(note ? 25 : 0, pw), r.u(0, ph)]; };
  const nk = Math.round(1 + crump * 15 + r() * 2 * (crump + .15)), nf = Math.round(crump * crump * 46);
  for (let i = 0; i < nk; i++) { const [x, y] = near(); rid.push([x, y, r.u(0, 3.14), r.u(11, 30), (r.p(.5) ? 1 : -1) * r.u(.16, .6) * (.45 + crump), r.u(1.6, 5), r.u(.5, 1.4), r.n(.14)]); }
  for (let i = 0; i < nf; i++) rid.push([r.u(0, pw), r.u(0, ph), r.u(0, 3.14), r.u(18, 75), (r.p(.5) ? 1 : -1) * r.u(.25, 1.25) * crump, r.u(5, 17), r.u(5, 17), r.n(.05)]);
  return { cyl, wav, fold, rid };
}
// поле высот одного листа на сетке [0, pw] × [0, ph]; каждая неровность трогает только свой участок
function shapeField(shape, pw, ph, g) {
  const nx = Math.ceil(pw / g) + 1, ny = Math.ceil(ph / g) + 1, Z = new Float32Array(nx * ny), cx = new Float64Array(nx), cy = new Float64Array(ny); for (let i = 0; i < nx; i++) cx[i] = Math.min(pw, i * g); for (let j = 0; j < ny; j++) cy[j] = Math.min(ph, j * g);
  for (const [px, py, dx, dy, L, a] of shape.cyl) if (a > .01) for (let j = 0; j < ny; j++) { const b = 1 + (py * dy + px * dx - cy[j] * dy) / L, k = dx / L, o = j * nx; for (let i = 0; i < nx; i++) { const q = b - cx[i] * k; if (q > 0) Z[o + i] += a * q * q; } }
  for (const [kx, ky, f, a, c] of shape.wav) { const S = new Float64Array(nx), C = new Float64Array(nx); for (let i = 0; i < nx; i++) { S[i] = a * Math.sin(cx[i] * kx + f); C[i] = a * Math.cos(cx[i] * kx + f); } for (let j = 0; j < ny; j++) { const s = Math.sin(cy[j] * ky), k = Math.cos(cy[j] * ky), o = j * nx; for (let i = 0; i < nx; i++) Z[o + i] += c + S[i] * k + C[i] * s; } }
  for (const [ax, ay, d0, , up, a, L] of shape.fold) for (let j = 0; j < ny; j++) { const o = j * nx, b = cy[j] * ay - d0; for (let i = 0; i < nx; i++) { const d = cx[i] * ax + b, e = a * Math.exp(-Math.sqrt(d * d + .05) / L); Z[o + i] += up ? e : a - e; } }
  for (const [x0, y0, t, len, a, w1, w2, bow] of shape.rid) {
    const c = Math.cos(t), s = Math.sin(t), R = Math.min(len * (1 + Math.abs(bow)), 400), W = 6.5 * Math.max(w1, w2) + Math.abs(bow) * len, ex = R * Math.abs(c) + W * Math.abs(s), ey = R * Math.abs(s) + W * Math.abs(c);
    const a0 = Math.max(0, Math.floor((x0 - ex) / g)), a1 = Math.min(nx - 1, Math.ceil((x0 + ex) / g)), b0 = Math.max(0, Math.floor((y0 - ey) / g)), b1 = Math.min(ny - 1, Math.ceil((y0 + ey) / g));
    for (let j = b0; j <= b1; j++) { const Y = cy[j] - y0, o = j * nx; for (let i = a0; i <= a1; i++) { const X = cx[i] - x0, u = X * c + Y * s, q = u / len, win = 1 - q * q; if (win <= 0) continue; const d = Y * c - X * s - bow * u * q; Z[o + i] += a * win * win * Math.exp(d > 0 ? -d / w1 : d / w2); } }
  }
  return { Z, nx, ny };
}
// высота бумаги во всём кадре; за краем листа продолжается последним значением
function paperGrid(Q, g) {
  const { pw, ph, book, T, crest, crestL, yv } = Q, l = Math.ceil(Q.ML / g), m = Math.ceil(Q.M / g), gw = l + Math.ceil((pw + Q.M) / g) + 2, gh = m + Math.ceil((ph + Q.M) / g) + 2, Z = new Float32Array(gw * gh), R = shapeField(Q.shape, pw, ph, g), L = book ? shapeField(Q.shapeL, pw, ph, g) : null;
  if (!book) for (let j = 0; j < gh; j++) { const o = j * gw, p = Math.max(0, Math.min(R.ny - 1, j - m)) * R.nx; for (let i = 0; i < gw; i++) Z[o + i] = T + R.Z[p + Math.max(0, Math.min(R.nx - 1, i - l))]; }
  else {
    const F = new Float64Array(gw), B = new Float64Array(gw), E = new Float64Array(gw), K = new Int32Array(gw);
    for (let i = 0; i < gw; i++) { const a = Math.min(pw, Math.abs(i - l) * g); F[i] = T * (Q.dip + (1 - Q.dip) * (1 - Math.exp(-a / 5))); B[i] = (1 - Math.exp(-a / 8)) * Math.exp(-a / 70); E[i] = sstep(4, 40, a); K[i] = Math.min(R.nx - 1, Math.abs(i - l)); }
    for (let j = 0; j < gh; j++) { const jj = Math.max(0, Math.min(R.ny - 1, j - m)), v = yv * (jj * g - ph / 2), o = j * gw, p = jj * R.nx; for (let i = 0; i < gw; i++) Z[o + i] = i < l ? F[i] + B[i] * crestL * (1 - v) + L.Z[p + K[i]] * E[i] : F[i] + B[i] * crest * (1 + v) + R.Z[p + K[i]] * E[i]; }
  }
  return { Z, gw, gh, g, gx0: -l * g, gy0: -m * g };
}

/* ── свет: у каждого источника положение, угловой размер (он задаёт мягкость тени) и цвет ── */
function lighting(kind, r, C, cx, cy) {
  const at = (az, el, d) => [cx + Math.cos(az) * Math.cos(el) * d, cy + Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d];
  const deg = Math.PI / 180, side = r.p(.62) ? Math.PI + r.n(.45) : r.p(.6) ? r.n(.45) : -Math.PI / 2 + r.n(.6);
  if (kind === 'lamp') return { L: [{ p: at(side - .35, r.u(38, 58) * deg, r.u(400, 540)), rho: .075, c: [1.20, 1, .70], s: .84 }], amb: [.155, .16, .175], wb: [1.10, 1, .84], noise: 1.5, haze: .012 };
  if (kind === 'ceil') { const a = r.p(.8) ? Math.PI / 2 + r.n(.55) : r.u(0, 6.28); return { L: [{ p: at(a, r.u(62, 80) * deg, 1700), rho: .055, c: [1.03, 1, .93], s: .52 }, { p: at(a + r.u(1.6, 3.4), r.u(46, 64) * deg, 2300), rho: .06, c: [1.0, 1, .95], s: .23 }], amb: [.27, .265, .25], wb: [1.02, 1, .95], noise: 1.1, haze: .014 }; }
  if (kind === 'sun') return { L: [{ p: at(side + r.n(.3), r.u(27, 43) * deg, 1e5), rho: .008, c: [1.08, 1, .87], s: .86, gobo: windowPatch(r, cx, cy) }], amb: [.165, .19, .225], wb: [1.02, 1, .95], noise: .7, haze: .012 };
  if (kind === 'flash') return { L: [{ p: [C[0] + r.u(-16, 16), C[1] - 22, C[2]], rho: .012, c: [1, 1, 1.02], s: .95, beam: 1 }], amb: [.085, .08, .07], wb: [.99, 1, 1.02], noise: 1.2, haze: .02 };
  return { L: [{ p: at(side, r.u(23, 38) * deg, r.u(520, 900)), rho: .24, c: [.97, 1, 1.05], s: .76 }], amb: [.25, .235, .215], wb: [.985, 1, 1.02], noise: .8, haze: .014 };
}
// солнце проходит через окно: видны край проёма и, бывает, переплёт
function windowPatch(r, cx, cy) {
  const t = r.u(-.55, .55) + (r.p(.5) ? 0 : 1.57), c = Math.cos(t), s = Math.sin(t), off = r.u(-75, 5), w = r.u(5, 11), bar = r.p(.55) ? off + r.u(70, 125) : 1e9, bw = r.u(12, 24), sk = r.n(.12), f = r.p(.5) ? 1 : -1;
  return { cx, cy, c, s, off, w, bar, bw, sk, f };
}
const goboAt = (o, x, y) => { const X = x - o.cx, Y = y - o.cy, d = (X * o.c + Y * o.s) * o.f + o.sk * (Y * o.c - X * o.s); return sstep(o.off - o.w, o.off + o.w, d) * (1 - sstep(-o.w, o.w, o.bw / 2 - Math.abs(d - o.bar))); };

/* ── стол ── */
function deskColor(kind, x, y, S, N, o) {
  const c = S.c, s = S.s, a = x * c + y * s + S.ox, b = -x * s + y * c + S.oy;
  if (kind === 'white') { const v = tile(N.wide, a * .5, b * .5) * .012 + tile(N.grain, a * 3, b * 3) * .008; o[0] = .69 + v; o[1] = .685 + v; o[2] = .665 + v; return .5; }
  if (kind === 'dark') { const v = tile(N.wide, a * .6, b * .6) * .0025 + tile(N.grain, a * 3.4, b * 3.4) * .0028, du = tile(N.grain, a * 1.7 + 90, b * 1.7); const d = du > 3 ? .035 : 0; o[0] = .034 + v + d; o[1] = .032 + v + d; o[2] = .031 + v + d; return .55; }
  if (kind === 'stone') { // полированный гранит: зёрна трёх цветов
    const g1 = tile(N.grain, a * 1.9, b * 1.9), g2 = tile(N.mid, a * 1.25 + 50, b * 1.25), g3 = tile(N.grain, a * 1.15 + 200, b * 1.15), g4 = tile(N.grain, a * 1.45 + 330, b * 1.45 + 60), v = .155 + .016 * g1 + .024 * g2 + .012 * tile(N.wide, a * .35, b * .35) + .13 * sstep(1.1, 1.75, g3) - .085 * sstep(1.0, 1.6, g4), w = .012 * sstep(.4, 1.4, g2);
    o[0] = Math.max(.02, v + w); o[1] = Math.max(.02, v * .985); o[2] = Math.max(.02, v * .965 - w * .4); return .44; }
  if (kind === 'cloth') { // лён: нитки в две стороны, утолщения и мягкие складки
    const p1 = a / .92 + .22 * tile(N.mid, a * .3, b * .07 + 9), p2 = b / .92 + .22 * tile(N.mid, a * .07 + 70, b * .3), t1 = .5 + .5 * Math.sin(6.283 * p1), t2 = .5 + .5 * Math.sin(6.283 * p2), y1 = tile(N.grain, Math.floor(p1 + .25) * 7.3, b * .16), y2 = tile(N.grain, a * .16 + 90, Math.floor(p2 + .25) * 7.3), f = tile(N.wide, a * .10, b * .10), v = .80 + .13 * t1 * t2 + .10 * Math.max(t1, t2) + .035 * (y1 + y2) + .045 * f + .02 * tile(N.grain, a * 5, b * 5);
    o[0] = .47 * v; o[1] = .435 * v; o[2] = .365 * v; return .02; }
  const br = tile(N.wide, a * .22, b * .9), fl = Math.sin(6.283 * (b / 17 + 1.5 * tile(N.wide, a * .16 + 40, b * .33) + .25 * tile(N.mid, a * .10, b * .8)));
  const st = tile(N.mid, a * .085, b * 2.6 + 17), fs = tile(N.grain, a * .11, b * 5.3), po = tile(N.grain, a * .55 + 31, b * 8.3 + 5);
  if (kind === 'oak') {
    const f2 = tile(N.mid, a * .12 + 9, b * 4.4), f3 = tile(N.grain, a * .16, b * 7.7 + 3), p2 = tile(N.grain, a * .8, b * 6.1 + 40);
    let v = .56 + .07 * br + .055 * fl + .06 * st + .07 * f2 + .075 * f3 - (p2 > 1.15 ? (p2 - 1.15) * .22 : 0) - (po > 1.5 ? (po - 1.5) * .25 : 0); v = v < 0 ? 0 : v > 1.1 ? 1.1 : v;
    o[0] = .245 + .275 * v; o[1] = .145 + .215 * v; o[2] = .073 + .145 * v; return .26;
  }
  let v = .5 + .10 * br + .15 * fl + .14 * st + .10 * fs - (po > 1.25 ? (po - 1.25) * .34 : 0); v = v < 0 ? 0 : v > 1.15 ? 1.15 : v;
  o[0] = .040 + .125 * v; o[1] = .018 + .067 * v; o[2] = .009 + .036 * v; return .38;
}
function tile(t, x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, x0 = X & 511, x1 = (X + 1) & 511, y0 = (Y & 511) << 9, y1 = ((Y + 1) & 511) << 9;
  return (t[y0 + x0] * (1 - fx) + t[y0 + x1] * fx) * (1 - fy) + (t[y1 + x0] * (1 - fx) + t[y1 + x1] * fx) * fy;
}

/* ── ручка и карандаш: тела вращения с переменным радиусом ──
   s — расстояние от кончика. Профиль одинаков здесь и в шейдере. */
const OBJ_LEN = [146, 172];
// палец: полуширина и полутолщина на расстоянии s от кончика
const fingW = s => 8.75 + 1.3 * Math.exp(-(((s - 31) / 8) ** 2)) + .45 * Math.exp(-(((s - 15) / 6) ** 2)) + .05 * Math.max(0, s - 44), fingV = s => 6.4 + 1.7 * sstep(4, 34, s) + .035 * Math.max(0, s - 44);
function objR(kind, s) {
  if (kind === 3) return .34;
  if (kind === 2) return .5 * (fingW(s) + fingV(s));
  if (kind === 0) return s < 2.5 ? .45 + .10 * s : s < 15 ? .7 + 3.2 * Math.pow((s - 2.5) / 12.5, .62) : s < 137 ? 3.9 : 3.35;
  return s < 3 ? .35 + .22 * s : s < 21 ? 1 + 2.6 * (s - 3) / 18 : s < 156 ? 3.6 : s < 166 ? 3.72 : 3.3;
}
function placeObjects(Q, grid, low, busy) {
  const st = Q.st, out = []; if (Q.staple) for (const y of [Q.ph * .27, Q.ph * .73]) out.push({ kind: 3, L: 12, a: [0, y - 6, Q.T * Q.dip + .55], b: [0, y + 6, Q.T * Q.dip + .55], c0: [.46, .46, .45], c1: [.46, .46, .45], up: 0 });
  const thumb = st.thumb ? placeThumb(Q, grid, low, busy) : null; if (thumb) out.push(thumb); if (!st.objects) return out; const n0 = out.length, r = rng(hash('obj' + st.shot + (st.leaf ? '.' + st.leaf : ''))), se = rng(hash('objs' + st.shot)), xL = Q.scene === 'spread' ? -Q.xEndL : 0, xR = Q.xEnd, ph = Q.ph, n = st.leaf && r.p(.25) ? 0 : 1 + (se.p(.3) ? 1 : 0), used = [...(Q.lap ? ['top'] : []), ...(thumb ? ['page', thumb.side === 'right' ? 'side' : ''] : [])];
  const ground = (x, y) => { if (y < 0 || y > ph || x > xR || (Q.book ? x < -Q.xEndL : x < 0)) return 0; const i = Math.round((x - grid.gx0) / grid.g), j = Math.round((y - grid.gy0) / grid.g); return grid.Z[Math.max(0, Math.min(grid.gh - 1, j)) * grid.gw + Math.max(0, Math.min(grid.gw - 1, i))]; };
  for (let k = 0; k < n; k++) {
    const kind = k ? 1 - out[n0].kind : se.p(.68) ? 0 : 1, L = OBJ_LEN[kind], opts = ['top', 'side']; if (low < ph * .62) opts.push('page', 'page', 'page'); const free = opts.filter(o => !used.includes(o)); if (!free.length) break; const w = r.pick(free); used.push(w); let cx, cy, an;
    if (w === 'page') { cx = Q.pw * r.u(.36, .68); cy = low + (ph - low) * r.u(.42, .66); an = r.n(.32) + (r.p(.5) ? Math.PI : 0); const h = Math.abs(Math.sin(an)) * L / 2; cy = Math.max(cy, low + h + 9); }
    else if (w === 'top') { cx = xL + (xR - xL) * r.u(.3, .75); cy = -r.u(5, 12); an = r.n(.07) + (r.p(.5) ? Math.PI : 0); } else { cx = xR + r.u(5, 12); cy = ph * r.u(.35, .7); an = Math.PI / 2 + r.n(.09) + (r.p(.5) ? Math.PI : 0); }
    const dx = Math.cos(an), dy = Math.sin(an), rad = kind ? 3.6 : 3.9, hs = []; for (let i = 0; i <= 12; i++) { const s = (i / 12 - .5) * L; hs.push(ground(cx + dx * s, cy + dy * s)); } const a = Math.max(...hs.slice(0, 6)), b = Math.max(...hs.slice(7));
    const body = se.pick(kind ? [[.70, .42, .03], [.05, .22, .10], [.45, .03, .03], [.02, .05, .20]] : [[.62, .64, .66], [.02, .03, .05], [.03, .09, .30], [.60, .30, .03], [.72, .72, .70]]), inkc = { blue: [.02, .05, .28], navy: [.01, .02, .12], black: [.015, .015, .02], violet: [.10, .02, .25] }[st.ink] || [.02, .05, .28];
    out.push({ kind, L, a: [cx - dx * L / 2, cy - dy * L / 2, a + rad], b: [cx + dx * L / 2, cy + dy * L / 2, b + rad], c0: body, c1: kind ? [.62, .20, .20] : inkc, up: r.n(.9) });
  }
  return out;
}

// большой палец левой руки прижимает лист: где свободно от текста или на полях
function placeThumb(Q, grid, low, busy) {
  const st = Q.st, r = rng(hash('thumb' + st.shot + (st.leaf ? '.' + st.leaf : ''))), { pw, ph, book } = Q, who = rng(hash('skin' + (st.who || 1))), room = ph - low, mg = Q.pg.margin ? pw - Q.pg.margin : 0; let side, x, y, an, deep;
  if (room > 36) { side = r.pick(book ? ['bottom', 'bottom', 'right'] : ['bottom', 'left', 'left']); deep = Math.min(r.u(17, 27), side === 'bottom' ? room - 10 : 27); } else { side = 'right'; deep = mg > 15 ? Math.min(19, mg - 4) : 9.5; }
  const xR = Q.xEnd, tilt = r.u(.12, .6); if (side === 'bottom') { an = Math.PI / 2 + r.n(.16) + .22; x = xR * r.u(.12, .46); y = ph - deep; } else { const y0 = room > 36 ? low + 18 : ph * .36, y1 = room > 36 ? ph - 14 : ph * .88; let best = -1; for (let i = 0; i < 14 && best < 15; i++) { const v = y0 + (y1 - y0) * r.u(.12, .88), d = Math.min(99, ...(busy || []).map(q => Math.abs(q - 1 - v))); if (d > best) { best = d; y = v; } } /* мимо пометок на полях */ if (side === 'right') { an = tilt; x = xR - deep; } else { an = Math.PI - tilt; x = deep; } }
  const dx = Math.cos(an), dy = Math.sin(an), at = (s, z) => [x + dx * s, y + dy * s, z], g = (X, Y) => { const i = Math.round((X - grid.gx0) / grid.g), j = Math.round((Y - grid.gy0) / grid.g); return grid.Z[Math.max(0, Math.min(grid.gh - 1, j)) * grid.gw + Math.max(0, Math.min(grid.gw - 1, i))]; }, z = Math.max(g(x + dx * 6, y + dy * 6), g(x + dx * 13, y + dy * 13)) + fingV(9) * .93;
  const tone = who.pick([[.66, .385, .275], [.58, .325, .225], [.72, .455, .345], [.46, .245, .155]]); return { kind: 2, L: 125, a: at(0, z), b: at(125, z + 15), c0: tone, c1: [tone[0] * 1.08 + .02, tone[1] * 1.13 + .015, tone[2] * 1.28 + .02], up: r.u(0, 400), side };
}

/* ── сам снимок ── */
function resolveShot(st) { // «случайно»: сцену, свет и стол выбирает номер снимка
  const r = rng(hash('pick' + st.shot)), a = r.pick(['sheet', 'sheet', 'note', 'note', 'close']), b = r.pick(['window', 'window', 'lamp', 'ceil', 'ceil', 'sun', 'flash']), c = r.pick(['oak', 'oak', 'walnut', 'white', 'dark']), book = PAPERS[st.paper].book;
  let scene = st.scene === 'any' ? a : st.scene; if (!book && (scene === 'note' || scene === 'spread')) scene = 'sheet';
  const d = rng(hash('desk2' + st.shot))(); return { ...st, scene, light: st.light === 'any' ? b : st.light, desk: st.desk !== 'any' ? st.desk : d < .14 ? 'stone' : d < .27 ? 'cloth' : c };
}
// какие страницы участвуют в кадре: main — в фокусе, left — соседняя через корешок, back — оборот листа
function viewOf(st, n, v) {
  const spread = st.look === 'photo' && resolveShot(st).scene === 'spread', ok = i => i >= 0 && i < n ? i : -1;
  if (spread) { const count = st.sides ? Math.floor(n / 2) + 1 : n; v = Math.max(0, Math.min(v, count - 1)); const m = st.sides ? 2 * v : v; return { v, count, main: ok(m), left: st.sides ? ok(m - 1) : -1, back: st.sides ? ok(m + 1) : -1, flip: false, spread }; }
  v = Math.max(0, Math.min(v, n - 1)); const odd = v % 2 === 1, book = PAPERS[st.paper].book && st.sides; return { v, count: n, main: v, left: book ? ok(odd ? v + 1 : v - 1) : -1, back: st.sides ? ok(odd ? v - 1 : v + 1) : -1, flip: !!(book && odd), spread: false };
}
// всё случайное, что определяет снимок: одинаково для видеокарты и для процессора
function shotSetup(st0, flip = false) {
  const st = resolveShot(st0), pg = PAPERS[st.paper], pw = pg.w, ph = pg.h, leaf = st.leaf || 0, id = st.shot + (leaf ? '.' + leaf : ''), r = rng(hash('leaf' + id)), se = rng(hash('session' + st.shot)), sg = flip ? -1 : 1, M = 70, scene = st.scene, spread = scene === 'spread', note = scene === 'note', book = note || spread, W = spread ? 2000 : 1500, H = spread ? 1500 : 2000;
  // листы одного конспекта снимают подряд: стол, свет и рука те же, а наклон, кадр и изгибы бумаги каждый раз немного другие
  const sheetId = st.shot + '.' + (st.sides && !spread ? leaf >> 1 : leaf), shape = paperShape(rng(hash('shape' + sheetId)), pw, ph, scene, st.bend, st.crump), shapeL = book ? paperShape(rng(hash('shapeL' + sheetId)), pw, ph, scene, st.bend, st.crump) : null;
  const coil = st.bind === 'spiral' && !!pg.book, dip = coil && book ? 1 : .30, flatK = coil ? .12 : 1, T = book ? se.u(2.6, 5) : .12, crest = r.u(2.5, 5) * (.35 + st.bend) * flatK, crestL = r.u(2.5, 5) * (.35 + st.bend) * flatK, yv = r.n(.0016);
  // длина дуги: у корешка страница уходит вниз и строки там сжимаются
  const arcs = new Float32Array(4800), ends = [crest, crestL].map((B, k) => { const spine = x => T * (dip + (1 - dip) * (1 - Math.exp(-x / 5))) + B * (1 - Math.exp(-x / 8)) * Math.exp(-x / 70); let a = 0, z0 = spine(0); for (let i = 1; i < 2400; i++) { const z = book ? spine(i * .1) : 0; a += book ? Math.hypot(.1, z - z0) : .1; z0 = z; arcs[k * 2400 + i] = a; } if (!book) return pw; let i = 0; while (i < 2399 && arcs[k * 2400 + i] < pw) i++; return i * .1; }), [xEnd, xEndL] = ends;
  const torn = !book && !!pg.book && (se.p(.6) || coil), nX = r.u(0, 400);          // край вырванного листа

  /* камера */
  const fov = se.u(47, 57) * Math.PI / 180, F = 1000 / Math.tan(fov / 2), tilt = (2.5 + 23 * st.tilt * se.u(.8, 1.15) * r.u(.88, 1.1)) * Math.PI / 180, yaw = (se.n(.26) + r.n(.07)) * sg, roll = r.n(.045) * (.6 + st.tilt);
  let tx = spread ? 0 : pw / 2, ty = ph / 2, dist = 300, C, fw, rt, dn; const offx = r.n(.022) + (note ? .012 : 0), offy = r.n(.022);
  const setCam = () => {
    C = [tx + dist * Math.sin(yaw) * Math.sin(tilt), ty + dist * Math.cos(yaw) * Math.sin(tilt), dist * Math.cos(tilt)];
    fw = norm3([tx - C[0], ty - C[1], -C[2]]); rt = norm3([1 - fw[0] * fw[0], -fw[0] * fw[1], -fw[0] * fw[2]]);
    const k = fw[1], q = rt[1]; dn = norm3([-k * fw[0] - q * rt[0], 1 - k * fw[1] - q * rt[1], -k * fw[2] - q * rt[2]]);
    const c = Math.cos(roll), s = Math.sin(roll), R = rt.map((v, i) => v * c + dn[i] * s); dn = dn.map((v, i) => v * c - rt[i] * s); rt = R;
  };
  const fit = scene === 'close' ? 1.045 : spread ? r.u(.90, .95) : note ? .965 : r.u(.86, .925), x0 = spread ? -xEndL : 0, x1 = book ? xEnd : pw;
  for (let i = 0; i < 16; i++) {
    setCam(); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, y] of [[x0, 0], [x1, 0], [x1, ph], [x0, ph]]) { const v = [x - C[0], y - C[1], -C[2]], d = (v[0] * fw[0] + v[1] * fw[1] + v[2] * fw[2]) / F, a = (v[0] * rt[0] + v[1] * rt[1] + v[2] * rt[2]) / d / W, b = (v[0] * dn[0] + v[1] * dn[1] + v[2] * dn[2]) / d / H; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const sz = Math.max(a1 - a0, b1 - b0); dist *= 1 + (sz / fit - 1) * .8;
    tx += ((a0 + a1) / 2 - offx) * W / F * dist * .8; ty += ((b0 + b1) / 2 - offy) * H / F * dist * .8;
  }
  setCam();

  const stackW = book ? se.u(.8, 1.8) : 0, cover = book ? se.u(.5, 1.3) : 0, coverC = se.pick([[.05, .16, .10], [.05, .10, .24], [.26, .05, .05], [.09, .09, .10]]);
  const mx = spread ? 0 : pw / 2, light = lighting(st.light, rng(hash('light' + st.shot)), C, mx, ph / 2);
  if (flip && st.light !== 'flash') for (const L of light.L) { L.p[0] = 2 * mx - L.p[0]; if (L.gobo) { L.gobo.c *= -1; L.gobo.sk *= -1; } } // мир зеркален, а лампа стоит где стояла
  if (leaf) for (const L of light.L) { L.p[0] += r.n(.03) * L.p[2]; L.p[1] += r.n(.03) * L.p[2]; if (L.gobo) L.gobo.off += r.n(12); }
  for (const L of light.L) { const v = [L.p[0] - mx, L.p[1] - ph / 2, L.p[2]]; L.d2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; L.ref = v[2] / Math.sqrt(L.d2); }
  const lefty = (se.p(.5) ? 1 : -1) * sg, one = se.p(.5), dA = se.pick([0, 1.5708]) + se.n(.12) + (leaf ? r.n(.03) : 0), DS = { c: Math.cos(dA) * sg, s: Math.sin(dA), ox: se.u(200, 3000) + r.n(18), oy: se.u(200, 3000) + r.n(18) };
  const more = { k1: se.u(-.012, .018), exK: se.u(.67, .75) + r.n(.012), vig: se.u(.16, .30), fy: r.u(-.18, .12), ox: (r() * 512) | 0, oy: (r() * 512) | 0 };
  // следы использования: круг от чашки, жирные пятна, потёртые края
  const rs = rng(hash('wear' + id)), wear = st.wear || 0, ring = wear > .2 && rs.p((.25 + wear * .6) * (leaf ? .3 : 1)) ? [rs.p(.5) ? pw * rs.u(.72, 1.02) : pw * rs.u(-.02, .3), ph * rs.u(.55, .98), rs.u(36, 43), wear * rs.u(.5, 1.1)] : [0, 0, 40, 0], turn = rs.u(0, 6.28), blots = [0, 1, 2].map(() => [rs.u(0, pw), rs.u(0, ph), rs.u(6, 22), wear * rs.u(.2, 1)]);
  // пружина: шаг, первая петля, сколько петель; дырокол: где отверстия; скрепки видны только в середине тетради
  const spring = coil ? [8.47, (ph - Math.floor((ph - 14) / 8.47) * 8.47) / 2, Math.floor((ph - 14) / 8.47) + 1, 0] : null, pr = rng(hash('props' + st.shot)), wire = pr.pick([[.50, .51, .52], [.50, .51, .52], [.022, .022, .024], [.66, .66, .65]]), punch = st.punch && !book ? (pr.p(.6) ? [ph / 2 - 40, ph / 2 + 40, 1e4, 1e4] : [ph / 2 - 120, ph / 2 - 40, ph / 2 + 40, ph / 2 + 120]).map(y => y > 8 && y < ph - 8 ? y : 1e4) : null, staple = spread && !coil && pg.w < 200 && leaf === pr.pick([3, 6, 6, 9, 12]);
  // край ноутбука над листом или коврик под ним: прямая [nx, ny, d] и цвет; за прямой — предмет
  const what = st.objects && scene !== 'close' ? pr() : 1, prop = what < .15 ? 'lap' : what < .30 ? 'mat' : '', pa = pr.n(.035) * sg, ps = pr.pick([[0, -1], [1, 0]]), lap = prop === 'lap' ? { n: [Math.sin(pa), Math.cos(pa)], d: -pr.u(7, 15) + r.n(1), h: 13, c: pr.pick([[.47, .475, .485], [.13, .134, .142], [.028, .029, .031]]), x: (spread ? 0 : pw / 2) + pr.n(30) } : null;
  const mat = prop === 'mat' ? (() => { const n = [ps[0] * Math.cos(pa) - ps[1] * Math.sin(pa), ps[0] * Math.sin(pa) + ps[1] * Math.cos(pa)], far = ps[0] ? xEnd : 0; return { n, d: far + pr.u(5, 13), c: pr.pick([[.026, .028, .033], [.055, .058, .062], [.02, .035, .07]]) }; })() : null;
  return { coil, dip, spring, wire, punch, staple, lap, mat, st, pg, pw, ph, M, ML: spread ? pw + M : M, scene, note, book, spread, flip, shape, shapeL, T, crest, crestL, yv, arcs, xEnd, xEndL, torn, nX, F1: F / 1500, dist, C, fw, rt, dn, tilt, yaw, stackW, cover, coverC, light, lefty, one, DS, ...more, wear, ring, turn, blots,
    alb: pg.white ? [.835, .84, .845] : [.80, .795, .745], ab: [1.95, 2.0, 2.45], mar: pg.margin, marN: pg.margin };
}

function boxBlur(A, w, h, R) { let s = A; for (let q = 0; q < 2; q++) for (const ax of [0, 1]) { const o = new Float32Array(A.length), n1 = ax ? w : h, n2 = ax ? h : w, sa = ax ? 1 : w, sb = ax ? w : 1; for (let u = 0; u < n1; u++) { let v = 0; const b = u * sa; for (let k = -R; k <= R; k++) v += s[b + Math.max(0, Math.min(n2 - 1, k)) * sb]; for (let k = 0; k < n2; k++) { o[b + k * sb] = v / (2 * R + 1); v += s[b + Math.min(n2 - 1, k + R + 1) * sb] - s[b + Math.max(0, k - R) * sb]; } } s = o; } return s; }

