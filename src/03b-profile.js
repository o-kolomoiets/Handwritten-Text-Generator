/* ───────────── свой почерк ─────────────
   Профиль: { id, rev, name, letters: { 'а': [ вариант, … ], 'ст': [ … ] } }. Ключ — буква или сочетание до трёх букв, написанных слитно.
   Вариант — штрихи. Штрих — [x, y, x, y, …] или { p: [x, y, …], f: [нажим 0…100, …] }, если писали стилусом.
   Координаты уже в единицах глифа: 0 — нижняя линия, 100 — верх строчной буквы. */
const OVALS = 'аосдфбеєabcdeogq0689', LOWS = 'лмя', STEMS = 'абгдийлмнпртуфцчшщыьъіbdfhijklmnpqrtu'; // STEMS — буквы с палочкой, по ним виден наклон
const inkPts = s => { const q = Array.isArray(s) ? s : s.p, f = Array.isArray(s) ? null : s.f, o = []; for (let i = 0; i + 1 < q.length; i += 2) o.push(f ? [q[i], q[i + 1], f[i >> 1]] : [q[i], q[i + 1]]); return o; };
function simplify(p, eps) { // Рамер — Дуглас — Пекер: оставляем точки, без которых ломается форма или нажим
  if (p.length < 3) return p.slice(); const [a, b] = [p[0], p[p.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = L < eps * .45 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L, z = p[i][2] === undefined ? 0 : Math.abs(p[i][2] - a[2] - (b[2] - a[2]) * i / (p.length - 1)) * .14; if (Math.max(d, z) > m) { m = Math.max(d, z); k = i; } }
  return m > eps ? [...simplify(p.slice(0, k + 1), eps).slice(0, -1), ...simplify(p.slice(k), eps)] : [a, b];
}
// третье число опорной точки: 1 — перелом; сверх того, по два на процент, — записанный нажим стилуса
const packPress = f => f === undefined ? 0 : 2 * Math.max(1, Math.min(200, Math.round(f)));
function glyphFromInk(c, ink, k0 = 1, tan = 0) { // k0 — подгонка размера, tan — наклон, который пока снимаем: его вернёт вёрстка
  const S = ink.map(s => { const p = []; for (const q of inkPts(s).map(q => [q[0] - q[1] * tan, q[1], q[2]])) if (!p.length || Math.hypot(q[0] - p[p.length - 1][0], q[1] - p[p.length - 1][1]) > 1.2) p.push(q); return p; }).filter(p => p.length);
  if (!S.length) return null; let x0 = 1e9, x1 = -1e9, fs = 0, fn = 0; for (const s of S) for (const p of s) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); if (p[2] !== undefined) { fs += p[2]; fn++; } } const fm = fn ? Math.max(5, fs / fn) : 0; x1 = x0 + (x1 - x0) * k0;
  const pt = q => [(q[0] - x0) * k0, q[1] * k0, packPress(q[2] === undefined || !fm ? undefined : q[2] / fm * 100)];
  const B = S.map(p => { if (p.length < 3) return p.map(pt); const k = simplify(p, 2.2 / k0).map(pt);
    for (let i = 1; i < k.length - 1; i++) { const a = [k[i][0] - k[i - 1][0], k[i][1] - k[i - 1][1]], b = [k[i + 1][0] - k[i][0], k[i + 1][1] - k[i][1]], cs = (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(...a) * Math.hypot(...b)) || 1); if (cs < -.35) k[i][2] |= 1; } return k; });
  // точки и чёрточки над буквой дописываются после слова; тело — всё остальное
  const small = s => { let a = 1e9, b = -1e9, l = 1e9; for (const p of s) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); l = Math.min(l, p[1]); } return l > 104 && b - a < 46; };
  const body = B.filter((s, i) => i === 0 || !small(s)), d = B.filter((s, i) => i > 0 && small(s)), last = body[body.length - 1], first = body[0], e = last[last.length - 1], f = first[0], C = [...c], c0 = C[0], c1 = C[C.length - 1];
  const lower = c1 === c1.toLowerCase(), wide = (x1 - x0) / C.length, end = !lower || last.length < 3 ? 'n' : e[1] < 46 && e[0] > x1 - x0 - wide * .45 ? 'l' : e[1] > 58 && e[0] > x1 - x0 - wide * .5 ? 'h' : 'n';
  const start = OVALS.includes(c0) ? 'o' : f[1] < 34 || LOWS.includes(c0) ? 'l' : f[1] > 72 ? 't' : 'm';
  return { s: start, e: end, o: end === 'l' && last.length > 1 ? [[e[0] + 14, Math.max(e[1] + 8, 20), 0]] : [], w: (x1 - x0) - (end === 'l' ? Math.min(12, wide * .15) : 0), b: body, d, p: [], i: [], k: 1, own: 1 };
}

