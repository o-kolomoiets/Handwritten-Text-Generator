/* ───────────── редактор рисунков: фигуры мышью или пальцем, в тексте — блок «рисунок» ───────────── */
const INKW = { pencil: 'карандашом', blue: 'синим', black: 'чёрным', red: 'красным', green: 'зелёным', violet: 'фиолетовым' };
const POLY = { t3: [[0, 1], [1, 1], [.5, 0]], t3r: [[0, 0], [0, 1], [1, 1]], t4p: [[.25, 0], [1, 0], [.75, 1], [0, 1]], t4t: [[.22, 0], [.78, 0], [1, 1], [0, 1]], t4r: [[.5, 0], [1, .5], [.5, 1], [0, .5]], t6: [[.25, 0], [.75, 0], [1, .5], [.75, 1], [.25, 1], [0, .5]] };
const DTOOLS = [
  ['', [['sel', 'Выбрать'], ['smart', 'Умная линия'], ['pen', 'От руки'], ['текст', 'Надпись']]],
  ['Линии', [['линия', 'Линия'], ['стрелка', 'Стрелка'], ['пунктир', 'Пунктир'], ['размер', 'Размер'], ['дуга', 'Дуга'], ['пружина', 'Пружина'], ['волна', 'Волна'], ['точка', 'Точка']]],
  ['Фигуры', [['прямоугольник', 'Прямоугольник'], ['эллипс', 'Круг, овал'], ['t3', 'Треугольник'], ['t3r', 'Прямоугольный треугольник'], ['t4p', 'Параллелограмм'], ['t4t', 'Трапеция'], ['t4r', 'Ромб'], ['t6', 'Шестиугольник'], ['штриховка', 'Штриховка']]],
  ['Тела', [['куб', 'Куб'], ['параллелепипед', 'Параллелепипед'], ['призма', 'Призма'], ['пирамида', 'Пирамида'], ['тетраэдр', 'Тетраэдр'], ['цилиндр', 'Цилиндр'], ['конус', 'Конус'], ['шар', 'Шар'], ['усечённая пирамида', 'Усечённая пирамида'], ['усечённый конус', 'Усечённый конус']]],
  ['Электрика', Object.keys(PARTS).map(k => [k, k[0].toUpperCase() + k.slice(1)])],
  ['Готовые', Object.keys(DOODLES).map(k => [k, k[0].toUpperCase() + k.slice(1)])]
];
const PTSW = new Set(['линия', 'пунктир', 'стрелка', 'кривая', 'треугольник', 'многоугольник', 'закрасить', 'пружина', 'волна', 'размер', ...Object.keys(PARTS)]), named = w => w === 'размер' || w in PARTS, isPts = e => PTSW.has(e.w) || e.w === 'штриховка' && e.n.length >= 6;
const SOL1 = new Set(['куб', 'тетраэдр', 'октаэдр', 'шар', 'полушар']), SOLN = new Set(['призма', 'пирамида', 'усечённая пирамида']), isSolid = w => SOL1.has(w) || SOLN.has(w) || ['параллелепипед', 'цилиндр', 'конус', 'усечённый конус'].includes(w);
const SOLQ = { 'пирамида': ['высота', 'Показать высоту'], 'цилиндр': ['ось радиус', 'Показать ось и радиус'], 'конус': ['ось радиус', 'Показать высоту и радиус'], 'шар': ['радиус', 'Показать радиус'], 'полушар': ['радиус', 'Показать радиус'] };
const nz = v => String(+v.toFixed(1)), pairsOf = n => { const o = []; for (let i = 0; i + 1 < n.length; i += 2) o.push([n[i], n[i + 1]]); return o; };

