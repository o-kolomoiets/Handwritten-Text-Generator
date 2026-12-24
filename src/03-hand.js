/* ───────────── почерк ─────────────
   «Человек» задаётся номером: наклон, ширина, слитность, любимые варианты букв
   и устойчивые искажения каждой буквы. hand: cursive — письменный, print — полупечатный, mine — свой профиль. */
function makeWriter(seed, o = {}) {
  const r = rng(hash('w' + seed));
  const W = {
    seed,
    slant: Math.max(-6, 15 + r.n(8)), wide: 1.06 + r.n(.10), gap: 1.02 + r.n(.12), join: r.p(.14) ? .35 : Math.min(.98, .9 + r.n(.06)),
    asc: .92 + r.n(.10), desc: .84 + r.n(.11), cap: .84 + r.n(.05), soft: 1 + r.n(.18),
    word: 1 + r.n(.12), round: r.n(.05), habit: {}, pick: {}, hand: 'cursive'
  };
  const learn = (T, pre, k0) => {
    for (const c in T) {
      const V = T[c];
      // привычный вариант буквы у конкретного «человека», остальные мелькают изредка
      let sum = 0; for (const v of V) sum += v.k;
      let t = r() * sum, k = 0; while (k < V.length - 1 && (t -= V[k].k) > 0) k++;
      W.pick[pre + c] = k;
      // устойчивое искажение формы — «характер» буквы
      W.habit[pre + c] = V.map(v => ({
        b: v.b.map(s => s.map(q => { const k = (q[2] ? .55 : 1) * 4.2 * k0; return [r.n(k), r.n(k)]; })), p: v.p.map(() => [r.n(4), r.n(4)]), i: v.i.map(() => [r.n(3), r.n(3)]),
        d: v.d.map(s => { const X = r.n(4), Y = r.n(5); return s.map(() => [X + r.n(3), Y + r.n(3)]); }),
        sx: 1 + r.n(.06), sy: 1 + r.n(.035)
      }));
    }
  };
  learn(G, '', 1); learn(GP, 'p:', .85);
  // полупечатный почерк у каждого свой: часть букв человек всё равно пишет письменными
  W.mix = {}; for (const c in GP) W.mix[c] = !r.p(.22);
  W.lists = r.pick(['–', '–', '•', '—']); W.rule = r.pick(['one', 'one', 'wave', 'two']); W.yo = !r.p(.3); // ё с точками или без
  Object.assign(W, o); if (W.hand === 'print' && o.join === undefined) W.join = .3;
  return W;
}

/* свой почерк: записанные штрихи → глифы. Профиль: { size, letters: { 'а': [ [ [x,y,…], … ], … ] } }
   Координаты уже в единицах глифа: 0 — нижняя линия, 100 — верх строчной буквы. */
const OVALS = 'аосдфбеєabcdeogq0689', LOWS = 'лмя';
function simplify(p, eps) { // Рамер — Дуглас — Пекер: оставляем точки, без которых форма ломается
  if (p.length < 3) return p.slice(); const [a, b] = [p[0], p[p.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = L < 1 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L; if (d > m) { m = d; k = i; } }
  return m > eps ? [...simplify(p.slice(0, k + 1), eps).slice(0, -1), ...simplify(p.slice(k), eps)] : [a, b];
}
function glyphFromInk(c, ink) {
  const S = ink.map(s => { const p = []; for (let i = 0; i + 1 < s.length; i += 2) if (!p.length || Math.hypot(s[i] - p[p.length - 1][0], s[i + 1] - p[p.length - 1][1]) > 1.2) p.push([s[i], s[i + 1]]); return p; }).filter(p => p.length);
  if (!S.length) return null; let x0 = 1e9, x1 = -1e9; for (const s of S) for (const p of s) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
  const B = S.map(p => { if (p.length < 3) return p.map(q => [q[0] - x0, q[1], 0]); const k = simplify(p, 2.2).map(q => [q[0] - x0, q[1], 0]);
    for (let i = 1; i < k.length - 1; i++) { const a = [k[i][0] - k[i - 1][0], k[i][1] - k[i - 1][1]], b = [k[i + 1][0] - k[i][0], k[i + 1][1] - k[i][1]], cs = (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(...a) * Math.hypot(...b)) || 1); if (cs < -.35) k[i][2] = 1; } return k; });
  // точки и чёрточки над буквой дописываются после слова; тело — всё остальное
  const small = s => { let a = 1e9, b = -1e9, l = 1e9; for (const p of s) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); l = Math.min(l, p[1]); } return l > 104 && b - a < 46; };
  const body = B.filter((s, i) => i === 0 || !small(s)), d = B.filter((s, i) => i > 0 && small(s)), last = body[body.length - 1], first = body[0], e = last[last.length - 1], f = first[0];
  const lower = c === c.toLowerCase(), end = !lower || last.length < 3 ? 'n' : e[1] < 46 && e[0] > (x1 - x0) * .55 ? 'l' : e[1] > 58 && e[0] > (x1 - x0) * .5 ? 'h' : 'n';
  const start = OVALS.includes(c) ? 'o' : f[1] < 34 || LOWS.includes(c) ? 'l' : f[1] > 72 ? 't' : 'm';
  return { s: start, e: end, w: (x1 - x0) - (end === 'l' ? Math.min(12, (x1 - x0) * .15) : 0), b: body, d, p: [], i: [], k: 1, own: 1 };
}
function profileGlyphs(profile) { const o = {}; if (profile && profile.letters) for (const c in profile.letters) { const v = profile.letters[c].map(q => glyphFromInk(c, q)).filter(Boolean); if (v.length) o[c] = v; } return o; }

