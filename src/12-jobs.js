/* ───────────── задания: одинаковы для фонового потока, страницы и командной строки ─────────────
   m = { text, st, w: { seed, slant, join, hand, profile }, view, want: 'ink' | 'image' | 'svg' | 'gcode' | 'info', dpi, size } */
let _key = '', _L = null, _W = null, _pk = '', _own = null;
const LAYOUT_KEYS = ['paper', 'size', 'mess', 'speed', 'wave', 'space', 'errors', 'take', 'indent', 'dense', 'sides', 'tired', 'abbr', 'ink', 'mark', 'accent', 'ruler', 'nums', 'chap', 'fix', 'dry', 'bind', 'punch'];
// need — сколько страниц нужно сейчас. Полная вёрстка огромного текста идёт отдельно, картинка её не ждёт
const needOf = m => { const v = m.view || 0, spread = m.st.look === 'photo' && resolveShot(m.st).scene === 'spread'; return (spread && m.st.sides ? 2 * v : v) + 3; };
const handOf = (w, own) => { const o = {}; for (const q of ['style', 'slant', 'join', 'hand']) if (w[q] !== undefined) o[q] = w[q]; if (w.hand === 'mine' && own) { o.own = own; o.slant = own.slant || 0; } return makeWriter(w.seed, o); };
function pageSet(m) {
  const s = m.pics ? { ...m.st, pics: m.pics } : m.st, pk = m.w.profile ? String(m.w.profile.id || 1) + (m.w.profile.rev || 0) : ''; if (pk !== _pk) { _own = m.w.profile ? profileGlyphs(m.w.profile) : null; _pk = pk; }
  const k = JSON.stringify([m.text, m.pv || 0, m.w.seed, m.w.style, m.w.slant, m.w.join, m.w.hand, pk, LAYOUT_KEYS.map(q => s[q])]);
  const lim = m.quick && m.text.length > 12000 ? needOf(m) : 0; if (k !== _key || (_L.more && (!lim || _L.pages.length < lim))) { _W = handOf(m.w, _own); _L = layout(m.text, _W, s, lim); _key = k; }
  return _L;
}
function inkOf(m, i, dpi) { const L = _L, p = L.pages[i]; if (!p) return null; const s = dpi / 25.4, w = Math.round(L.paper.w * s), h = Math.round(L.paper.h * s), Fw = Math.round(L.paper.w * FIXS), Fh = Math.round(L.paper.h * FIXS); return { D: inkLayer(strokesOf(p, _W, m.st), p, m.st, s, w, h), w, h, s, F: m.st.look === 'clear' ? null : fixLayer(p.fix, FIXS, Fw, Fh), Fw, Fh }; }
function run(m) {
  const L = pageSet(m), V = viewOf(m.st, L.pages.length, m.view || 0), st = { ...m.st, leaf: V.v }, P = L.pages[V.main] || L.pages[0], out = { pages: L.pages.length, more: L.more, view: V, paper: st.paper, low: V.main < 0 ? 25 : P.low, side: V.main < 0 ? null : P.side };
  if (m.want === 'info') return [out, []];
  if (m.want === 'svg' || m.want === 'gcode') { const i = V.main >= 0 ? V.main : V.left, S = strokesOf(L.pages[i], _W, st); return [{ ...out, text: m.want === 'svg' ? toSVG(S, L.pages[i], L.paper) : toGcode(S, L.pages[i], L.paper, m.plot) }, []]; }
  if (m.want === 'plot') { const i = V.main >= 0 ? V.main : V.left; return [{ ...out, h: L.paper.h, w: L.paper.w, parts: plotParts(strokesOf(L.pages[i], _W, st), L.pages[i], L.paper, m.plot) }, []]; }
  if (m.want === 'ink') { out.D = V.main >= 0 ? inkOf(m, V.main, m.dpi) : null; if (V.spread) out.DP = V.left >= 0 ? inkOf(m, V.left, m.dpi) : null; if (m.all) Object.assign(out, extras(m, V)); return [out, [out.D, out.DP, out.DB].filter(Boolean).flatMap(q => q.F ? [q.D.buffer, q.F.buffer] : [q.D.buffer])]; }
  const S = i => i >= 0 ? strokesOf(L.pages[i], _W, st) : null;
  const R = st.look === 'photo' ? renderPhoto(i => i >= 0 ? { strokes: S(i), page: L.pages[i] } : null, V, st, m.size, out.low) : render(S(V.main), P, st, m.dpi); return [{ ...out, w: R.w, h: R.h, buf: R.img.buffer, mm: R.mm || [L.paper.w, L.paper.h] }, [R.img.buffer]];
}
// соседние страницы: просвечивают с оборота и видны через корешок
function extras(m, V) { if (m.st.look !== 'photo') return {}; const o = { DB: V.back >= 0 ? inkOf(m, V.back, 132) : null }; if (!V.spread) o.DP = V.left >= 0 ? inkOf(m, V.left, 132) : null; return o; }