// фигура ↔ строка разметки
function elLine(e) {
  if (e.raw) return e.raw; const n = e.n.map(nz), tail = e.ink && e.ink !== 'pencil' ? ' | ' + INKW[e.ink] : ''; let s;
  if (isPts(e)) s = e.w + ' ' + pairsOf(n).map(p => p.join(',')).join(' ') + (named(e.w) && e.s ? ' ' + e.s : ''); else if (e.w === 'текст') s = `текст ${n[0]},${n[1]} ${e.s || '…'}`; else s = `${e.w} ${n[0]},${n[1]}${n.length > 2 ? ' ' + n.slice(2).join(' ') : ''}${e.q ? ' ' + e.q : ''}`;
  return (splitFigs(s).length > 1 ? s.replace(/;/g, ',') : s) + tail;
}
function elOf(L0, def) {
  const [L, ic] = inkTail(L0), w0 = /^\S+/.exec(L)[0].toLowerCase(), rest = L.slice(w0.length), n = numsOf(rest), ink = ic || def || 'pencil', cut = /^ус[еі]ч/.test(w0), sw = cut ? (rest.trim().split(/\s+/)[0] || '').toLowerCase() : w0, S = SOLID.find(d => d[1].test(sw)), D = DRAW.find(d => d[1].test(w0)), Z = Object.keys(DOODLES).find(k => w0.startsWith(k.slice(0, Math.max(3, k.length - 1))));
  try { stmtLines(L, 1, edWriter()); } catch (e) { return { raw: L0 }; }
  if (S) { const w = cut ? (S[0] === 'пирамида' ? 'усечённая пирамида' : 'усечённый конус') : S[0], m = n.slice(2); if (/пирамида/.test(w) && m.length < 3) m.unshift(4); if (w === 'усечённый конус' && m.length > 2) return { raw: L0 }; return { w, n: [n[0], n[1], ...m], ink, q: rest.replace(cut ? /^\s*\S+/ : /^/, '').replace(/-?\d+(?:\.\d+)?/g, ' ').replace(/[,\s]+/g, ' ').trim() }; }
  const pair = () => rest.replace(/^\s*(?:-?[\d.]+\s*,\s*-?[\d.]+\s*){2}/, '').trim(), part = partOf(w0); if (part) return { w: part, n: n.slice(0, 4), ink, s: pair() };
  if (Z && !D) return { w: Z, n: [n[0], n[1], n[2] || 20], ink }; const w = D[0];
  if (w === 'текст') return { w, n: n.slice(0, 2), ink, s: rest.replace(/^\s*-?[\d.]+\s*,\s*-?[\d.]+\s*/, '').replace(/^["«]|["»]$/g, '') }; if (w === 'размер') return { w, n: n.slice(0, 4), ink, s: pair() };
  if (w === 'квадрат') return { w: 'прямоугольник', n: [n[0], n[1], n[2], n[2]], ink }; if (w === 'дуга') return { w, n: [n[0], n[1], n[2], n[3] || 0, n[4] ?? 90], ink }; if (w === 'пружина' || w === 'волна') return n.length > 4 ? { raw: L0 } : { w, n, ink }; return { w, n, ink };
}
function drawParse(src) {
  const o = { E: [], cap: '' }; let def = 'pencil', m;
  for (const L0 of src.split('\n').flatMap(splitFigs)) { const L = L0.trim(); if (!L) continue; if ((m = CAPTION.exec(L))) o.cap = m[1]; else if ((m = /^(?:цвет|колір)\s*:?\s*(\S+)$/i.exec(L))) def = inkByWord(m[1]) || def; else o.E.push(elOf(L, def)); } return o;
}
const drawText = (E, cap) => [...E.map(elLine), ...(cap.trim() ? ['подпись: ' + cap.trim()] : [])].join('\n');

