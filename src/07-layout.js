/* ───────────── бумага ─────────────
   rule: grid | line | dot | none; rp — шаг линовки, ox/oy — её начало (мм); step — шаг строк; margin — красная черта полей.
   book — бывает в тетради: у левых страниц поля зеркальны. */
const PAPERS = {
  grid: { name: 'Тетрадь, клетка', w: 165, h: 205, rule: 'grid', rp: 5, ox: 2.5, oy: 4.7, step: 10, top: 14.7, left: 9, right: 9, margin: 0, book: 1 },
  gridm: { name: 'Клетка с полями', w: 165, h: 205, rule: 'grid', rp: 5, ox: 2.5, oy: 4.7, step: 10, top: 14.7, left: 8, right: 24, margin: 142.5, book: 1 },
  line: { name: 'Тетрадь, линейка', w: 165, h: 205, rule: 'line', rp: 8, ox: 0, oy: 24, step: 8, top: 24, left: 9, right: 26, margin: 145, book: 1 },
  a4grid: { name: 'А4, клетка', w: 210, h: 297, rule: 'grid', rp: 5, ox: 2.5, oy: 3.5, step: 10, top: 23.5, left: 11, right: 31, margin: 182.5, book: 1 },
  a4line: { name: 'А4, линейка', w: 210, h: 297, rule: 'line', rp: 8, ox: 0, oy: 28, step: 8, top: 28, left: 11, right: 33, margin: 180, book: 1 },
  dot: { name: 'А5 в точку', w: 148, h: 210, rule: 'dot', rp: 5, ox: 4, oy: 5, step: 10, top: 15, left: 10, right: 9, margin: 0, book: 1 },
  a4: { name: 'Чистый А4', w: 210, h: 297, rule: 'none', rp: 0, ox: 0, oy: 0, step: 8.6, top: 24, left: 22, right: 14, margin: 0, white: 1 }
};
const VOW = 'аеёиоуыэюяіїєaeiouy', NOH = 'ьъйЬЪЙ';
function hyphen(w) {
  const m = w.match(/^([^\p{L}]*)([\p{L}]{6,})([^\p{L}]*)$/u); if (!m) return [];
  const s = m[2], o = [], v = c => VOW.includes(c.toLowerCase());
  for (let i = 2; i <= s.length - 3; i++) {
    const a = s[i - 1], b = s[i]; if (NOH.includes(b)) continue;
    const L = [...s.slice(0, i)].some(v), Rr = [...s.slice(i)].some(v); if (!L || !Rr) continue;
    if ((v(a) && !v(b) && v(s[i + 1] || '')) || (!v(a) && !v(b) && v(s[i + 1] || '') && v(s[i - 2] || '')) || (NOH.includes(a) && !v(b))) o.push([m[1] + s.slice(0, i) + '-', s.slice(i) + m[3]]);
  }
  return o;
}

// отложенная страница → готовые траектории в мм (результат запоминается)
// у штриха: p — точки [x, y, нажим, скорость], ch — номер чернил, w — толщина, kind — перо или маркер
const _recent = [];                                          // готовые траектории держим только для последних страниц
function strokesOf(page, W, st) {
  if (!page) return null; if (page.done) return page.done; _recent.push(page); if (_recent.length > 8) _recent.shift().done = null; const tan0 = Math.tan(W.slant * Math.PI / 180);
  return page.done = page.items.map(q => {
    const t = trajectory(keysOf(page, q), W, rng(q.seed), { mess: q.mess, speed: q.speed, line: q.line }), tan = q.line ? 0 : tan0, { x0, y0, x, y, s, u, ws, slope } = q;
    for (const p of t) { const X = x + s * (p[0] + p[1] * tan), Y = y + s * p[1], px = x0 + X * u; p[1] = y0 - Y * u - ws * X * u - slope * X * u; p[0] = px; if (q.line) p[2] = .55 + .45 * p[2]; }
    return { p: t, ch: q.ch, w: q.w || 1, kind: q.kind, under: q.under, dry: q.dry };
  });
}

