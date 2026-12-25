/* ───────────── чернила и бумага ───────────── */
// поглощение по каналам RGB (закон Бугера): тонкий слой светлее и ярче, толстый — темнее
const PENS = {
  ball: { name: 'Шариковая', mm: .36, k: .92, tooth: .60, vary: .08, skip: .005, soft: .45, dwell: .38, rails: 3 },
  gel: { name: 'Гелевая', mm: .37, k: 1.55, tooth: .14, vary: .05, skip: .001, soft: .4, dwell: .22, rails: 1 },
  fountain: { name: 'Перьевая', mm: .43, k: 1.05, tooth: .12, vary: .16, skip: 0, soft: .45, dwell: .75, rails: 1 },
  pencil: { name: 'Карандаш', mm: .40, k: .50, tooth: .60, vary: .10, skip: 0, soft: .7, dwell: .10, rails: 3 }
};
const INKS = { blue: [1.62, 1.08, .30], navy: [2.1, 1.75, .95], black: [1.75, 1.72, 1.6], violet: [1.35, 1.75, .55], red: [.30, 1.85, 1.55], green: [1.75, .62, 1.30], pencil: [1.02, 1.0, .96] };
const MARKS = { yellow: [.02, .07, 1.5], green: [.62, .04, .95], pink: [.04, .80, .28], orange: [.02, .42, 1.35], blue: [.85, .16, .05] };
const penOf = (ink, st) => PENS[ink === 'pencil' ? 'pencil' : st.pen];
// Слой чернил хранит готовое поглощение: R, G, B — сумма всех чернил и маркера, A — сколько чернил легло (без маркера).
// Поэтому цветов на странице сколько угодно, а видеокарта читает одну текстуру.
const DMAX = 6, DEC = new Float32Array(256); for (let i = 0; i < 256; i++) DEC[i] = (i / 255) * (i / 255) * DMAX; // плотность хранится корнем: тонкие штрихи без ступенек

const NT = 512; let _noise = null;
function noiseTiles() {
  if (_noise) return _noise; const r = rng(77);
  const blur = (a, R) => { let s = a; for (let pass = 0; pass < 2; pass++) for (const ax of [0, 1]) { const o = new Float32Array(NT * NT); for (let i = 0; i < NT; i++) { let v = 0; for (let k = -R; k <= R; k++) v += ax ? s[((k + NT) % NT) * NT + i] : s[i * NT + ((k + NT) % NT)]; for (let j = 0; j < NT; j++) { if (ax) { o[j * NT + i] = v; v += s[((j + R + 1) % NT) * NT + i] - s[((j - R + NT) % NT) * NT + i]; } else { o[i * NT + j] = v; v += s[i * NT + ((j + R + 1) % NT)] - s[i * NT + ((j - R + NT) % NT)]; } } } s = o; } return norm(s); };
  const norm = a => { let m = 0, d = 0; for (const v of a) m += v; m /= a.length; for (const v of a) d += (v - m) ** 2; d = Math.sqrt(d / a.length); const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = (a[i] - m) / d; return o; };
  const w = () => { const a = new Float32Array(NT * NT); for (let i = 0; i < a.length; i++) a[i] = r() - .5; return a; };
  const f = w(); _noise = { fine: norm(f), grain: blur(w(), 1), mid: blur(w(), 4), wide: blur(w(), 24) }; return _noise;
}

/* замазка: пятно [x, y, полудлина, полувысота, угол, номер, вид] в мм; вид 0 — кисточка с неровным краем, 1 — лента с прямым.
   Слой хранит, сколько закрыто в точке листа: 0…255 */