// размеры тела при основании 10 и высоте 10: по ним тело подгоняется под рамку
const _sm = new Map(); function solidK(e) { const k = e.w + (SOLN.has(e.w) ? e.n[2] : ''); if (!_sm.has(k)) { const n = SOL1.has(e.w) ? [10] : e.w === 'параллелепипед' ? [10, 6, 10] : SOLN.has(e.w) ? [e.n[2], 10, 10] : [10, 10], b = linesBox(stmtLines(elLine({ w: e.w, n: [0, 0, ...n] }), 1, edWriter())); _sm.set(k, [(b[2] - b[0]) / 10, (b[3] - b[1]) / 10]); } return _sm.get(k); }
function fitEl(e, x0, y0, x1, y1, fx = 0, fy = 0) { // fx, fy — какой угол стоит на месте: 0 — левый верхний, 1 — правый нижний
  const w = Math.max(2, x1 - x0), h = Math.max(2, y1 - y0);
  if (e.w === 'прямоугольник' || e.w === 'штриховка' && !isPts(e)) e.n = [x0, y0, w, h]; else if (e.w === 'круг' || e.w === 'эллипс') { if (Math.abs(w - h) < 1.3) { e.w = 'круг'; const r = (w + h) / 4; e.n = [x0 + w / 2, y0 + h / 2, r]; } else { e.w = 'эллипс'; e.n = [x0 + w / 2, y0 + h / 2, w / 2, h / 2]; } }
  else if (e.w === 'дуга') { const r = Math.max(w, h); e.n = [fx ? x1 - r : x0, fy ? y1 : y0 + r, r, e.n[3] ?? 0, e.n[4] ?? 90]; }
  else if (isSolid(e.w)) { const [kw, kH] = solidK(e); let a, H; if (SOL1.has(e.w)) { a = Math.min(w / kw, h / kH); H = a * kH; e.n = [0, 0, a]; } else { a = w / kw; const kh = kH - 1; H = Math.max(3, h - kh * a); const m = [a, H]; e.n = [0, 0, ...(e.w === 'параллелепипед' ? [a, a * .6, H] : SOLN.has(e.w) ? [e.n[2], ...m] : m)]; H += kh * a; } const W = a * kw; e.n[0] = fx ? x1 - W : x0; e.n[1] = fy ? y1 : y0 + H; }
  else { const s = Math.max(w, h); e.n = [fx ? x1 - s : x0, fy ? y1 - s : y0, s]; }
}
function moveEl(e, dx, dy, n = e.n) { if (e.raw) return; e.n = n.map((v, i) => isPts(e) || i < 2 ? v + (i % 2 ? dy : dx) : v); }

// что человек хотел начертить: прямая, круг, треугольник, прямоугольник, ломаная
function rdp(P, eps) { if (P.length < 3) return P; const [ax, ay] = P[0], [bx, by] = P[P.length - 1], L = Math.hypot(bx - ax, by - ay); let m = 0, k = 0; for (let i = 1; i < P.length - 1; i++) { const d = L < 1e-6 ? Math.hypot(P[i][0] - ax, P[i][1] - ay) : Math.abs((bx - ax) * (P[i][1] - ay) - (by - ay) * (P[i][0] - ax)) / L; if (d > m) { m = d; k = i; } } return m <= eps ? [P[0], P[P.length - 1]] : [...rdp(P.slice(0, k + 1), eps).slice(0, -1), ...rdp(P.slice(k), eps)]; }
function guessShape(P, snap) {
  let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0, diag = Math.hypot(w, h), gap = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]), flat = Q => Q.flatMap(p => p.map(snap));
  if (diag < 2) return { w: 'точка', n: [xs[0], ys[0]] };
  if (gap > Math.max(4, len * .16)) { const Q = rdp(P, diag * .07); if (Q.length <= 5) return { w: 'линия', n: flat(Q) }; return { w: 'кривая', n: rdp(P, .35).flat() }; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = P.map(([x, y]) => Math.hypot((x - cx) / (w / 2 || 1), (y - cy) / (h / 2 || 1))), m = R.reduce((a, b) => a + b, 0) / R.length, sd = Math.sqrt(R.reduce((a, b) => a + (b - m) ** 2, 0) / R.length);
  // углы замкнутой линии: начинаем с самой дальней от центра точки, чтобы она сама оказалась углом
  let far = 0; R.forEach((v, i) => { if (v > R[far]) far = i; }); const Z = [...P.slice(far), ...P.slice(0, far + 1)], Q = rdp(Z, diag * .085).slice(0, -1);
  if (sd < .085 && m > .85) { const e = { w: 'эллипс', n: [] }, near = Math.abs(w - h) < .2 * Math.max(w, h), a = snap(x0), b = snap(y0), q = near ? Math.max(snap((w + h) / 2), 2.5) : 0; fitEl(e, a, b, a + (q || Math.max(2.5, snap(w))), b + (q || Math.max(2.5, snap(h)))); return e; }
  if (Q.length === 3) return { w: 'треугольник', n: flat(Q) };
  if (Q.length === 4) { const even = Q.every((p, i) => { const q = Q[(i + 1) % 4], dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]); return Math.min(dx, dy) < .22 * Math.max(dx, dy); }); if (even) { const a = snap(x0), b = snap(y0); return { w: 'прямоугольник', n: [a, b, Math.max(2.5, snap(x1) - a), Math.max(2.5, snap(y1) - b)] }; } return { w: 'многоугольник', n: flat(Q) }; }
  if (Q.length < 7 && Q.length > 4) return { w: 'многоугольник', n: flat(Q) }; return { w: 'кривая', n: rdp(P, .35).flat() };
}