const GAP = { ll: 34, lt: 50, lo: 36, lm: 34, hl: 24, ht: 38, ho: 28, hm: 34, nl: 28, nt: 28, no: 22, nm: 24 };
const isL = c => /[\p{L}]/u.test(c);
// где взять форму буквы для этого человека
function findGlyph(c, W, r, mess) {
  const own = W.own && W.own[c]; if (own) return { gl: own[Math.floor(r() * own.length)], H: null };
  const pr = W.hand === 'print' && GP[c] && (W.mix[c] ? !r.p(.05) : r.p(.05)), T = pr ? GP : G, V = T[c]; if (!V) return null; const id = (pr ? 'p:' : '') + c;
  let k = W.pick[id]; if (V.length > 1 && r.p(.06 + .10 * mess)) k = Math.floor(r() * V.length);
  return { gl: V[k], H: W.habit[id][k] };
}
const ZERO = [0, 0];

// Слово → штрихи (опорные точки) в единицах глифа, ещё без наклона.
// o.join — соединять ли буквы, o.fix — номер буквы, которую «человек» сначала написал неверно
function buildWord(word, W, r, st, o = {}) {
  const out = [], later = []; let cur = null, x = 0, prev = null, right = 0;
  const chars = [...word], mess = st.mess, N = chars.length, joinK = o.join === false ? 0 : W.join;
  let drift = 0; const size = 1 + r.n(.03 + .05 * mess);
  const shrink = N > 5 ? r.u(0, .012) * (0.5 + mess) : 0;
  const flush = () => { if (cur && cur.length) out.push(cur); cur = null; };
  const place = (c, n, wrong) => {
    let F = findGlyph(c, W, r, mess), capAsLower = 1;
    if (!F) { const lo = c.toLowerCase(); F = lo !== c ? findGlyph(lo, W, r, mess) : null; capAsLower = 1.75; if (!F) { flush(); prev = { e: 'n', right: (prev ? prev.right : 0) + 40, letter: false }; right = prev.right; return; } }
    const gl = F.gl, H = F.H, own = gl.own, up = c !== c.toLowerCase() && isL(c), dig = /[0-9]/.test(c);
    const joined = !wrong && !!prev && prev.e !== 'n' && isL(c) && prev.letter && cur && r.p(prev.up ? joinK * .75 : joinK) && !(prev.e === 'h' && gl.s === 'l' && r.p(.88));
    // место буквы
    let gap = prev ? GAP[(prev.e === 'n' ? 'n' : prev.e) + gl.s] * W.gap : 0;
    if (prev && !joined && prev.e !== 'n') gap *= .95;
    if (prev && !isL(c)) gap = 20 + (dig ? 6 : 0);
    if (prev && /[.,…:;!?]/.test(c)) gap = prev.e === 'l' ? 32 : 18;
    gap *= 1 + r.n(.10 + .16 * mess); if (prev) gap += r.n(1.5 + 2.5 * mess);
    x = prev ? prev.right + gap : 0;
    drift = drift * .7 + r.n(1.6 + 4.2 * mess);
    const J = (1.5 + 3.4 * mess) * (own ? .6 : 1);           // разброс опорных точек
    const wide = own ? 1 : W.wide, sx = wide * (H ? H.sx : 1) * (1 + r.n(.05 + .07 * mess)) * capAsLower * (up && !own ? W.cap : 1);
    const sy = (H ? H.sy : 1) * (1 + r.n(.03 + .055 * mess)) * capAsLower * (up && !own ? W.cap : 1) * (dig && !own ? .92 : 1) * size * (1 - shrink * n);
    const sh = r.n(.03 + .05 * mess), rot = r.n(.012 + .025 * mess);
    const m1 = r.n(J * 1.1), m2 = r.n(J * 1.1), f1 = r.u(0, 6.28), f2 = r.u(0, 6.28); // плавное коробление
    let ax = 0, ay = 0;
    const T = (q, h) => {
      ax = ax * .72 + r.n(J * .58); ay = ay * .72 + r.n(J * .58);
      let X = (q[0] + h[0]) * sx, Y = q[1] + h[1];
      if (!own) Y = Y > 100 ? 100 + (Y - 100) * (up ? 1 : W.asc) : Y < 0 ? Y * W.desc : Y; Y *= sy;
      X += m1 * Math.sin(Y * .028 + f1); Y += m2 * Math.sin(X * .03 + f2) * .7;
      X += sh * Y; Y += rot * X;
      return [x + X + ax, Y + drift + ay, q[2]];
    };
    const body = gl.b.map((s, i) => s.map((q, j) => T(q, H ? H.b[i][j] : ZERO)));
    if (joined) {
      const pin = gl.i.map((q, j) => T(q, H.i[j]));
      if (prev.e === 'h' && gl.s === 'o') pin.shift();
      cur.push(...pin, ...body[0]);
    } else {
      if (cur && prev && prev.e === 'l' && prev.letter) tail(cur, r, /[.,…:;!?]/.test(c) ? .35 : 1);
      flush(); cur = [...gl.p.map((q, j) => T(q, H ? H.p[j] : ZERO)), ...body[0]];
    }
    for (let i = 1; i < body.length; i++) { flush(); cur = body[i]; }
    if (W.yo || (c !== 'ё' && c !== 'Ё')) for (let i = 0; i < gl.d.length; i++) later.push(gl.d[i].map((q, j) => T(q, H ? H.d[i][j] : ZERO)));
    if (wrong) { flush(); return; }                          // поверх этой буквы сейчас ляжет правильная
    right = x + gl.w * sx;
    prev = { e: gl.e, right, letter: isL(c), up };
    if (!prev.letter) flush();
  };
  chars.forEach((c, n) => {
    if (o.fix === n) { const p = prev, x0 = x; const w = r.pick([...'аеиоунсткв'].filter(q => q !== c)); place(w, n, true); prev = p; x = x0; if (prev) prev = { ...prev, e: 'n' }; }
    place(c, n, false);
  });
  if (cur && prev && prev.e === 'l' && prev.letter) tail(cur, r, 1);
  flush();
  return { strokes: [...out, ...later], width: right + (prev && prev.e === 'l' && prev.letter ? 20 : 6) };
}
function tail(cur, r, k) {
  const q = cur[cur.length - 1]; if (r.p(.12)) return;
  const L = (r.u(10, 26) + (r.p(.12) ? r.u(8, 26) : 0)) * k;
  cur.push([q[0] + L, q[1] + L * r.u(.5, 1.15), 0]);
}

