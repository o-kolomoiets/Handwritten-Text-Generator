/* ───────────── окно редакторов: рисунок, формула, график, таблица, схема, чертёж ─────────────
   Каждый редактор: { title, fence, open(root, src, changed, at) → { get, empty, focus, close, key, esc } }. В текст попадает обычная разметка. */
const EDS = {}; let ED = null, EDat = null, EDsrc = '', EDsure = 0, _ew = null, _ewk = '';
// просмотр пишется тем же почерком, что и весь конспект
function edWriter() { const w = writerOf(), k = JSON.stringify([w.seed, w.style, w.slant, w.join, w.hand, w.profile?.id, w.profile?.rev]); if (k !== _ewk) { _ewk = k; _ew = handOf(w, w.profile ? profileGlyphs(w.profile) : null); } return _ew; }
const edSt = () => ({ ...S, accent: 'none', pics: pics() }), edSay = t => { $('edMsg').textContent = t; };
// start — с чего начать, если это новая вставка или другой вид старой
function openEditor(kind, at, start) {
  const D = EDS[kind], src = typeof start === 'string' ? start : at ? at.src : ''; EDat = at || null; EDsure = 0; $('edT').textContent = D.title; $('edOk').textContent = at ? 'Сохранить' : 'Вставить'; $('edX').textContent = 'Отмена'; $('edDel').hidden = !at; edSay(''); $('ed').className = 'k-' + kind; $('edB').innerHTML = ''; $('ed').showModal(); EDsrc = null;
  try { ED = D.open($('edB'), src, () => { EDsure = 0; $('edX').textContent = 'Отмена'; $('edOk').disabled = !ED || ED.empty(); }, at, start); } catch (e) { $('ed').close(); note('Не получилось открыть редактор: ' + (e.message || e)); console.error(e); return; }
  EDsrc = start ? '' : JSON.stringify(ED.get()); $('edOk').disabled = ED.empty(); $('edB').scrollTop = 0; ED.focus?.();
}
const fenceOf = (kind, s, at) => { const h = at?.head || '```' + EDS[kind].fence; return h + '\n' + s + '\n```'; };
function edDone() {
  if (!ED || ED.empty()) return; const kind = $('ed').className.slice(2), g = ED.get(true), at = EDat, full = typeof g === 'object' ? g.inline : EDS[kind].fence ? fenceOf(kind, g, at) : g; edClose(); TX.focus({ preventScroll: true });
  if (at) { TX.setSelectionRange(at.a, at.b); const v = TX.value, block = !(typeof g === 'object'), was = at.inline; if (was && block) { const pre = v[at.a - 1] && v[at.a - 1] !== '\n' ? '\n' : '', post = v[at.b] && v[at.b] !== '\n' ? '\n' : ''; insert(pre + full + post); } else insert(full); }
  else if (typeof g === 'object') insert(full); else blockS(full)();
}
function edClose() { ED?.close?.(); ED = null; $('ed').close(); $('edB').innerHTML = ''; }
function edCancel() { if (ED && JSON.stringify(ED.get()) !== EDsrc && !EDsure) { EDsure = 1; $('edX').textContent = 'Точно не сохранять?'; return; } edClose(); }
function initEditors() {
  $('edOk').onclick = edDone; $('edX').onclick = edCancel; $('edDel').onclick = () => { const at = EDat; edClose(); if (!at) return; TX.focus({ preventScroll: true }); const v = TX.value; let b = at.b; if (!at.inline && v[b] === '\n') b++; TX.setSelectionRange(at.a, b); insert(''); };
  $('ed').addEventListener('cancel', e => { e.preventDefault(); if (!ED?.esc?.()) edCancel(); }); $('ed').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); edDone(); return; } ED?.key?.(e); });
  $('ins').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { const q = INS[+b.dataset.n]; openEditor(q.kind, q); } };
}
// вставить новое или, если курсор стоит внутри такого же блока, открыть его
const editBlock = kind => () => { const p = TX.selectionStart, same = q => q.kind === kind || kind === 'math' && q.kind === 'tex' || kind === 'chem' && q.kind === 'mol', at = p === TX.selectionEnd && insertsOf(TX.value).find(q => same(q) && p > q.a && p < q.b), s = TX.value.slice(p, TX.selectionEnd); if (!at && kind === 'math' && s && !s.includes('\n')) { openEditor('math', { kind: 'tex', inline: true, a: p, b: TX.selectionEnd, src: s.replace(/^\$+|\$+$/g, '') }); return; } openEditor(at ? at.kind : kind, at || null); };

/* список вставок под текстом: миниатюра открывает редактор */
let INS = [], insT = 0, insSee = null; const NAMES = { draw: 'Рисунок', graph: 'График', scheme: 'Схема', geom: 'Чертёж', table: 'Таблица', math: 'Формула', tex: 'Формула', chem: 'Химия', mol: 'Молекула', circ: 'Цепь', notes: 'Ноты', pic: 'Картинка' };
const insLater = () => { clearTimeout(insT); insT = setTimeout(insShow, 350); };
function insShow() {
  INS = insertsOf(TX.value); const box = $('ins'), p = TX.selectionStart, M = 150; let from = 0; if (INS.length > M) { const k = INS.findIndex(q => q.b >= p); from = Math.max(0, Math.min(INS.length - M, (k < 0 ? INS.length : k) - (M >> 1))); } const L = INS.slice(from, from + M); $('insW').hidden = !INS.length; $('insN').textContent = plural(INS.length, 'вставка', 'вставки', 'вставок') + ': нажмите, чтобы изменить';
  const key = q => q.kind + '\n' + TX.value.slice(q.a, q.b), old = new Map(); for (const b of box.children) old.set(b._k, b); insSee ??= new IntersectionObserver(E => { for (const e of E) if (e.isIntersecting && !e.target._ok) { const b = e.target; b._ok = 1; const q = INS[+b.dataset.n]; if (!q) continue; let s = ''; try { const t = TX.value.slice(q.a, q.b); s = previewSvg(q.inline ? '$' + t + '$' : t, edWriter(), edSt()).svg; } catch (x) {} b.innerHTML = s || '?'; } }, { root: box, rootMargin: '300px' });
  const kids = L.map((q, i) => { const k = key(q); let b = old.get(k); if (b) old.delete(k); else { b = document.createElement('button'); b.type = 'button'; b._k = k; insSee.observe(b); } b.dataset.n = from + i; b.title = b.ariaLabel = NAMES[q.kind]; return b; }); for (const b of old.values()) insSee.unobserve(b); box.replaceChildren(...kids);
}