const _ico = {}; function toolIcon(t) { // значок рисует сама программа
  if (_ico[t]) return _ico[t]; let e; if (t === 'sel') return _ico[t] = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3l12 10-5.5.8L15.5 20l-2.6 1.2-3-6.4L6 18.500z"/></svg>'; if (t === 'pen') e = { w: 'кривая', n: [0, 14, 5, 3, 9, 12, 14, 2, 18, 11, 24, 5] }; else if (t === 'smart') return _ico[t] = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9c3-7 9-6 9-1s-7 6-9 1" stroke-dasharray="2 2.6"/><circle cx="16.500" cy="16" r="5"/></svg>'; else if (t === 'текст') e = { w: 'текст', n: [0, 0], s: 'Абв' }; else e = drawMake(t, [0, 0], t === 'размер' ? [26, 0] : /волна|пружина/.test(t) ? [28, 0] : t in PARTS ? [16, 0] : [24, 18]); if (t === 'размер') e.s = '5'; if (t === 'точка') return _ico[t] = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.500" fill="currentColor"/></svg>';
  return _ico[t] = svgWrap(stmtLines(elLine({ ...e, ink: 'pencil' }), 5, edWriter()), 1.5, t === 'текст' ? .9 : 2.2).svg.replace(/stroke="#[0-9a-f]+"/gi, 'stroke="currentColor"');
}
function drawMake(t, a, b) {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), w = Math.max(2, x1 - x0), h = Math.max(2, y1 - y0);
  if (POLY[t]) return { w: POLY[t].length === 3 ? 'треугольник' : 'многоугольник', n: POLY[t].flatMap(([x, y]) => [x0 + x * w, y0 + y * h]) }; if (PTSW.has(t)) return { w: t, n: [...a, ...b], s: '' }; if (t === 'точка' || t === 'текст') return { w: t, n: [...a], s: '' };
  const e = { w: t, n: SOLN.has(t) ? [0, 0, t === 'призма' ? 3 : 4] : [] }; if (SOLQ[t] && t === 'пирамида') e.q = 'высота'; fitEl(e, x0, y0, x0 + w, y0 + h, b[0] < a[0] ? 1 : 0, b[1] < a[1] ? 1 : 0); return e;
}

