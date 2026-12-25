/* ───────────── электрические схемы: детали для рисунка и блок «цепь», который расставляет их сам ───────────── */
const PARTS = { 'резистор': /^(резист|опор$|резистор)/, 'реостат': /^реостат/, 'лампа': /^(ламп(?!оч)|lamp)/, 'батарея': /^(батар|элемент|гальван|акк?умул|battery)/, 'источник': /^(источ|джерел|генерат|эдс)/, 'ключ': /^(ключ|вимик|выключ|switch)/, 'амперметр': /^(ампер)/, 'вольтметр': /^(вольтм)/, 'конденсатор': /^(конденс|capac)/, 'катушка': /^(катуш|котуш|индукт|дроссел)/, 'диод': /^(диод|діод|diode)/, 'светодиод': /^(светод|світлод|led)/, 'предохранитель': /^(предохр|запоб)/, 'двигатель': /^(двигат|двигун|мотор)/, 'звонок': /^(звон|дзвін)/, 'клемма': /^(клемм|зажим)/ };
const partOf = w => Object.keys(PARTS).find(k => PARTS[k].test(w));
// R1 → R₁, остальное как написано
const partTex = s => s.replace(/(^|[\s,])([A-ZА-ЯЁ])(\d+)(?=$|[\s,=])/g, (_, a, b, c) => `${a}$${/[А-ЯЁ]/.test(b) ? `\\text{${b}}` : b}_{${c}}$`);
// деталь между двумя точками: провод, знак посередине, провод; надпись сверху или сбоку
function drawPart(B, k, a, b, s, ink) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, W = { 'резистор': 9, 'реостат': 9, 'лампа': 6.4, 'амперметр': 6.4, 'вольтметр': 6.4, 'двигатель': 6.4, 'источник': 6.4, 'батарея': 1.7, 'конденсатор': 2, 'ключ': 7.5, 'катушка': 10, 'диод': 4.4, 'светодиод': 4.4, 'предохранитель': 9, 'звонок': 5, 'клемма': 2 }[k], h = Math.min(W, L) / 2, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const P = (t, n) => [m[0] + ux * t + uy * n, m[1] + uy * t - ux * n], ln = (t0, n0, t1, n1) => B.line(...P(t0, n0), ...P(t1, n1), ink), box = (w, q) => { ln(-w, q, w, q); ln(w, q, w, -q); ln(w, -q, -w, -q); ln(-w, -q, -w, q); }, ring = R => B.oval(...m, R, R, 0, 360, ink), let1 = c => B.text(c, m[0], m[1], { al: .5, va: .5, k: .74, ink });
  if (L > 2 * h + .3) { B.line(...a, ...P(-h, 0), ink); B.line(...P(h, 0), ...b, ink); }
  let top = 2;
  switch (k) {
    case 'резистор': box(h, 1.6); break; case 'реостат': box(h, 1.6); B.arrow(...P(-h * .75, -3.6), ...P(h * .75, 3.6), ink); top = 3.8; break; case 'предохранитель': box(h, 1.4); ln(-h, 0, h, 0); break;
    case 'лампа': { ring(h); const q = h * .7; ln(-q, q, q, -q); ln(-q, -q, q, q); top = h; break; } case 'амперметр': ring(h); let1('A'); top = h; break; case 'вольтметр': ring(h); let1('V'); top = h; break; case 'двигатель': ring(h); let1('M'); top = h; break; case 'источник': ring(h); B.arrow(...P(-h * .6, 0), ...P(h * .62, 0), ink, 1.3); top = h; break;
    case 'батарея': ln(-h, 3.4, -h, -3.4); B.line(...P(h, 1.7), ...P(h, -1.7), ink); B.line(...P(h + .25, 1.6), ...P(h + .25, -1.6), ink); B.text('+', ...P(-h - 2.2, 1.5), { al: .5, k: .55, ink }); top = 3.4; break; case 'конденсатор': ln(-h, 2.8, -h, -2.8); ln(h, 2.8, h, -2.8); top = 2.8; break;
    case 'ключ': B.dot(...P(-h, 0), ink); B.dot(...P(h, 0), ink); if (/замк/.test(s) && !/разом/.test(s)) ln(-h, .1, h, .1); else ln(-h, 0, h * .8, 3.2); s = s.replace(/\s*(за|разо?)мкн?\S*/g, '').trim(); top = 3.4; break;
    case 'катушка': { const K = [P(-h, 0)]; for (let i = 0; i < 4; i++) { const t = -h + (i + .5) * h / 2; K.push(P(t - h * .2, 1.5), P(t, 2.1), P(t + h * .2, 1.5), [...P(t + h * .25, 0), i < 3 ? 1 : 0]); } B.path(K, ink, { j: .6 }); break; }
    case 'диод': case 'светодиод': ln(-h, 2.3, -h, -2.3); ln(-h, 2.3, h, 0); ln(-h, -2.3, h, 0); ln(h, 2.3, h, -2.3); top = 2.4; if (k === 'светодиод') { for (const d of [0, 1.8]) B.arrow(...P(-.6 + d, 2.5), ...P(.9 + d, 4.9), ink, .9); top = 5; } break;
    case 'звонок': { const c = []; for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; c.push(P(-Math.cos(t) * h, Math.sin(t) * h * 1.1)); } B.path(c, ink, { j: .7 }); ln(-h, 0, h, 0); top = h; break; } case 'клемма': B.oval(...m, 1, 1, 0, 360, ink); break;
  }
  if (s) { const t = partTex(s), vert = Math.abs(uy) > Math.abs(ux), q = top + 1.1; if (vert) B.text(t, m[0] + q, m[1], { va: .5, k: .74, ink }); else B.text(t, m[0], m[1] - q, { al: .5, k: .74, ink }); }
}
// «батарея 12 В, ключ, (лампа Л1 | лампа Л2), резистор R1» → дерево
function circTree(src) {
  const T = src.join(',').replace(/\(/g, ',(,').replace(/\)/g, ',),').split(/([,|])/).map(s => s.trim()).filter(s => s && s !== ','); let i = 0;
  const ser = () => { const o = []; while (i < T.length && T[i] !== '|' && T[i] !== ')') { if (T[i] === '(') { i++; const P = [ser()]; while (T[i] === '|') { i++; P.push(ser()); } if (T[i++] !== ')') throw Error('не закрыта скобка'); const Q = P.filter(p => p.s.length); if (Q.length) o.push(Q.length > 1 ? { p: Q } : { s: Q[0].s }); continue; } const w = T[i++], k = partOf(w.split(/\s+/)[0].toLowerCase()); if (!k) throw Error(`не знаю деталь «${w.split(/\s+/)[0]}»`); o.push({ k, t: w.replace(/^\S+\s*/, '') }); } return { s: o }; };
  const R = ser(); if (i < T.length) throw Error(T[i] === '|' ? 'параллельные ветви берутся в скобки: (лампа | лампа)' : 'лишняя скобка'); return R;
}
// дерево → строки рисунка: их можно открыть и править в редакторе
function circLines(src) {
  let cap = ''; const L0 = []; for (const l of src) { const m = CAPTION.exec(l.trim()); if (m) cap = m[1]; else if (l.trim()) L0.push(l); } const R = circTree(L0), out = [], f = v => +v.toFixed(1), wire = (...n) => { if (Math.abs(n[0] - n[2]) + Math.abs(n[1] - n[3]) > .4) out.push(`линия ${f(n[0])},${f(n[1])} ${f(n[2])},${f(n[3])}`); };
  const size = n => { if (n.k) return n.b = { w: 20, u: 7.5, d: 4 }; if (n.s) { const q = n.s.map(size); return n.b = { w: Math.max(8, q.reduce((a, b) => a + b.w, 0)), u: Math.max(4, ...q.map(b => b.u)), d: Math.max(3, ...q.map(b => b.d)) }; } const q = n.p.map(size), H = q.reduce((a, b) => a + b.u + b.d, 0), z = q.length >> 1, up = q.length % 2 ? q.slice(0, z).reduce((a, b) => a + b.u + b.d, 0) + q[z].u : H / 2; return n.b = { w: Math.max(...q.map(b => b.w)) + 9, u: up, d: H - up }; };
  const draw = (n, x, y, w, back) => { if (n.k) { const a = [x, y], b = [x + w, y], [p, q] = back ? [b, a] : [a, b]; out.push(`${n.k} ${f(p[0])},${f(p[1])} ${f(q[0])},${f(q[1])}${n.t ? ' ' + n.t : ''}`); return; } if (n.s) { const T = n.s.reduce((a, b) => a + b.b.w, 0) || 1; let X = x; for (const c of back ? [...n.s].reverse() : n.s) { const q = c.b.w * w / T; draw(c, X, y, q, back); X += q; } if (!n.s.length) wire(x, y, x + w, y); return; }
    let Y = y - n.b.u; const x0 = x + 4.5, x1 = x + w - 4.5, ys = []; for (const c of n.p) { Y += c.b.u; ys.push(Y); draw(c, x0, Y, x1 - x0, back); Y += c.b.d; } wire(x, y, x0, y); wire(x1, y, x + w, y); wire(x0, ys[0], x0, ys[ys.length - 1]); wire(x1, ys[0], x1, ys[ys.length - 1]); out.push(`точка ${f(x0)},${f(y)}`, `точка ${f(x1)},${f(y)}`); };
  const isSrc = n => n.k === 'батарея' || n.k === 'источник', k = R.s.findIndex(isSrc); if (k < 0) { size(R); const w = R.b.w; draw(R, 4, 0, w); wire(0, 0, 4, 0); wire(w + 4, 0, w + 8, 0); out.push(`клемма -1,0 1,0`, `клемма ${f(w + 7)},0 ${f(w + 9)},0`); return { out: out.filter(s => !/^клемма/.test(s)), cap }; }
  // источник снизу, остальное по верху; если наверху тесно, хвост уходит вниз
  const S = R.s[k], top = { s: [...R.s.slice(k + 1), ...R.s.slice(0, k)] }, low = { s: [] }; size(top); while (top.s.length > 1 && top.b.w > 104) { low.s.unshift(top.s.pop()); size(top); } size(low); size(S); const W = Math.max(44, top.b.w + 6, low.s.length ? low.b.w + S.b.w + 6 : 0), H = Math.max(26, top.b.d + (low.s.length ? low.b.u : 7) + 9);
  draw(top, 3, 0, W - 6); wire(0, 0, 3, 0); wire(W - 3, 0, W, 0); wire(W, 0, W, H); wire(0, 0, 0, H); if (low.s.length) { draw(S, 0, H, 22, false); draw(low, 22, H, W - 22, true); } else draw(S, 0, H, W, false); return { out, cap };
}
const figCirc = (src, cx) => { const c = circLines(src); return figDraw([...c.out, ...(c.cap ? ['подпись: ' + c.cap] : [])], cx); };
FIGS.circ = figCirc;