/* ── меры букв: на них держатся подгонка размера и подсказки ── */
const _face = new Map(); let _faceG = null;
// каким бывает верх и низ этой буквы у готовых стилей
function faceOf(c) {
  if (_face.has(c)) return _face.get(c); if (!_faceG) _faceG = Object.keys(STYLES).map(id => makeWriter(7, { style: id })); const o = [];
  for (const W of _faceG) for (const T of [W.G, W.P]) for (const g of T[c] || []) { let a = 1e9, b = -1e9, l = 1e9, r = -1e9; for (const s of [...g.b, ...g.d]) for (const p of s) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); l = Math.min(l, p[0]); r = Math.max(r, p[0]); } o.push([a, b, r - l]); }
  _face.set(c, o.length ? o : null); return _face.get(c);
}
const isMid = c => { const F = faceOf(c); return !!F && isL(c) && c === c.toLowerCase() && F.every(([a, b]) => a > -14 && b < 116 && b > 84); };
const median = a => { const s = [...a].sort((p, q) => p - q), n = s.length; return n ? n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2 : 0; };
function inkBox(v) { let l = 1e9, b = 1e9, r = -1e9, t = -1e9; for (const s of v) for (const p of inkPts(s)) { l = Math.min(l, p[0]); r = Math.max(r, p[0]); b = Math.min(b, p[1]); t = Math.max(t, p[1]); } return { l, b, r, t }; }
// кто пишет заметно мельче или крупнее линеек, тому буквы подгоняются все сразу
function profileScale(profile) { const h = []; for (const c in profile.letters) if (isMid(c)) for (const v of profile.letters[c]) h.push(inkBox(v).t); if (h.length < 3) return 1; const m = median(h); return m > 88 && m < 114 ? 1 : Math.max(.55, Math.min(1.8, 100 / Math.max(20, m))); }
// наклон штриха и всего почерка, градусы; считаем только по длинным вертикальным частям
function inkSlant(S) { let x = 0, y = 0; for (const s of S) for (let j = 1; j < s.length; j++) { const dx = s[j][0] - s[j - 1][0], dy = s[j][1] - s[j - 1][1], d = Math.hypot(dx, dy); if (Math.abs(dy) > Math.abs(dx) * 1.1) { x += dx * Math.sign(dy) * d; y += Math.abs(dy) * d; } } return y > 60 ? Math.atan2(x, y) * 180 / Math.PI : null; }
function profileSlant(profile) { const a = []; for (const c in profile.letters) if ([...c].every(q => STEMS.includes(q.toLowerCase()))) for (const v of profile.letters[c]) { const s = inkSlant(v.map(inkPts)); if (s !== null) a.push(s); } return a.length < 3 ? 0 : Math.max(-30, Math.min(45, median(a))); }
function profileGlyphs(profile) {
  const o = {}; if (!profile || !profile.letters) return o; const k = profileScale(profile), slant = profileSlant(profile), tan = Math.tan(slant * Math.PI / 180); o.slant = slant; // недостающие буквы из готового стиля получат тот же наклон
  for (const c in profile.letters) { const v = profile.letters[c].map(q => glyphFromInk(c, q, k, tan)).filter(Boolean); if (v.length) { o[c] = v; if ([...c].length > 1) o.pairs = 1; } } return o;
}
// слово → буквы и записанные вместе сочетания. Единственный вариант пары иногда уступает отдельным буквам, чтобы не повторяться
function unitsOf(C, W, r, solo) {
  if (solo || !W.own || !W.own.pairs || W.hand !== 'mine') return C; const o = [];
  for (let i = 0; i < C.length;) { let k = 1; for (const n of [3, 2]) if (i + n <= C.length) { const V = W.own[C.slice(i, i + n).join('')]; if (V && r.p(V.length > 1 ? .95 : .75)) { k = n; break; } } o.push(C.slice(i, i + k).join('')); i += k; } return o;
}