EDS.draw = {
  title: 'Рисунок', fence: 'рисунок',
  open(root, src, changed) {
    const d = drawParse(src); let E = d.E, tool = E.length ? 'sel' : 'линия', sel = -1, ink = 'pencil', snapOn = true, drag = null, undo = [], redo = [], F = [140, 100], uid = 1, W = edWriter();
    for (const e of E) e.id = uid++; { const S = E.flatMap(e => linesE(e)), [a, b, c, f] = linesBox(S); if (S.length) { const dx = a < 0 ? Math.ceil(-a / 5) * 5 : 0, dy = b < 0 ? Math.ceil(-b / 5) * 5 : 0; if ((dx || dy) && E.every(e => !e.raw)) for (const e of E) moveEl(e, dx, dy); F = [Math.max(140, Math.ceil((c + dx) / 10) * 10 + 5), Math.max(100, Math.ceil((f + dy) / 10) * 10 + 5)]; } }
    root.innerHTML = `<div class="dr"><div class="pal" role="toolbar" aria-label="Чем рисовать">${DTOOLS.map(([g, L]) => `${g ? `<h3>${g}</h3>` : ''}<div>${L.map(([k, n]) => `<button type="button" data-w="${k}" title="${n}" aria-label="${n}">${toolIcon(k)}</button>`).join('')}</div>`).join('')}</div>
      <div class="stg"><svg id="dS" viewBox="0 0 ${F[0]} ${F[1]}" style="aspect-ratio:${F[0]}/${F[1]}" tabindex="0" role="application" aria-label="Поле рисунка, клетка 5 миллиметров"><defs><pattern id="dG" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#a9c3e6" stroke-width=".14"/></pattern></defs><rect width="100%" height="100%" fill="#fdfcf7"/><rect width="100%" height="100%" fill="url(#dG)"/><g id="dE" fill="none" stroke-linecap="round" stroke-linejoin="round"></g><g id="dH"></g></svg>
      <div class="prop"><div class="inks" role="group" aria-label="Чем начерчено">${Object.keys(INKW).map(k => `<button type="button" data-i="${k}" title="${INKW[k]}" aria-label="${INKW[k]}" style="--c:${HEX[k]}"></button>`).join('')}</div><span id="dP"></span><span class="sp"></span><button type="button" class="btn" id="dU" title="Отменить, Ctrl+Z" aria-label="Отменить">↶</button><button type="button" class="btn" id="dR" title="Вернуть, Ctrl+Y" aria-label="Вернуть">↷</button></div>
      <div class="prop"><label class="ck"><input type="checkbox" id="dN" checked>По клеткам</label><input class="txt" id="dC" placeholder="Подпись под рисунком" aria-label="Подпись под рисунком" maxlength="120" value="${esc(d.cap)}"></div></div></div>`;
    const q = s => root.querySelector(s), svg = q('#dS'), G = q('#dE'), H = q('#dH'), say = t => edSay(t);
    function linesE(e) { const L = elLine(e); if (e._l !== L) { e._l = L; try { e._s = stmtLines(L, e.id || 1, W, S.ink); } catch (x) { e._s = []; } e._b = linesBox(e._s); } return e._s; }
    const mm = () => F[0] / svg.getBoundingClientRect().width, at = ev => { const b = svg.getBoundingClientRect(); return [(ev.clientX - b.left) / b.width * F[0], (ev.clientY - b.top) / b.height * F[1]]; }, g5 = v => snapOn ? Math.round(v / 2.5) * 2.5 : Math.round(v * 10) / 10;
    // к вершинам других фигур прилипаем раньше, чем к клетке
    const snap = (p, skip) => { if (snapOn) { let best = Math.min(2.4, mm() * 14), o = null; E.forEach((e, i) => { if (i === skip || e.raw || !isPts(e) || e.w === 'кривая') return; for (const v of pairsOf(e.n)) { const d = Math.hypot(v[0] - p[0], v[1] - p[1]); if (d < best) { best = d; o = v; } } }); if (o) return [...o]; } return [g5(p[0]), g5(p[1])]; };
    const save = () => { undo.push(JSON.stringify(E.map(pure))); if (undo.length > 200) undo.shift(); redo = []; }, pure = e => { const { _l, _s, _b, ...o } = e; return o; }, back = (a, b) => { if (!a.length) return; b.push(JSON.stringify(E.map(pure))); E = JSON.parse(a.pop()); sel = -1; all(); };
    const kids = e => { const n = e.n; if (!isPts(e)) return e.w === 'дуга' ? [[n[0] + Math.cos(n[3] * Math.PI / 180) * n[2], n[1] - Math.sin(n[3] * Math.PI / 180) * n[2], 'a', 0], [n[0] + Math.cos(n[4] * Math.PI / 180) * n[2], n[1] - Math.sin(n[4] * Math.PI / 180) * n[2], 'a', 1]] : e.w === 'текст' || e.w === 'точка' ? [] : box4(e._b);
      const P = pairsOf(n); if (P.length > 14) return box4(e._b); const o = P.map((p, i) => [...p, 'v', i]), ring = /угольник|закрасить|штриховка/.test(e.w); if (!/пружина|волна/.test(e.w) && !named(e.w)) for (let i = 0; i < P.length - (ring ? 0 : 1); i++) { const a = P[i], b = P[(i + 1) % P.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 9) o.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 'm', i]); } return o; }, box4 = b => [[b[0], b[1], 'c', 0], [b[2], b[1], 'c', 1], [b[2], b[3], 'c', 2], [b[0], b[3], 'c', 3]];
    const one = i => { const e = E[i]; let g = G.children[i]; if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); G.append(g); } linesE(e); if (g._l !== e._l + e.id) { g._l = e._l + e.id; g.innerHTML = linesSvg(e._s); } };
    function over() { const e = E[sel]; if (!e) { H.innerHTML = ''; return; } linesE(e); const k = mm(), b = e._b, p = 5 * k; H.innerHTML = `<rect x="${b[0] - p}" y="${b[1] - p}" width="${b[2] - b[0] + 2 * p}" height="${b[3] - b[1] + 2 * p}" rx="${4 * k}" fill="none" stroke="#2b47a8" stroke-width="${1.2 * k}" stroke-dasharray="${5 * k} ${4 * k}"/>` + (e.raw ? '' : kids(e).map(([x, y, t]) => `<circle cx="${x}" cy="${y}" r="${(t === 'm' ? 4 : 6.5) * k}" fill="${t === 'm' ? '#9db0ee' : '#fff'}" stroke="#2b47a8" stroke-width="${1.8 * k}"/>`).join('')); }
    let shown = null; function props() {
      const e = E[sel]; for (const b of root.querySelectorAll('[data-i]')) b.setAttribute('aria-pressed', b.dataset.i === (e && !e.raw ? e.ink || 'pencil' : ink)); for (const b of root.querySelectorAll('[data-w]')) b.setAttribute('aria-pressed', b.dataset.w === tool); q('#dU').disabled = !undo.length; q('#dR').disabled = !redo.length; svg.style.cursor = tool === 'sel' ? 'default' : 'crosshair';
      const key = e ? e.id + e.w : ''; if (key === shown) return; shown = key; const Q = e && SOLQ[e.w]; q('#dP').innerHTML = !e ? '' : (e.w === 'текст' || named(e.w) ? `<input class="txt" id="dT" aria-label="Надпись" placeholder="${e.w === 'текст' ? 'Надпись, формулы в $…$' : e.w === 'размер' ? 'Длина или буква' : 'Обозначение, например R1 4 Ом'}" maxlength="120" value="${esc(e.s || '')}">` : '') + (SOLN.has(e.w) ? `<label class="ck">Углов в основании <select id="dV">${[3, 4, 5, 6, 8].map(v => `<option${v === Math.round(e.n[2]) ? ' selected' : ''}>${v}</option>`).join('')}</select></label>` : '') + (Q ? `<label class="ck"><input type="checkbox" id="dQ"${e.q ? ' checked' : ''}>${Q[1]}</label>` : '') + '<button type="button" class="btn" id="dD" title="Ctrl+D">Копия</button><button type="button" class="btn" id="dX" title="Delete">Удалить</button>';
      if (q('#dT')) { let first = true; q('#dT').oninput = ev => { if (first) { save(); first = false; } e.s = ev.target.value; one(sel); over(); changed(); }; q('#dT').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); svg.focus(); } }; }
      if (q('#dV')) q('#dV').onchange = ev => { save(); e.n[2] = +ev.target.value; one(sel); over(); changed(); }; if (q('#dQ')) q('#dQ').onchange = ev => { save(); e.q = ev.target.checked ? Q[0] : ''; one(sel); over(); changed(); }; if (e) { q('#dD').onclick = copy; q('#dX').onclick = del; }
    }
    function all() { while (G.children.length > E.length) G.lastChild.remove(); E.forEach((_, i) => one(i)); over(); props(); changed(); say(E.length ? tool === 'sel' ? sel < 0 ? 'Нажмите на фигуру, чтобы сдвинуть её или изменить.' : 'Тяните фигуру целиком или за кружки.' : hint() : 'Выберите фигуру и проведите по полю.'); }
    const hint = () => tool === 'smart' ? 'Начертите круг, прямую, треугольник или прямоугольник: программа выровняет.' : tool === 'pen' ? 'Рисуйте как карандашом по бумаге.' : tool === 'текст' ? 'Нажмите туда, где начнётся надпись.' : tool === 'точка' ? 'Нажмите, где поставить точку.' : 'Проведите по полю, чтобы задать размер.';
    const del = () => { if (sel < 0) return; save(); E.splice(sel, 1); sel = -1; [...G.children].forEach(g => g._l = ''); all(); svg.focus(); }, copy = () => { const e = E[sel]; if (!e || e.raw) return; save(); const c = JSON.parse(JSON.stringify(pure(e))); c.id = Math.max(0, ...E.map(q => q.id)) + 1; moveEl(c, 5, 5); E.push(c); sel = E.length - 1; all(); };
    const hit = p => { const R = Math.max(1.6, mm() * 11); let in1 = -1; for (let i = E.length - 1; i >= 0; i--) { linesE(E[i]); const b = E[i]._b; if (p[0] < b[0] - R || p[0] > b[2] + R || p[1] < b[1] - R || p[1] > b[3] + R) continue; for (const s of E[i]._s) for (let j = 1; j < s.p.length; j++) { const [ax, ay] = s.p[j - 1], [bx, by] = s.p[j], L = (bx - ax) ** 2 + (by - ay) ** 2, t = L ? Math.max(0, Math.min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / L)) : 0; if (Math.hypot(ax + (bx - ax) * t - p[0], ay + (by - ay) * t - p[1]) < R) return i; } if (in1 < 0 && p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]) in1 = i; } return in1; };
    const nid = () => Math.max(0, ...E.map(q => q.id)) + 1;
    svg.onpointerdown = ev => {
      if (ev.button || drag) return; ev.preventDefault(); svg.focus({ preventScroll: true }); try { svg.setPointerCapture(ev.pointerId); } catch (x) {} const p = at(ev), k = mm() * (ev.pointerType === 'mouse' ? 11 : 22);
      if (sel >= 0 && !E[sel].raw) { const h = kids(E[sel]).filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < k).sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]))[0]; if (h) { save(); const e = E[sel]; if (h[2] === 'm') { e.n.splice(h[3] * 2 + 2, 0, h[0], h[1]); if (e.w === 'треугольник') e.w = 'многоугольник'; h[2] = 'v'; h[3]++; shown = null; } drag = { t: h[2], i: h[3], b: [...e._b], n: [...e.n] }; return; } }
      if (tool === 'sel') { sel = hit(p); if (sel >= 0 && !E[sel].raw) drag = { t: 'move', p, n: [...E[sel].n], saved: false }; over(); props(); all(); return; }
      sel = -1; over(); if (tool === 'pen' || tool === 'smart') { drag = { t: 'pen', P: [p] }; save(); H.innerHTML = `<path fill="none" stroke="${HEX[ink]}" stroke-width=".5" stroke-linecap="round" stroke-linejoin="round" d=""/>`; return; }
      if (tool === 'текст' || tool === 'точка') { save(); E.push({ ...drawMake(tool, tool === 'точка' ? snap(p) : p, p), ink, id: nid() }); sel = E.length - 1; const t = tool; if (t === 'текст') tool = 'sel'; all(); if (t === 'текст') { drag = null; setTimeout(() => q('#dT')?.focus()); } return; }
      save(); drag = { t: 'new', a: snap(p), p, k: tool, id: nid() };
    };
    svg.onpointermove = ev => {
      if (!drag) return; const p = at(ev);
      if (drag.t === 'pen') { for (const c of ev.getCoalescedEvents?.() || [ev]) { const z = at(c), l = drag.P[drag.P.length - 1]; if (Math.hypot(z[0] - l[0], z[1] - l[1]) > .25) drag.P.push(z); } H.firstChild.setAttribute('d', 'M' + drag.P.map(v => v[0].toFixed(1) + ' ' + v[1].toFixed(1)).join('L')); return; }
      if (drag.t === 'new') { let b = snap(p); const a = drag.a; if (!drag.on && Math.hypot(p[0] - drag.p[0], p[1] - drag.p[1]) < 1.5) return; if (ev.shiftKey) b = square(a, b, drag.k); const e = { ...drawMake(drag.k, a, b), ink, id: drag.id }; if (!drag.on) { drag.on = true; E.push(e); } else E[E.length - 1] = e; one(E.length - 1); return; }
      const e = E[sel]; if (!e) return; if (drag.t === 'move') { let dx = p[0] - drag.p[0], dy = p[1] - drag.p[1]; if (!drag.saved && Math.hypot(dx, dy) < mm() * 4) return; if (!drag.saved) { save(); drag.saved = true; } if (snapOn && e.w !== 'кривая' && e.w !== 'текст') { dx = g5(drag.n[0] + dx) - drag.n[0]; dy = g5(drag.n[1] + dy) - drag.n[1]; } moveEl(e, dx, dy, drag.n); }
      else if (drag.t === 'v') { const v = snap(p, sel), n = [...drag.n]; n[drag.i * 2] = v[0]; n[drag.i * 2 + 1] = v[1]; e.n = n; }
      else if (drag.t === 'a') { const n = [...drag.n], an = Math.round(Math.atan2(n[1] - p[1], p[0] - n[0]) * 180 / Math.PI / (snapOn ? 5 : 1)) * (snapOn ? 5 : 1); n[3 + drag.i] = an; if (n[4] <= n[3]) drag.i ? n[4] += 360 : n[3] -= 360; if (n[4] - n[3] > 360) drag.i ? n[4] -= 360 : n[3] += 360; const r = Math.hypot(p[0] - n[0], p[1] - n[1]); n[2] = Math.max(1, g5(r)); e.n = n; }
      else { const v = [g5(p[0]), g5(p[1])], b = drag.b, L = drag.i === 0 || drag.i === 3, T = drag.i < 2, x0 = L ? Math.min(v[0], b[2] - 2) : b[0], x1 = L ? b[2] : Math.max(v[0], b[0] + 2), y0 = T ? Math.min(v[1], b[3] - 2) : b[1], y1 = T ? b[3] : Math.max(v[1], b[1] + 2);
        if (isPts(e)) { const sx = (x1 - x0) / (b[2] - b[0] || 1), sy = (y1 - y0) / (b[3] - b[1] || 1); e.n = drag.n.map((z, i) => i % 2 ? y0 + (z - b[1]) * sy : x0 + (z - b[0]) * sx); } else { const s = snapOn && !/^(круг|эллипс)$/.test(e.w) ? 1 : 1; fitEl(e, x0 * s, y0, x1, y1, L ? 1 : 0, T ? 1 : 0); } }
      one(sel); over();
    };
    const square = (a, b, k) => { const dx = b[0] - a[0], dy = b[1] - a[1]; if (PTSW.has(k)) { const L = Math.hypot(dx, dy), t = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * Math.PI / 12; return [a[0] + Math.cos(t) * L, a[1] + Math.sin(t) * L]; } const m = Math.max(Math.abs(dx), Math.abs(dy)); return [a[0] + Math.sign(dx || 1) * m, a[1] + Math.sign(dy || 1) * m]; };
    svg.onpointerup = svg.onpointercancel = ev => {
      if (!drag) return; const D = drag; drag = null;
      if (D.t === 'pen') { if (D.P.length < 3) { undo.pop(); H.innerHTML = ''; all(); return; } const e = tool === 'smart' ? guessShape(D.P, g5) : { w: 'кривая', n: rdp(D.P, .3).flat() }; if (isPts(e) && e.n.length < 4) { undo.pop(); H.innerHTML = ''; return; } E.push({ ...e, ink, id: nid() }); H.innerHTML = ''; if (tool === 'smart') sel = E.length - 1; all(); return; }
      if (D.t === 'new') { if (!D.on) { const [x, y] = D.a, line = PTSW.has(D.k); E.push({ ...drawMake(D.k, line ? [x, y] : [x - 10, y - 10], line ? [x + 25, y] : [x + 10, y + 10]), ink, id: D.id }); } tool = 'sel'; sel = E.length - 1; all(); if (named(E[sel].w)) q('#dT')?.focus(); return; }
      all();
    };
    svg.ondblclick = ev => { const i = hit(at(ev)); if (i >= 0 && E[i].w === 'текст') { sel = i; all(); q('#dT')?.focus(); } };
    root.onclick = ev => { const b = ev.target.closest('[data-w],[data-i]'); if (!b) return; if (b.dataset.w) { tool = b.dataset.w; sel = -1; } else { ink = b.dataset.i; if (E[sel] && !E[sel].raw) { save(); E[sel].ink = ink; one(sel); } } all(); };
    q('#dU').onclick = () => back(undo, redo); q('#dR').onclick = () => back(redo, undo); q('#dN').onchange = e => { snapOn = e.target.checked; }; q('#dC').oninput = () => changed();
    all(); const ro = new ResizeObserver(() => over()); ro.observe(svg);
    return {
      get: () => drawText(E.filter(e => e.raw || e.w !== 'текст' || (e.s || '').trim()), q('#dC').value), empty: () => !E.length, close: () => ro.disconnect(), focus: () => svg.focus(),
      esc: () => { if (sel >= 0 || tool !== 'sel') { sel = -1; tool = 'sel'; all(); return true; } return false; },
      key: e => { if (/INPUT|SELECT/.test(e.target.tagName)) return; const K = e.key, c = e.ctrlKey || e.metaKey; if (c && /^[zя]$/i.test(K)) { e.shiftKey ? back(redo, undo) : back(undo, redo); } else if (c && /^[yн]$/i.test(K)) back(redo, undo); else if (c && /^[dв]$/i.test(K)) copy(); else if ((K === 'Delete' || K === 'Backspace') && sel >= 0) del(); else if (/^Arrow/.test(K) && sel >= 0 && !E[sel].raw) { save(); const s = snapOn && !e.shiftKey ? 2.5 : .5; moveEl(E[sel], K === 'ArrowLeft' ? -s : K === 'ArrowRight' ? s : 0, K === 'ArrowUp' ? -s : K === 'ArrowDown' ? s : 0); all(); } else return; e.preventDefault(); }
    };
  }
};