function fixLayer(fix, s, w, h) {
  if (!fix || !fix.length) return null; const o = new Uint8Array(w * h), N = noiseTiles();
  for (const [cx, cy, hl, hw, an, seed, tape] of fix) {
    const c = Math.cos(an), n = Math.sin(an), R = hl + hw + 1.5, x0 = Math.max(0, Math.floor((cx - R) * s)), x1 = Math.min(w - 1, Math.ceil((cx + R) * s)), y0 = Math.max(0, Math.floor((cy - R) * s)), y1 = Math.min(h - 1, Math.ceil((cy + R) * s)), e = Math.max(.10, .6 / s), k = seed * 37;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const a = (i + .5) / s - cx, b = (j + .5) / s - cy, u = a * c + b * n, v = b * c - a * n, p = Math.abs(u) - hl, q = Math.abs(v) - hw; if (p > 1.4 || q > 1.4) continue;
      const d = tape ? Math.max(p + .22 * tile(N.mid, v * 9 + k, 40 + Math.sign(u) * 20), q + .02 * tile(N.grain, u * 2 + k, 7)) : Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(0, Math.max(p, q)) - .5 + .40 * tile(N.mid, u * 1.5 + k + 200, v * 1.2 + 200) + .15 * tile(N.grain, u * 3.4 + k + 300, v * 3.4 + 100), z = 255 * sstep(e, -e, d), g = j * w + i; if (z > o[g]) o[g] = z;
    }
  }
  return o;
}
// замазка на бумаге в точке: белее листа, своя фактура мазков
const FIXS = 8, FIXC = [.875, .88, .872], fixTone = (N, X, Y) => 1 + .012 * tile(N.grain, X * .7 + 40, Y * 5) + .010 * tile(N.mid, X * .4, Y * 3);