/* ───────────── вёрстка ───────────── */
// limit — сколько страниц нужно прямо сейчас: на огромном тексте не ждём последней
const FULL = {};                                              // так прерывается вёрстка, когда нужные страницы готовы
const packPage = p => { if (!p.pack) { let n = 0; for (const q of p.items) n += q.K.length; const a = new Float32Array(n * 3); n = 0; for (const q of p.items) { const o = n; for (const k of q.K) { a[n++] = k[0]; a[n++] = k[1]; a[n++] = k[2] || 0; } q.K = null; q.at = o; q.n = (n - o) / 3; } p.pack = a; } };
const keysOf = (p, q) => { if (q.K) return q.K; const o = new Array(q.n), a = p.pack; for (let i = 0, j = q.at; i < q.n; i++, j += 3) o[i] = [a[j], a[j + 1], a[j + 2]]; return o; };
function layout(text, W, st, limit = 0) {
  const pg = PAPERS[st.paper], r = rng(hash(st.take + '|' + W.seed)), ra = rng(hash('abbr' + st.take)), u = st.size / 100, doc = parseMarkup(text), grid = pg.rule === 'grid' || pg.rule === 'dot', free = pg.rule === 'none';
  const unit = free ? 0 : pg.rp, step = grid ? (st.size <= 2.1 || st.dense ? 5 : 10) : free ? Math.max(6.2, st.size * 3.3) * (st.dense ? .84 : 1) : pg.step;
  const hasNote = c => c && c.some(q => q.t === 'note'), notes = text.includes('[[') && JSON.stringify(doc).includes('"t":"note"'), ownMargin = notes && !pg.margin, right = pg.right + (ownMargin ? 20 : 0), left = Math.max(pg.left, st.bind === 'spiral' && pg.book ? 12.5 : 0, st.punch ? 17.5 : 0), width = pg.w - left - right, bottom = pg.h - (pg.rule === 'line' ? 4 : 6.5);
  const flat = st.ruler ? .88 : .05, pages = [], accent = st.accent && st.accent !== 'none' ? st.accent : null, tablePencil = r.p(.35);
  let P = null, y = 0, dn = 0, fresh = true, slope = 0, drift = r.n(.4), wob = 0, lines = 0, frame = null, noteY = 0, cur = st, off = 0;
  const X0 = () => (P.verso ? right : left);                          // у левой страницы поля слева
  const mood = () => { const t = (st.tired || 0) * Math.min(1, lines / 90); cur = t ? { ...st, mess: Math.min(1, st.mess + t * .42), speed: Math.min(1.25, st.speed + t * .4), wave: Math.min(1.2, st.wave + t * .35) } : st; };
  const newPage = () => {
    if (frame && P && (frame.segs.length || P.items.length > frame.n0)) frame.segs.push([P, frame.y0, Math.min(y + dn + 2, pg.h - 2.5)]); // рамка, не начатая на прошлой странице, туда и не попадает
    if (limit && pages.length >= limit) throw FULL; if (!frame && pages.length > 2) packPage(pages[pages.length - 2]);
    P = { items: [], inks: [st.ink], mark: null, verso: !!(pg.book && st.sides && pages.length % 2), low: 0 }; pages.push(P); y = 0; dn = 0; fresh = true; noteY = 0; if (frame) frame.y0 = pg.top - 7;
    if (ownMargin) { const x = P.verso ? right - 5 : pg.w - right + 5; put([{ K: drawLine(0, 0, r.n(6), -(pg.h - 6) / u, r, flat), x: 0, y: 0, s: 1, line: 3, ink: 'pencil', rim: 1 }], x, 3); }
  };
  const chan = ink => { if (!ink || ink === st.ink) return 0; let k = P.inks.indexOf(ink); if (k < 0) k = P.inks.push(ink) - 1; return k; };
  // положить штрихи на страницу: x0, y0 — мм, базовая линия
  const put = (items, x0, y0, o = {}) => {
    for (const q of items) {
      const mk = q.kind === 'mark'; if (mk) P.mark = st.mark || 'yellow'; const it = { K: q.K, x: q.x, y: q.y, s: q.s, x0, y0, u, ws: o.ws || 0, slope: o.slope || 0, line: q.line || 0, ch: mk ? -1 : chan(q.ink || o.ink), w: q.w || 1, kind: mk ? 'mark' : undefined, rim: q.rim, mess: q.line ? cur.mess * .4 : cur.mess, speed: q.line ? .3 : o.speed ?? cur.speed, seed: (r() * 4294967296) >>> 0 }; if (o.under) it.under = 1; if (o.dry || q.dry) it.dry = o.dry || q.dry;
      P.items.push(it); if ((o.bold || q.bold) && !q.line) for (let k = 0; k < 2; k++) P.items.push({ ...it, x: it.x + r.n(1.6) + 1.6, y: it.y + r.n(1.4), seed: (r() * 4294967296) >>> 0 });
    }
  };
  /* базовая линия следующей строки: не ближе шага и так, чтобы высокие элементы не задели предыдущую строку */
  const snap = v => free ? v : pg.top + Math.ceil((v - pg.top) / unit - .02) * unit;
  const advance = (up, down, gap = 0) => {
    if (!P) newPage(); const need = up - (free ? .04 : .3) * step;
    let n = fresh ? snap(Math.max(pg.top, need + 9)) : snap(Math.max(y + step, y + dn + need) + gap);
    if (n + Math.min(down, 40) > bottom && !fresh) { newPage(); n = snap(Math.max(pg.top, need + 9)); }
    y = n; dn = down; fresh = false; lines++; mood();
    slope = slope * .8 + (free ? .0022 : 0) * cur.wave + r.n(.002 + .005 * cur.wave) * (free ? 1 : .8); off = r.n(.12 + .28 * cur.wave) + .25; drift = drift * .85 + r.n(.35 + .8 * cur.wave); P.low = Math.max(P.low, y + down);
  };
  const space = k => { if (!fresh && P) { if (free) y += step * k; else { const v = Math.round(step * k / unit) * unit; y += v; } } };

  /* ── строки из слов ── */
  const toWords = (c, plain) => {
    const out = []; let w = null, pend = [];
    for (const q of c) {
      if (q.t === 'text') { const s = plain ? q.s : abbreviate(q.s, st.abbr || 0, ra); for (const part of s.split(/(\s+)/)) { if (!part) continue; if (/^\s+$/.test(part)) { w = null; continue; } const chunks = [...part].length > 34 ? part.match(/.{1,26}/gu) : [part]; for (const ch of chunks) { if (!w || chunks.length > 1) { w = { segs: [], notes: [] }; out.push(w); } w.segs.push({ t: 'text', s: ch, style: q.style }); } } }
      else if (q.t === 'math' && q.s.length > 14) { // длинную формулу в строке можно переносить по знакам «=», «+»
        const N = mathFlat(parseMath(q.s)), C = mathCuts(N), P = []; let a = 0; for (const i of [...C, N.length]) if (i === N.length || N[i].k === 'rel' || N[i].t === 'xarr' || i - a > 6) { if (i - a < 2 && i < N.length) continue; P.push(N.slice(a, i)); a = i; } P.forEach((nodes, i) => { const op = i && nodes[0].t === 'sym' ? nodes[0] : null; if (op) nodes[0] = { ...op, lead: 1 }; if (i || !w) { w = { segs: [], notes: [], near: i ? 1 : 0, op }; out.push(w); } w.segs.push({ t: 'math', nodes, style: q.style }); });
      }
      else if (q.t === 'note') { if (out.length) out[out.length - 1].notes.push(q.s); else pend.push(q.s); }
      else { if (!w || q.t === 'ins') { w = { segs: [], notes: [] }; out.push(w); } w.segs.push(q); if (q.t === 'ins') w = null; }
    }
    if (pend.length) { if (!out.length) out.push({ segs: [], notes: [] }); out[0].notes.unshift(...pend); } return out;
  };
  const insBox = (s, sz) => { const b = wordBox(s, W, r, cur, { s: .74 * sz }), k = sz, w = 30 * k, x = w / 2 - b.w / 2 + 14, up = 146 * k; const c = { K: [[2 * k, -26 * k, 0], [w * .5, 8 * k + r.n(4), 1], [w * .95, -28 * k, 0]], x: 0, y: 0, s: 1, line: 2 }; const B = boxOf([c, ...shift(b, x, up)], w); B.up = Math.max(B.up, 200 * k); return B; };
  const segBox = (q, sz, disp) => q.t === 'math' ? (() => { const b = mathBox(q.nodes || q.s, W, r, cur, disp); return sz === 1 ? b : { w: b.w * sz, up: b.up * sz, dn: b.dn * sz, items: shift(b, 0, 0, sz), tall: 1 }; })() : q.t === 'ins' ? insBox(q.s, sz) : wordBox(q.s, W, r, cur, { s: sz, fix: q.fix });
  const wordOf = (w, sz) => { let x = 0; const els = []; w.segs.forEach((q, i) => { if (i) x += (q.t === 'text' && /^[.,;:!?)»]/.test(q.s) ? 16 : 26) * sz; const b = segBox(q, sz); els.push({ B: b, x, style: q.style || {}, t: q.t }); x += b.w; }); return { els, w: x }; };
  const scratch = (w, k = 1) => { // как люди зачёркивают: каракулями или одной-двумя чертами
    if (r.p(.5) && w < 700) { const s = [], n = Math.max(3, Math.round(w / 34)); for (let i = 0; i <= n * 2; i++) s.push([i / (n * 2) * w + r.n(5) - 4, ((i % 2 ? 78 : 18) + r.n(12)) * k, 0]); return [s]; }
    const n = Math.max(2, Math.round(w / 260)), L = (a, b, d) => { const o = []; for (let i = 0; i <= n; i++) { const t = d ? 1 - i / n : i / n; o.push([-10 + t * (w + 20) + r.n(5), (a + (b - a) * t + r.n(7)) * k, 0]); } return o; }, o = [L(44, 54, 0)]; if (r.p(.6)) o.push(L(36, 66, 1)); return o;
  };
  const scratchItems = (x, w, k) => scratch(w, k).map(K => ({ K, x, y: 0, s: 1, hard: 1 }));

  // слова → строки шириной width (единицы); первая строка с отступом first
  const flow = (words, o) => {
    const sz = o.sz || 1, out = [], maxW = o.width; let L = null, x = 0, limit = 0; const nl = first => { L = { els: [], deco: [], fix: [], w: 0, up: 130 * sz, dn: 50 * sz, notes: [], x0: first ? o.first || 0 : 0 }; out.push(L); x = L.x0; limit = maxW + r.n(1.6) / u * (o.tight ? .2 : 1); };
    const gap = () => 116 * W.word * st.space * sz * (o.tight ? .82 : 1) * Math.max(.78, 1 + r.n(.15 + .14 * cur.mess));
    const add = b => { for (const e of b.els) { L.els.push({ ...e, x: x + e.x }); if (e.t !== 'text') { L.up = Math.max(L.up, e.B.up); L.dn = Math.max(L.dn, e.B.dn); } } x += b.w; L.w = x; };
    nl(true);
    for (const w of words) {
      const one = w.segs.length === 1 && w.segs[0].t === 'text' ? w.segs[0] : null, len = one ? [...one.s].length : 0, clean = one && !one.style.x && !o.neat; let g = L.els.length ? w.near ? 36 * sz : gap() : 0, b = null;
      if (clean && st.errors > 0 && len > 3 && r.p(st.errors * .10)) {
        const kind = r();
        if (kind < .5 && len > 4) { // начал, зачеркнул, переписал
          const a = [...one.s].filter(isL), k = Math.min(a.length - 1, 2 + Math.floor(r() * 4)), t = a.slice(0, k); if (r.p(.6) && k > 2) [t[k - 1], t[k - 2]] = [t[k - 2], t[k - 1]];
          if (t.length) { const B = wordBox(t.join(''), W, r, cur, { s: sz }); if (st.fix === 'white' || st.fix === 'any' && r.p(.5)) { b = wordOf(w, sz); if (x + g + Math.max(b.w, B.w) < limit) { L.fix.push([x + g, B.w, sz]); L.els.push({ B, x: x + g, style: one.style, t: 'text', under: 1 }); } } // замазал и написал поверх
          else if (x + g + B.w < limit - 200) { x += g; L.deco.push(...scratchItems(x, B.w, sz)); add({ els: [{ B, x: 0, style: one.style, t: 'text' }], w: B.w }); g = gap(); } }
        } else if (kind < .8) one.fix = 1 + Math.floor(r() * (len - 2));                    // буква исправлена поверх
        else if (L.els.length && /^[\p{L}]+$/u.test(one.s) && len < 9) { x += g * .7; if (x < limit - 60) { add({ els: [{ B: insBox(one.s, sz), x: 0, style: one.style, t: 'ins' }], w: 30 * sz }); L.notes.push(...w.notes); continue; } } // забыл слово и вписал сверху
      }
      b = b || wordOf(w, sz);
      if (x + g + b.w > limit + r.u(0, 3) / u * (o.tight ? 0 : .5) && L.els.length) {
        const room = limit + 2 / u - x - g; let done = false;
        if (one && !one.style.x && !o.neat && room > 380 * sz) for (const [p, q] of hyphen(one.s).reverse()) { const A = wordOf({ segs: [{ ...one, s: p, fix: undefined }] }, sz); if (A.w <= room && r.p(.85)) { x += g; add(A); nl(); b = wordOf({ segs: [{ ...one, s: q, fix: undefined }] }, sz); done = true; break; } }
        if (!done) { if (w.op) { const B = wordBox(w.op.c, W, r, cur, { s: sz }); if (x + 30 + B.w < limit + 90) { x += 30; add({ els: [{ B, x: 0, style: w.segs[0].style || {}, t: 'text' }], w: B.w }); } } nl(); } g = 0;
      }
      x += g; add(b); L.notes.push(...w.notes);
    }
    for (const l of out) decorate(l, sz); return out;
  };
  const runs = (l, k) => { const m = new Map(); for (const e of l.els) { const id = e.style[k]; if (id) { const q = m.get(id) || [1e9, -1e9, e.style]; q[0] = Math.min(q[0], e.x); q[1] = Math.max(q[1], e.x + e.B.w); m.set(id, q); } } return m.values(); };
  const underline = (a, b, sz, kind, ink, y0 = -30) => { const o = [], y = y0 * sz; if (kind === 'wave') { const K = [], n = Math.max(3, Math.round((b - a) / 44)); for (let i = 0; i <= n; i++) K.push([a + (b - a) * i / n + r.n(3), y + (i % 2 ? 9 : -9) + r.n(3), 0]); o.push({ K, line: 3 }); } else { o.push({ K: drawLine(a - 6, y, b + 4, y + r.n(6), r, flat * .6), line: 3 }); if (kind === 'two') o.push({ K: drawLine(a, y - 20 * sz, b - 2, y - 20 * sz + r.n(6), r, flat * .6), line: 3 }); } return o.map(q => ({ ...q, x: 0, y: 0, s: 1, ink })); };
  const decorate = (l, sz) => {
    for (const [a, b, s] of runs(l, 'm')) { const K = [], n = Math.max(2, Math.round((b - a) / 200)), up = r.n(4); for (let i = 0; i <= n; i++) K.push([a - 16 + (b - a + 30) * i / n, (44 + up + r.n(4)) * sz, 0]); l.deco.unshift({ K, x: 0, y: 0, s: 1, line: 3, kind: 'mark', w: sz }); }
    for (const [a, b, s] of runs(l, 'u')) l.deco.push(...underline(a, b, sz, 'one', s.ink)); for (const [a, b, s] of runs(l, 'x')) l.deco.push(...scratchItems(a, b - a, sz).map(q => ({ ...q, ink: s.ink })));
  };
  // напечатать готовую строку на текущей базовой линии
  const setLine = (l, x0, o = {}) => {
    const y0 = y - off; let k = 0;
    for (const q of l.deco) if (q.kind === 'mark') put([q], x0, y0, { slope });
    if (l.fix) for (const [x, w, sz] of l.fix) { const h = st.size * sz, c = x + w / 2; (P.fix = P.fix || []).push([x0 + c * u + r.n(.3), y0 - slope * c * u - h * .56, w * u / 2 + r.u(.4, 1.1), Math.max(1.9, h * .84 + .35 + r.n(.12)), -slope + r.n(.02), Math.floor(r() * 90) + 1, W.seed % 4 === 1 ? 1 : 0]); }
    for (const e of l.els) { if (e.under) { put(e.B.items, x0 + e.x * u, y0 - slope * (e.x * u) + r.n(.12), { ws: r.n(.01), slope, ink: e.style.ink || o.ink, under: 1 }); continue; } const dry = st.dry ? dryStep() : 0; wob = wob * .6 + r.n(.08 + .26 * cur.wave) * st.size / 2.6 * (o.calm || 1); const ws = r.n(.004 + .012 * cur.wave); put(e.B.items, x0 + e.x * u, y0 - slope * (e.x * u) + wob, { ws, slope, ink: e.style.ink || o.ink, bold: !!e.style.b || o.bold, dry }); if (dry === 1) { scribble(y0); put(e.B.items, x0 + e.x * u + r.n(.12), y0 - slope * (e.x * u) + wob + r.n(.1), { ws, slope, ink: e.style.ink || o.ink }); } k++; }
    for (const q of l.deco) if (q.kind !== 'mark') put([{ ...q, w: q.hard ? 1.05 : 1 }], x0, y0, { slope, ink: q.ink || o.ink, speed: 1 });
    if (l.notes.length && !o.cell) margin(l.notes);
  };
  const paragraph = (words, o = {}) => {
    const x = o.x || 0, L = flow(words, { width: (width - x - (o.xr || 0)) / u, first: (o.first || 0) / u, sz: o.sz, neat: o.neat, tight: o.tight });
    L.forEach((l, i) => { if (!l.els.length && !l.notes.length) return; advance(l.up * u, l.dn * u, i ? 0 : o.gap || 0); if (!i && o.keep && y + step * o.keep > bottom && P.items.length) { newPage(); y = 0; advance(l.up * u, l.dn * u); }
      let dx = x; if (o.align === 'center') dx += (width - x - l.w * u) / 2; if (o.align === 'right') dx += width - x - l.w * u - Math.abs(r.n(2)); setLine(l, X0() + drift * (o.align ? .3 : 1) + (free ? lines % 40 * .05 : 0) + dx, o); if (!i && o.before) o.before(X0() + drift + x, y - off); if (o.each) o.each(l, X0() + drift + dx, y - off); });
    return L.length;
  };
  /* ручка заканчивается: несколько слов всё бледнее, потом её расписывают на полях и обводят последнее слово */
  const rd = rng(hash('dry' + st.take)), dryWait = () => Math.round(rd.u(40, 110) / Math.max(.05, st.dry || 0)); let dryIn = Math.round(dryWait() * rd.u(.3, 1)), dryN = 0, dryK = 0;
  const dryStep = () => { if (st.pen === 'pencil' || dryIn-- > 0) return 0; if (!dryN) { dryN = 6 + Math.floor(rd() * 9); dryK = 0; } if (++dryK >= dryN) { dryIn = dryWait(); dryN = 0; return 1; } return .15 + .75 * dryK / dryN; };
  const scribble = y0 => {
    const m = pg.margin, zone = m || ownMargin ? P.verso ? [3, (m ? pg.w - m : right - 5) - 3] : [(m || pg.w - right + 5) + 3, pg.w - 4] : null, n = 5 + Math.floor(rd() * 5), w = rd.u(60, 110) + n * 16, side = zone && zone[1] - zone[0] > w * u && !(noteY && y0 - noteY < 6), x = side ? rd.u(zone[0], zone[1] - w * u) : X0() + rd.u(4, width * .55), yy = side ? y0 + rd.u(-1, 2) : rd.u(6.5, 8.5); if (side) { noteY = Math.max(noteY, yy); (P.side = P.side || []).push(yy); }
    const K = []; for (let i = 0; i <= n * 8; i++) { const a = i / 8 * 6.283, t = i / (n * 8); K.push([w * t + 34 * Math.cos(a) + rd.n(3), 40 + 40 * Math.sin(a) + rd.n(4), 0]); } const h = Math.floor(K.length * .45);
    put([{ K: K.slice(0, h + 1), x: 0, y: 0, s: 1, dry: .9 }, { K: K.slice(h), x: 0, y: 0, s: 1 }], x, yy, { slope: rd.n(.08), speed: 1 });
  };
  // пометки на полях: мелко, столбиком, рядом со своей строкой
  const margin = notes => {
    const m = pg.margin, zone = P.verso ? [2, (m ? pg.w - m : right - 5) - 2] : [(m || pg.w - right + 5) + 2, pg.w - 3], w = zone[1] - zone[0], st0 = Math.max(4.6, st.size * 2), sz = .76;
    for (const s of notes) { let yy = Math.max(noteY ? noteY + st0 : 0, y); for (const l of flow(toWords(parseInline(s), true), { width: w / u, sz, neat: 1, tight: 1 })) { if (yy > pg.h - 3) break; const k = Math.min(1, w / (l.w * u)); for (const e of l.els) put(shift({ items: e.B.items }, 0, 0, k), zone[0] + e.x * u * k + r.n(.3), yy - .4 + r.n(.35), { ink: e.style.ink || accent || undefined, ws: r.n(.02), bold: !!e.style.b }); for (const q of l.deco) put(shift({ items: [q] }, 0, 0, k), zone[0], yy - .4, { ink: q.ink || accent || undefined }); (P.side = P.side || []).push(yy); noteY = yy; yy += st0; } }
  };
  // место под рисунок или таблицу высотой H мм: возвращает верх
  const reserve = H => { if (!P) newPage(); let t = fresh ? pg.top - 6 : y + Math.max(dn, 1.6) + 2.4; if (grid) t = pg.oy + Math.ceil((t - pg.oy) / unit) * unit; else if (pg.rule === 'line') t = pg.oy + Math.ceil((t - pg.oy) / unit) * unit; if (t + H > bottom + 3 && P.items.length && !fresh) { newPage(); t = pg.top - (grid ? 5 : 8) + (grid ? 0 : 0); if (grid) t = pg.oy + Math.round((t - pg.oy) / unit) * unit; } fresh = false; return t; };
  const after = b => { y = free ? b : snap(b - 1); dn = Math.max(0, b - y) + .5; P.low = Math.max(P.low, b); if (y + step > bottom) dn = Math.max(dn, 0); lines += 2; mood(); };

  const table = b => {
    const cols = Math.max(...b.rows.map(q => q.length)), pad = 2, sz = .94, tstep = grid ? step : free ? step * .92 : step, W0 = [], Wm = [];
    const cells = b.rows.map((R, i) => Array.from({ length: cols }, (_, j) => toWords(R[j] || [], i === 0 && b.head)));
    for (let j = 0; j < cols; j++) { let a = 0, m = 0; for (const R of cells) { const f = flow(R[j], { width: 1e6, sz, neat: 1, tight: 1 }); a = Math.max(a, f[0].w * u); for (const w of R[j]) m = Math.max(m, wordOf(w, sz).w * u); } W0.push(a + 2 * pad + 1.5); Wm.push(m + 2 * pad + 1); }
    const sum = W0.reduce((a, c) => a + c, 0); let cw; if (sum <= width) cw = W0.map(v => v * Math.min(1.12, width / sum)); else { const fm = Wm.reduce((a, c) => a + c, 0), k = fm >= width ? 0 : (width - fm) / (sum - fm || 1); cw = fm >= width ? Wm.map(v => v * width / fm) : Wm.map((v, j) => v + (W0[j] - v) * k); }
    if (grid) { let e = 0; cw = cw.map(v => { const q = Math.max(unit * 2, Math.round((v + e) / unit) * unit); e += v - q; return q; }); while (cw.reduce((a, c) => a + c, 0) > width + 1) { const j = cw.indexOf(Math.max(...cw)); cw[j] -= unit; } }
    const tw = cw.reduce((a, c) => a + c, 0), ink = tablePencil ? 'pencil' : undefined, rows = cells.map(R => { const F = R.map((c, j) => flow(c, { width: (cw[j] - 2 * pad) / u, sz, neat: 1, tight: 1 })); const hs = F.map(f => f.reduce((s, l) => s + Math.max(tstep, (l.up + l.dn) * u + 1.5), 0)); const H = Math.max(tstep, ...hs); return { F, H: free ? H + 1 : Math.ceil(H / unit - .02) * unit }; });
    let i = 0; while (i < rows.length) {
      let t = reserve(rows[i].H + (rows[i + 1] ? rows[i + 1].H : 0)), xl = X0() + (grid ? 0 : 1); if (grid) xl = pg.ox + Math.round((xl - pg.ox) / unit) * unit; const t0 = t, i0 = i;
      while (i < rows.length && (i === i0 || t + rows[i].H <= bottom + 3)) { const R = rows[i]; let x = xl; R.F.forEach((f, j) => { let yy = t; const num = f.length === 1 && f[0].w * u < cw[j] * .5, tot = f.reduce((s, l) => s + Math.max(tstep, (l.up + l.dn) * u + 1.5), 0); yy += (R.H - tot) / 2 * (f.length > 1 ? .3 : 1); for (const l of f) { const lh = Math.max(tstep, (l.up + l.dn) * u + 1.5), sv = [y, off, slope]; y = yy + (lh > tstep ? l.up * u + 1 : lh * .70); off = r.n(.25); slope = r.n(.004); const cx = num || (i === 0 && b.head) ? (cw[j] - l.w * u) / 2 : pad + r.n(.3); setLine(l, x + cx, { cell: 1, calm: .5, bold: i === 0 && b.head && r.p(.3) }); [y, off, slope] = sv; yy += lh; } x += cw[j]; }); t += R.H; i++; }
      const H = t - t0, ln = (a, c, d, e) => put([{ K: drawLine(a / u, -c / u, d / u, -e / u, r, st.ruler ? .9 : .45), x: 0, y: 0, s: 1, line: 3, ink }], 0, 0); const j = () => r.n(.35);
      let yy = t0; ln(xl + j(), yy, xl + tw + j(), yy + j()); for (let q = i0; q < i; q++) { yy += rows[q].H; ln(xl + j(), yy + j(), xl + tw + j(), yy + j()); if (q === 0 && b.head) ln(xl + j(), yy + .9, xl + tw + j(), yy + .9 + j()); } let x = xl; for (let q = 0; q <= cols; q++) { ln(x + j(), t0 + j(), x + j(), t0 + H + j()); x += cw[q]; }
      after(t0 + H); if (i < rows.length) newPage();
    }
  };
  // формула отдельной строкой: выравнивание, перенос длинной, номер справа
  const display = (src, inset) => {
    const tag = /\\tag\*?\{([^}]*)\}/.exec(src), N = mathFlat(parseMath(tag ? src.replace(tag[0], '') : src)).filter(n => n.t !== 'sp' || n.w), room = width - 4 - inset * 2 - (tag ? 11 : 0), maxw = room / u / 1.06, cx = { W, r, st: cur, disp: true, maxw }, one = N.length === 1 && N[0].t === 'mat' && ALIGN.test(N[0].e) ? N[0] : null, L = [];
    if (one) { const M = one.rows.map(R => R.map(c => layoutMath(c, cx))), mid = /^(gather|gathered|multline)$/.test(one.e), n = Math.max(...M.map(R => R.length)), cw = Array.from({ length: n }, (_, j) => Math.max(0, ...M.map(R => R[j]?.w || 0))), X = []; let x = 0; cw.forEach((w, j) => { X.push(x); x += w + (j % 2 ? 90 : 26); }); const W0 = X[n - 1] + cw[n - 1];
      if (W0 <= maxw * 1.12) M.forEach(R => { const it = R.flatMap((c, j) => shift(c, X[j] + (mid ? (cw[j] - c.w) / 2 : j % 2 ? 0 : cw[j] - c.w), 0)); L.push({ ...boxOf(it, W0) }); }); else one.rows.forEach((R, i) => mathLines(R.flat(), maxw, cx).forEach((q, k) => L.push({ ...layoutMath(q, cx), ind: k || i ? 1 : 0, long: 1 }))); }
    else { const P = mathLines(N, maxw * 1.1, cx); P.forEach((q, k) => L.push({ ...layoutMath(q, cx), ind: k, long: P.length > 1 })); }
    let x0 = null; L.forEach((B, i) => { const k = 1.06 * Math.min(1, room / (B.w * u * 1.06)), Q = { w: B.w * k, up: B.up * k, dn: B.dn * k, items: shift(B, 0, 0, k) }, free1 = room + 4 - Q.w * u; if (x0 === null) x0 = B.long ? 1.5 : Math.max(2, free1 / 2 * r.u(.55, 1)); advance(Q.up * u + 1, Q.dn * u + 1); const x = B.long ? (B.ind ? Math.min(Math.max(1, free1 - 1), 9 + r.n(1)) : x0) : one ? Math.min(x0, Math.max(1, free1)) : x0; put(Q.items, X0() + inset + x, y - off * .5, { slope: slope * .5 }); if (tag && i === L.length - 1) { const t = wordBox('(' + tag[1] + ')', W, r, cur); put(t.items, X0() + width - inset - t.w * u - 1, y - off, { slope }); } });
  };
  const figure = b => {
    if (b.kind === 'code') { for (const s of b.src) paragraph(toWords([{ t: 'text', s: s.trim() || ' ', style: {} }], true), { x: 6 + (s.length - s.trimStart().length) * 1.6, neat: 1 }); return; }
    const cx = { W, r, st: cur, u, width: width / u, flat, wide: pg.w > 200, pics: st.pics, maxH: bottom - pg.top - 14 }; let B = figBox(b, cx); if (!B) return; if (B.err) { paragraph(toWords(parseInline('{красным: Рисунок не получился: ' + B.err + '}'), true), { neat: 1 }); return; }
    const fit = Math.min(1, (width - 1) / (B.w * u), (bottom - pg.top - 4) / ((B.up + B.dn) * u)); if (fit < 1) B = { w: B.w * fit, up: B.up * fit, dn: B.dn * fit, items: shift(B, 0, 0, fit) }; const H = (B.up + B.dn) * u + 1.5, t = reserve(H), x = X0() + Math.max(0, (width - B.w * u) / 2) * (B.w * u > width * .7 ? 1 : r.u(.5, 1)); put(B.items, x, t + .6 + B.up * u); after(t + H);
  };
  const blocks = (list, inset = 0) => {
    let prev = null, blank = 0;
    for (const b of list) {
      if (b.t === 'blank') { blank++; continue; }
      if (blank && prev && ((blank > 1) || (prev.t === 'par' && b.t === 'par' && !prev.align && !b.align))) space(1); const x = inset;
      switch (b.t) {
        case 'break': if (P && P.items.length) newPage(); break;
        case 'rule': { advance(20 * u, 10 * u); put([{ K: drawLine(0, 0, (width - 2) / u, r.n(30), r, flat), x: 0, y: 0, s: 1, line: 3 }], X0() + 1, y - step * .35); break; }
        case 'head': { const k = b.n, sz = [1.36, 1.17, 1][k - 1], kind = k === 1 ? W.rule : 'one'; if (st.chap && k === 1 && P && P.items.length > (ownMargin ? 1 : 0)) newPage(); if (!fresh && prev && prev.t !== 'head' && k < 3) space(k === 1 ? 1 : grid && step === 10 ? .5 : free ? .5 : 0);
          paragraph(toWords(b.c, true), { x, sz, align: k === 1 ? 'center' : null, ink: accent || undefined, neat: 1, keep: 3, bold: k === 1 && W.seed % 3 === 0, each: (l, x0, y0) => { if (l.w) put(underline(0, l.w, sz, kind, null, k === 3 ? -26 : -34), x0, y0, { ink: accent || undefined, slope }); } }); break; }
        case 'par': paragraph(toWords(b.c), { x, xr: inset, align: b.align, first: b.align || !st.indent ? 0 : 8 + r.n(1.4), neat: !!b.align }); break;
        case 'item': { const d = 3.5 + b.d * 7, dash = b.mark === '-', mark = dash ? (b.d % 2 ? '•' : W.lists) : b.mark, B = wordBox(mark, W, r, cur), hang = Math.max(6.2, B.w * u + 2.4); paragraph(toWords(b.c), { x: x + d + hang, xr: inset, before: (x0, y0) => put(B.items, x0 - hang + r.n(.5), y0) }); break; }
        case 'quote': { const y1 = []; paragraph(toWords(b.c), { x: x + 5.5, xr: inset, each: (l, x0, y0) => y1.push([P, y0]) }); let i = 0; while (i < y1.length) { let j = i; while (j + 1 < y1.length && y1[j + 1][0] === y1[i][0]) j++; const sv = P; P = y1[i][0]; for (const dx of W.rule === 'two' ? [0, 1.1] : [0]) put([{ K: drawLine(0, 0, r.n(8), -(y1[j][1] - y1[i][1] + 5.6) / u, r, flat), x: 0, y: 0, s: 1, line: 3, ink: accent || undefined }], X0() + x + 2 + dx, y1[i][1] - 4); P = sv; i = j + 1; } break; }
        case 'math': display(b.s, inset); break;
        case 'table': table(b); break;
        case 'fig': figure(b); break;
        case 'frame': { if (!P) newPage(); if (!fresh) { if (free) dn = Math.max(dn, 3.4); else if (grid && step === 10) dn = Math.max(dn, 4.5); else space(1); if (prev && /table|frame|fig/.test(prev.t)) space(grid && step === 10 ? .5 : free ? .6 : 1); } const start = P, own = !frame; const n0 = P.items.length; if (own) frame = { segs: [], y0: 0, n0 }; const y9 = y, f9 = fresh; blocks(b.kids, inset + 3.5);
          if (own) { const f = frame, first = P.items.length ? (f.segs.length ? null : start) : start; frame = null; f.segs.push([P, f.segs.length ? f.y0 : 0, Math.min(y + Math.max(dn, 2) + 1.6, pg.h - 2.5)]);
            f.segs.forEach(([p, a, z], i) => { if (i === 0) { const ys = p.items.slice(p === start ? n0 : 0).filter(q => !q.kind && !q.rim).map(q => q.y0 - (q.y + q.s * Math.max(...q.K.map(k => k[1]))) * u); a = Math.min(...ys, z - 6) - 2; } const sv = P; P = p; const xl = X0() + inset - .5, xr = X0() + width - inset + .5, j = () => r.n(.5), ln = (q, w, e, t) => put([{ K: drawLine(q / u, -w / u, e / u, -t / u, r, st.ruler ? .9 : .2), x: 0, y: 0, s: 1, line: 3, ink: accent || undefined }], 0, 0); ln(xl + j(), a + j(), xr + j(), a + j()); ln(xr + j(), a + j(), xr + j(), z + j()); ln(xr + j(), z + j(), xl + j(), z + j()); ln(xl + j(), z + j(), xl + j(), a + j()); P = sv; }); dn = Math.max(dn, 2) + 3.2; if (y + dn > y + step * .55 && !free) dn = Math.max(dn, step * .55); } break; }
      }
      prev = b; blank = 0;
    }
  };
  let more = false; try { blocks(doc); } catch (e) { if (e !== FULL) throw e; more = true; } if (!P) newPage();
  cur = st; if (st.nums) pages.forEach((p, i) => { P = p; const r = rng(hash('num' + st.take + '|' + i)), B = wordBox(String(i + 1), W, r, st, { s: .85 }); const n0 = p.items.length; put(B.items, p.verso ? 6 + r.n(1) : pg.w - 7 - B.w * u + r.n(1), 9 + r.n(.8)); for (let k = n0; k < p.items.length; k++) p.items[k].seed = hash('num' + st.take + '|' + i + '|' + k) >>> 0; });
  pages.forEach(packPage); return { pages, paper: pg, more };
}