/* ───────────── опорные точки → движение пера ───────────── */
function trajectory(K, W, r, st) {
  if (K.length === 1) K = [K[0], [K[0][0] + 2, K[0][1] - 2, 0]];
  // центростремительный Катмулл — Ром с переломами, сразу с шагом 2 единицы
  const n = K.length, S = 2, PX = [K[0][0]], PY = [K[0][1]]; let acc = 0, lx = K[0][0], ly = K[0][1];
  const push = (x, y) => {
    let L = Math.sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly));
    while (acc + L >= S) { const t = (S - acc) / L; lx += (x - lx) * t; ly += (y - ly) * t; PX.push(lx); PY.push(ly); L = Math.sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly)); acc = 0; }
    acc += L; lx = x; ly = y;
  };
  for (let i = 0; i < n - 1; i++) {
    const p1 = K[i], p2 = K[i + 1], x1 = p1[0], y1 = p1[1], x2 = p2[0], y2 = p2[1]; let x0, y0, x3, y3;
    if (i > 0 && !p1[2]) { x0 = K[i - 1][0]; y0 = K[i - 1][1]; } else { x0 = 2 * x1 - x2; y0 = 2 * y1 - y2; }
    if (i < n - 2 && !p2[2]) { x3 = K[i + 2][0]; y3 = K[i + 2][1]; } else { x3 = 2 * x2 - x1; y3 = 2 * y2 - y1; }
    const h12 = Math.hypot(x2 - x1, y2 - y1), a = Math.max(1e-3, Math.sqrt(Math.hypot(x1 - x0, y1 - y0))), b = Math.max(1e-3, Math.sqrt(h12)), c = Math.max(1e-3, Math.sqrt(Math.hypot(x3 - x2, y3 - y2)));
    // касательные той же кривой в форме Эрмита
    const mx1 = b * ((x1 - x0) / a - (x2 - x0) / (a + b) + (x2 - x1) / b), my1 = b * ((y1 - y0) / a - (y2 - y0) / (a + b) + (y2 - y1) / b);
    const mx2 = b * ((x2 - x1) / b - (x3 - x1) / (b + c) + (x3 - x2) / c), my2 = b * ((y2 - y1) / b - (y3 - y1) / (b + c) + (y3 - y2) / c);
    const m = Math.max(3, Math.ceil(h12 / 3));
    for (let j = 1; j <= m; j++) {
      const t = j / m, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
      push(h0 * x1 + h1 * mx1 + h2 * x2 + h3 * mx2, h0 * y1 + h1 * my1 + h2 * y2 + h3 * my2);
    }
  }
  PX.push(K[n - 1][0]); PY.push(K[n - 1][1]);
  // инерция руки: чем быстрее пишем, тем сильнее срезаются углы и петли
  const sig = st.line ? st.line : Math.max(1, (4.2 + 5.2 * st.speed) * W.soft * r.u(.8, 1.2) / S);
  const X = smooth(PX, sig), Y = smooth(PY, sig), m = X.length;
  // мелкая дрожь
  let tx = 0, ty = 0; const tr = .10 + .16 * st.mess;
  for (let i = 0; i < m; i++) { tx = tx * .93 + r.n(tr); ty = ty * .93 + r.n(tr); X[i] += tx; Y[i] += ty; }
  // скорость из кривизны (закон 2/3) и нажим
  const V = new Float64Array(m), dir = new Float64Array(m);
  for (let i = 0; i < m; i++) {
    const a = i < 3 ? 0 : i - 3, c = i + 3 > m - 1 ? m - 1 : i + 3, ux = X[i] - X[a], uy = Y[i] - Y[a], vx = X[c] - X[i], vy = Y[c] - Y[i];
    V[i] = 1 / Math.cbrt(.10 + Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)));
    const wx = X[c] - X[a], wy = Y[c] - Y[a]; dir[i] = wy / (Math.sqrt(wx * wx + wy * wy) || 1);
  }
  const Vs = smooth(V, 2.5), Ds = smooth(dir, 4), out = new Array(m); let pr = 0; const base = r.n(.07), sh = m < 14;
  for (let i = 0; i < m; i++) {
    pr = pr * .985 + r.n(.018 + .012 * st.mess);
    const s0 = sh ? 1 : Math.min(1, (i + 1) / 4), s1 = sh ? 1 : Math.min(1, (m - i) / 9);     // касание и отрыв
    out[i] = [X[i], Y[i], sh ? 1.75 : Math.max(.15, (1 + base + pr - .20 * Ds[i]) * (.55 + .45 * s0) * (.35 + .65 * s1)), sh ? .5 : Vs[i]];
  }
  return out;
}
const _kern = new Map();
function smooth(a, sig) {
  const key = Math.round(sig * 40), n = a.length, o = new Float64Array(n); let k = _kern.get(key);
  if (!k) { const g = key / 40, R = Math.ceil(g * 2.6); k = new Float64Array(2 * R + 1); let s = 0; for (let i = -R; i <= R; i++) s += k[i + R] = Math.exp(-i * i / (2 * g * g)); for (let i = 0; i < k.length; i++) k[i] /= s; _kern.set(key, k); }
  const R = (k.length - 1) / 2, e = new Float64Array(n + 2 * R), l = a[0], z = a[n - 1];
  for (let i = 0; i < n; i++) e[i + R] = a[i];
  for (let i = 1; i <= R; i++) { e[R - i] = 2 * l - a[Math.min(n - 1, i)]; e[n - 1 + R + i] = 2 * z - a[Math.max(0, n - 1 - i)]; }
  for (let i = 0; i < n; i++) { let v = 0; for (let j = 0; j <= 2 * R; j++) v += e[i + j] * k[j]; o[i] = v; }
  return o;
}