/* ── смешать два почерка: каждая буква целиком достаётся одному из двоих, заглавная — тому же, что строчная.
   B = null — вторым берётся готовый стиль. k — доля второго. Наклон и размер у чужих букв становятся такими же, как у своих ── */
function mixProfiles(A, B, k, seed = 1) {
  const a = A.letters, b = B ? B.letters : null, side = c => { const t = rng(hash('mix' + seed + c.toLowerCase()))() < k; return t ? b && !b[c] ? 0 : 1 : a[c] || !b ? 0 : 1; }, L = {}, who = {}, z = b ? profileScale(B) / profileScale(A) : 1, sh = b && profileSlant(A) ? Math.tan(profileSlant(A) * Math.PI / 180) - Math.tan(profileSlant(B) * Math.PI / 180) : 0;
  const move = s => { const p = Array.isArray(s) ? s : s.p, o = []; for (let i = 0; i + 1 < p.length; i += 2) o.push((p[i] + p[i + 1] * sh) * z, p[i + 1] * z); return Array.isArray(s) ? o : { p: o, f: s.f }; };
  for (const c of new Set([...Object.keys(a), ...Object.keys(b || {})])) { const C = [...c], s = C.map(side); if (s.every(v => v === s[0])) { const P = s[0] ? b : a; if (P && P[c]) { L[c] = s[0] ? P[c].map(v => v.map(move)) : P[c]; who[c] = s[0]; } } }
  return { id: `${A.id}+${B ? B.id : ''}@${k}.${seed}`, rev: `${A.rev}.${B ? B.rev : 0}`, letters: L, who };
}