function inkLayer(strokes, page, st, s, w, h) {
  const r = rng(hash('ink' + st.take)), step = .4, out = new Uint8Array(w * h * 4), D = new Float32Array(w * h), K0 = 255 * 255 / DMAX, by = new Map(); let dirty = false;
  const under = strokes.some(q => q.under) ? fixLayer(page.fix, s, w, h) : null; // что было написано до замазки — под ней
  for (const q of strokes) { const l = by.get(q.ch); l ? l.push(q) : by.set(q.ch, [q]); }
  if (under) for (const l of by.values()) l.sort((a, b) => (b.under || 0) - (a.under || 0));
  for (const [ch, list] of [...by].sort((a, b) => a[0] - b[0])) {
    if (dirty) D.fill(0); dirty = true;
    const mark = ch < 0, name = mark ? '' : page.inks[ch] || st.ink, pen = penOf(name, st), fountain = st.pen === 'fountain' && name !== 'pencil', col = mark ? MARKS[page.mark] || MARKS.yellow : INKS[name];
    let hid = !!(under && list[0].under); const hide = () => { hid = false; for (let i = 0; i < D.length; i++) if (under[i]) D[i] *= 1 - under[i] / 255; };
    for (const q of list) {
      if (hid && !q.under) hide(); const t = q.p, dry = q.dry || 0; if (mark) { marker(D, w, h, t, s, q.w, r); continue; }
      let flow = 0, skip = 0, carry = 0; const RL = pen.rails > 1 ? [-.62, 0, .62] : [0], rf = RL.map(() => r.n(.2));
      for (let i = 1; i < t.length; i++) {
        const a = t[i - 1], b = t[i], ax = a[0] * s, ay = a[1] * s, bx = b[0] * s, by = b[1] * s, L = Math.hypot(bx - ax, by - ay);
        flow = flow * .96 + r.n(pen.vary * .28);
        if (skip > 0) skip--; else if (r.p(pen.skip * (b[3] > 1.6 ? 1.5 : .6) + dry * dry * .10)) skip = 2 + Math.floor(r() * (7 + 26 * dry));
        let width = pen.mm * st.nib * q.w * (.80 + .22 * b[2]);
        if (fountain) { const an = Math.atan2(by - ay, bx - ax); width *= .72 + .5 * Math.abs(Math.sin(an + .75)); }
        const R = Math.max(.55, width * s / 2), dwell = 1 + pen.dwell * Math.max(-.45, (1.55 - b[3]) * .8);
        const K = pen.k * dwell * (1 + flow) * (.45 + .55 * b[2]) * (skip ? .22 - .19 * dry : 1) * (1 - .62 * dry);
        if (RL.length > 1 && R > .9) {                     // шарик катится: вдоль штриха тянутся более густые и более светлые дорожки
          const ux = L ? -(by - ay) / L : 0, uy = L ? (bx - ax) / L : 0, Rr = R * .52;
          for (let e = 0; e < RL.length; e++) {
            rf[e] = rf[e] * .97 + r.n(.055); const kk = K * Math.max(.12, 1 + rf[e] * (1 + 1.6 * dry) - (e === 1 ? .16 + .62 * dry : 0));
            for (let d = carry; d < L; d += step) { const z = d / L; stamp(D, w, h, ax + (bx - ax) * z + ux * RL[e] * R * .8, ay + (by - ay) * z + uy * RL[e] * R * .8, Rr, kk * step / (2 * Rr), pen.soft); }
          }
        } else for (let d = carry; d < L; d += step) { const z = d / L; stamp(D, w, h, ax + (bx - ax) * z, ay + (by - ay) * z, R, K * step / (2 * R), pen.soft); }
        carry = L ? ((carry - L) % step + step) % step : carry;
      }
    }
    if (hid) hide();
    if (ch === 0 && st.wear > .15 && (st.pen !== 'ball' || st.wear > .7)) smear(D, w, h, s, st, r);
    // графит ложится только на выступы бумаги, это свойство самого слоя
    if (name === 'pencil') { const N = noiseTiles(), g = 13 / s; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (D[i] > 0) { const p = (x * g) & 511, q = ((y * g) & 511) << 9, u = (p * .37 + 90) & 511, v = (((q >> 9) * .37) & 511) << 9; D[i] *= clamp01(.74 + .26 * N.grain[q + p] + .10 * N.mid[v + u]); } }
    const [a, b, c] = col, n = w * h, d = name === 'pencil' ? 2.2 : 1; for (let i = 0, o = 0; i < n; i++, o += 4) { const v = D[i]; if (v <= 0) continue;
      let e = Math.sqrt((DEC[out[o]] + v * a) * K0); out[o] = e > 255 ? 255 : e + .5; e = Math.sqrt((DEC[out[o + 1]] + v * b) * K0); out[o + 1] = e > 255 ? 255 : e + .5; e = Math.sqrt((DEC[out[o + 2]] + v * c) * K0); out[o + 2] = e > 255 ? 255 : e + .5; if (!mark) { e = Math.sqrt((DEC[out[o + 3]] + v * d) * K0); out[o + 3] = e > 255 ? 255 : e + .5; } }
  }
  return out;
}
function stamp(D, w, h, x, y, R, q, soft) {
  const E = R + soft, E2 = E * E, I = R - soft, I2 = I > 0 ? I * I : -1, k = q * 1.27, ks = k / (2 * soft);
  const x0 = Math.max(0, Math.ceil(x - E)), x1 = Math.min(w - 1, Math.floor(x + E)), y0 = Math.max(0, Math.ceil(y - E)), y1 = Math.min(h - 1, Math.floor(y + E));
  for (let j = y0; j <= y1; j++) {
    const dy = (j - y) * (j - y); let o = j * w + x0;
    for (let i = x0; i <= x1; i++, o++) { const d = (i - x) * (i - x) + dy; if (d <= I2) D[o] += k; else if (d < E2) D[o] += (E - Math.sqrt(d)) * ks; }
  }
}
// маркер со скошенным наконечником: внутри одного мазка слой ровный, на краях чуть гуще
function marker(D, w, h, t, s, k, r) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const H = 2.15 * k * s, B = .75 * s; for (const p of t) { x0 = Math.min(x0, p[0] * s); x1 = Math.max(x1, p[0] * s); y0 = Math.min(y0, p[1] * s); y1 = Math.max(y1, p[1] * s); }
  const X = Math.max(0, Math.floor(x0 - H)), Y = Math.max(0, Math.floor(y0 - H - 2)), X1 = Math.min(w - 1, Math.ceil(x1 + H)), Y1 = Math.min(h - 1, Math.ceil(y1 + H + 2)), bw = X1 - X + 1; if (bw < 2 || Y1 <= Y) return;
  // по столбцам: центр мазка — ломаная траектории
  const cy = new Float32Array(bw).fill(NaN); for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i], ax = a[0] * s, bx = b[0] * s; for (let x = Math.max(X, Math.ceil(Math.min(ax, bx))); x <= Math.min(X1, Math.max(ax, bx)); x++) cy[x - X] = (a[1] + (b[1] - a[1]) * ((x - ax) / ((bx - ax) || 1))) * s; }
  let c = NaN; for (let i = 0; i < bw; i++) if (!Number.isNaN(cy[i])) { c = cy[i]; break; } if (Number.isNaN(c)) return; let f = 0, last = c; const base = .92 + r.n(.05);
  for (let i = 0; i < bw; i++) { if (!Number.isNaN(cy[i])) last = cy[i]; f = f * .985 + r.n(.006); const x = X + i; for (let y = Math.max(Y, Math.floor(last - H)); y <= Math.min(Y1, Math.ceil(last + H)); y++) { const v = (y - last) / H, sl = v * B, e = Math.min(x - (x0 - B * .3 + sl), (x1 + B * .3 + sl) - x), a = clamp01((1 - Math.abs(v)) * H * .8) * clamp01(e * .8); if (a > 0) D[y * w + x] += a * (base + f + .16 * Math.pow(Math.abs(v), 8) + (e < B * .8 ? .12 : 0)); } }
}
// ладонь прошла по непросохшим чернилам: лёгкий шлейф вправо
function smear(D, w, h, s, st, r) {
  const n = Math.round(1 + st.wear * 4 * r()); for (let k = 0; k < n; k++) { const cx = r.u(.1, .85) * w, cy = r.u(.08, .8) * h, rx = r.u(7, 22) * s, ry = r.u(3, 8) * s, q = r.u(.05, .13) * st.wear, dr = r.n(.12);
    for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(h, cy + ry); y++) { let c = 0; for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(w, cx + rx * 1.6); x++) { const yy = Math.max(0, Math.min(h - 1, Math.round(y - (x - cx) * dr))), i = yy * w + x, m = sstep(1, .3, Math.hypot((x - cx) / rx * (x > cx ? .62 : 1), (y - cy) / ry)), d = D[i]; c = Math.max(c * (1 - .55 / s), Math.min(1.2, d)); if (m > 0) D[i] = d + (c - Math.min(1.2, d)) * q * m; } } }
}