// точки штриха через равные промежутки
function evenly(s, step) { const o = [s[0]]; let acc = 0, a = s[0]; for (let i = 1; i < s.length; i++) { let b = s[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc + d >= step && d > 0) { const t = (step - acc) / d; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; o.push(a); d = Math.hypot(b[0] - a[0], b[1] - a[1]); acc = 0; } acc += d; a = b; } return o; }
/* ── проверка: какие буквы переписать и почему. Самое заметное — первым ── */
function profileCheck(profile) {
  const out = [], L = profile.letters, k = profileScale(profile), all = []; const say = (c, v, why, w) => out.push({ c, v, why, w });
  for (const c in L) L[c].forEach((v, i) => { const B = inkBox(v), S = v.map(inkPts); let len = 0, sm = 0; for (const s of S) { for (let j = 1; j < s.length; j++) len += Math.hypot(s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1]);
      const e = evenly(s, 3); if (e.length > 16) { let px = null, l = 0, l2 = 0; for (let j = 2; j < e.length - 2; j++) { let X = 0, Y = 0; for (let q = -2; q <= 2; q++) { X += e[j + q][0] / 5; Y += e[j + q][1] / 5; } if (px) { l += Math.hypot(X - px[0], Y - px[1]); l2 += Math.hypot(e[j][0] - e[j - 1][0], e[j][1] - e[j - 1][1]); } px = [X, Y]; } sm = Math.max(sm, l > 30 ? l2 / l : 0); } }
    all.push({ c, i, B, S, len, slant: [...c].every(q => STEMS.includes(q)) ? inkSlant(S) : null, shake: sm, one: [...c].length === 1 }); });
  if (!all.length) return out; const mid = median(all.filter(q => q.slant !== null && q.len > 120).map(q => q.slant)), wk = median(all.filter(q => q.one && faceOf(q.c)).map(q => (q.B.r - q.B.l) * k / Math.max(12, median(faceOf(q.c).map(f => f[2])))));
  for (const q of all) {
    const { c, i, B } = q, F = q.one ? faceOf(c) : null; let w0 = out.length;
    if (F) { const t = B.t * k, b = B.b * k, m = isMid(c), tol = m ? 24 : 42, dt = Math.min(...F.map(f => Math.abs(t - f[1]))), db = Math.min(...F.map(f => Math.abs(b - f[0]))), tt = median(F.map(f => f[1])), bb = median(F.map(f => f[0]));
      if (db > tol * .9) say(c, i, b > bb ? 'висит над строкой' : 'уезжает под строку', 2 + db / 20); else if (dt > tol) say(c, i, t > tt ? 'выше остальных букв' : 'ниже остальных букв', 2 + dt / 20);
      else if (m && all.length > 6) { const e = (B.r - B.l) * k / Math.max(12, median(F.map(f => f[2]))) / (wk || 1); if (e > 1.75) say(c, i, 'шире остальных', 1 + e); else if (e < .5) say(c, i, 'уже остальных', 2); } }
    if (out.length === w0 && q.slant !== null && q.len > 120 && all.length > 5 && Math.abs(q.slant - mid) > 15) say(c, i, q.slant > mid ? 'наклонена вправо сильнее других' : 'наклонена не так, как другие', 1 + Math.abs(q.slant - mid) / 15);
    if (out.length === w0 && q.shake > 1.16) say(c, i, 'линия дрожит: пишите быстрее, одним движением', 1 + (q.shake - 1) * 5);
    if (out.length === w0 && q.one && isL(c) && q.S.length > 5) say(c, i, 'слишком много отрывов', 1.2);
  }
  // вариант, не похожий на остальные такие же буквы
  const pts = S => { const o = []; for (const s of S) for (let j = 1; j < s.length; j++) { const d = Math.hypot(s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1]), n = Math.max(1, Math.round(d / 6)); for (let q = 0; q < n; q++) o.push([s[j - 1][0] + (s[j][0] - s[j - 1][0]) * q / n, s[j - 1][1] + (s[j][1] - s[j - 1][1]) * q / n]); } let a = 0, b = 0; for (const p of o) { a += p[0]; b += p[1]; } a /= o.length || 1; b /= o.length || 1; return o.map(p => [p[0] - a, p[1] - b]); }, one = (P, Q) => { let s = 0; for (const p of P) { let m = 1e9; for (const q of Q) m = Math.min(m, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2); s += Math.sqrt(m); } return s / (P.length || 1); };
  for (const c in L) if (L[c].length > 2) { const P = L[c].map(v => pts(v.map(inkPts))), D = P.map((p, i) => median(P.filter((_, j) => j !== i).map(q => (one(p, q) + one(q, p)) / 2))), m = median(D), i = D.indexOf(Math.max(...D)); if (D[i] > 9 && D[i] > m * 1.8 && !out.some(q => q.c === c && q.v === i)) say(c, i, 'не похожа на остальные варианты', 1.5 + D[i] / 20); }
  return out.sort((p, q) => q.w - p.w);
}
// чего из текста в почерке нет: [знак, сколько раз], самое частое — первым; и какая доля букв уже своя
function profileMiss(profile, text) {
  const n = new Map(); let all = 0, have = 0; for (const c of text.replace(/```[\s\S]*?```|\$[^$]*\$/g, ' ')) { if (!/[\p{L}\d]/u.test(c)) continue; all++; if (profile && profile.letters[c]) have++; else n.set(c, (n.get(c) || 0) + 1); } return { miss: [...n].sort((a, b) => b[1] - a[1]), have: all ? have / all : 0 };
}
// чужой файл проверяем до последнего числа
function checkProfile(p, id) {
  if (!p || typeof p !== 'object' || !p.letters || typeof p.letters !== 'object') return null; const L = {}, num = (a, m) => Array.isArray(a) && a.length < 4000 && a.every(z => Number.isFinite(z) && Math.abs(z) < m), ok = s => Array.isArray(s) ? s.length > 1 && num(s, 2000) : !!s && typeof s === 'object' && num(s.p, 2000) && s.p.length > 1 && num(s.f, 201) && s.f.length === s.p.length >> 1; let n = 0;
  for (const c in p.letters) { const C = [...c]; if (!C.length || C.length > 3 || C.length > 1 && !C.every(isL) || /[\s\\{}^_]/.test(c) || !Array.isArray(p.letters[c])) continue; const v = p.letters[c].filter(q => Array.isArray(q) && q.length && q.length < 12 && q.every(ok)).slice(0, 5).map(q => q.map(s => Array.isArray(s) ? s : { p: s.p, f: s.f })); if (v.length) { L[c] = v; n++; } }
  return n ? { id: String(p.id || id || 'p' + hash(JSON.stringify(L))).slice(0, 40), rev: +p.rev || 1, name: String(p.name || '').slice(0, 60), letters: L } : null;
}