// скан: ровный лист, бумага и линовка. dpi — точек на дюйм
function render(strokes, page, st, dpi) {
  const pg = PAPERS[st.paper], s = dpi / 25.4, w = Math.round(pg.w * s), h = Math.round(pg.h * s), N = noiseTiles(), r = rng(hash('paper' + st.take)), tooth = PENS[st.pen].tooth, clear = st.look === 'clear', T = inkLayer(strokes, page, st, s, w, h), FX = clear ? null : fixLayer(page.fix, s, w, h);
  const rot = clear ? 0 : r.n(.003), img = new Uint8ClampedArray(w * h * 4), P0 = pg.white ? [250, 250, 248] : [250, 249, 244], lw = .13 * s, nx = Math.floor(r() * NT), ny = Math.floor(r() * NT), mx = (page.verso ? pg.w - pg.margin : pg.margin) * s;
  const lineAt = (v, p) => clamp01(lw * .5 + .6 - Math.abs(v / p - Math.round(v / p)) * p), at = (x, y, c) => { // лист в сканере всегда лежит чуть криво
    if (!rot) return DEC[T[(y * w + x) * 4 + c]]; const u = x - h * rot * (y / h - .5), v = y + w * rot * (x / w - .5), a = Math.floor(u), b = Math.floor(v); if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) return 0; const fx = u - a, fy = v - b, i = (b * w + a) * 4 + c, e = (T[i] * (1 - fx) + T[i + 4] * fx) * (1 - fy) + (T[i + w * 4] * (1 - fx) + T[i + w * 4 + 4] * fx) * fy; return e * e * (DMAX / 65025); };
  for (let y = 0, i = 0; y < h; y++) {
    const ty = ((y + ny) & 511) * 512, ty2 = (((y >> 2) + ny) & 511) * 512;
    for (let x = 0; x < w; x++, i++) {
      const tx = (x + nx) & 511, gr = N.grain[ty + tx], fn = N.fine[ty + tx], md = N.mid[ty + tx], wd = N.wide[ty2 + (((x >> 2) + nx) & 511)], j = i * 4, tt = .5 + .5 * Math.max(-1, Math.min(1, gr * .55 + md * .25 + .55)), any = at(x, y, 3), k = any > 0 ? Math.max(0, 1 - tooth * (1 - tt) * (1.9 - Math.min(1.4, any))) : 1, a0 = at(x, y, 0) * k, a1 = at(x, y, 1) * k, a2 = at(x, y, 2) * k;
      if (clear) { const m = Math.max(a0, a1, a2), al = 1 - Math.exp(-m * (any > 0 ? 1 : .75)); if (al > .004) { const q = (any > 0 ? 1.85 : 1.1) / m; img[j] = 255 * Math.exp(-a0 * q); img[j + 1] = 255 * Math.exp(-a1 * q); img[j + 2] = 255 * Math.exp(-a2 * q); img[j + 3] = 255 * al; } continue; }
      const u = x - h * rot * (y / h - .5), v = y + w * rot * (x / w - .5); let g = 0, red = 0;
      if (pg.rule === 'grid') g = Math.max(lineAt(u - pg.ox * s, pg.rp * s), lineAt(v - pg.oy * s, pg.rp * s)); else if (pg.rule === 'line') { if (v > pg.oy * s - 3) g = lineAt(v - pg.oy * s, pg.rp * s); } else if (pg.rule === 'dot') { const p = pg.rp * s, a = (u - pg.ox * s) / p, b = (v - pg.oy * s) / p; g = 1.5 * clamp01(.26 * s + .5 - Math.hypot(a - Math.round(a), b - Math.round(b)) * p); }
      if (pg.margin) red = clamp01(lw * .6 + .6 - Math.abs(u - mx)); g *= .86 + .10 * gr; let fx = 0, fe = 0, c0 = P0[0], c1 = P0[1], c2 = P0[2]; if (FX) { const a = Math.max(1, Math.min(w - 2, u | 0)), b = Math.max(1, Math.min(h - 2, v | 0)), z = b * w + a, q = Math.max(1, Math.round(.12 * s)); fx = FX[z] / 255; fe = ((FX[z + q * w + q] || 0) - (FX[z - q * w - q] || 0)) / 255; if (fx) { g *= 1 - fx; red *= 1 - fx; c0 += (253 - c0) * fx; c1 += (253 - c1) * fx; c2 += (252 - c2) * fx; } }
      const L = (1 + .035 * fe) * (1 + gr * .0040 + md * .0016 + wd * .0022) * (1 - .035 * Math.exp(-x / (s * 2.2)) + fn * .0035);
      img[j] = c0 * L * Math.exp(-a0 - g * .20 - red * .08) + 3; img[j + 1] = c1 * L * Math.exp(-a1 - g * .115 - red * .42) + 3; img[j + 2] = c2 * L * Math.exp(-a2 - g * .045 - red * .34) + 3; img[j + 3] = 255;
    }
  }
  return { w, h, img };
}

/* ───────────── для плоттера с настоящей ручкой ───────────── */
const HEX = { blue: '#1b2f8a', navy: '#141c4a', black: '#1c1c1f', violet: '#4a2288', red: '#c22030', green: '#1d7a43', pencil: '#5a5a5a' };
const thin = t => t.filter((_, i) => i % 2 === 0 || i === t.length - 1);
function toSVG(strokes, page, paper) {
  const f = v => v.toFixed(3), by = page.inks.map(() => []); for (const q of strokes) if (q.kind !== 'mark' && !q.under) by[q.ch].push('<path d="M' + thin(q.p).map(p => f(p[0]) + ' ' + f(p[1])).join('L') + '"/>');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${paper.w}mm" height="${paper.h}mm" viewBox="0 0 ${paper.w} ${paper.h}"><g fill="none" stroke-width="0.4" stroke-linecap="round" stroke-linejoin="round">\n` + by.map((b, i) => b.length ? `<g id="${page.inks[i]}" stroke="${HEX[page.inks[i]]}">\n${b.join('\n')}\n</g>\n` : '').join('') + '</g></svg>';
}
// ось Y вверх, ноль — левый нижний угол листа; перо поднимается по Z, между цветами пауза M0
function toGcode(strokes, page, paper, o = {}) {
  const up = o.up ?? 3, down = o.down ?? 0, F = o.feed ?? 2400, f = v => v.toFixed(3), L = ['; Конспект от руки', 'G21', 'G90', `G0 Z${up}`];
  page.inks.forEach((ink, c) => { const S = strokes.filter(q => q.ch === c && q.kind !== 'mark' && !q.under); if (!S.length) return; L.push(`; ${ink}`); if (L.some(x => x.startsWith('G1'))) L.push(`G0 X0 Y0`, `M0 ; поставьте ручку: ${ink}`); for (const q of S) { const t = thin(q.p); L.push(`G0 X${f(t[0][0])} Y${f(paper.h - t[0][1])}`, `G1 Z${down} F600`); for (let i = 1; i < t.length; i++) L.push(`G1 X${f(t[i][0])} Y${f(paper.h - t[i][1])}${i === 1 ? ' F' + F : ''}`); L.push(`G0 Z${up}`); } });
  L.push('G0 X0 Y0', 'M2'); return L.join('\n') + '\n';
}
