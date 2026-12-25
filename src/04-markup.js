/* ───────────── разметка конспекта → блоки ─────────────
   Описание для пользователя — docs/SYNTAX.md. Любой обычный текст без разметки остаётся обычным текстом. */
const INK_WORDS = { 'красн': 'red', 'зел': 'green', 'син': 'blue', 'черн': 'black', 'чёрн': 'black', 'чорн': 'black', 'фиолет': 'violet', 'фіолет': 'violet', 'каранд': 'pencil', 'олівц': 'pencil', 'red': 'red', 'green': 'green', 'blue': 'blue', 'black': 'black', 'violet': 'violet', 'pencil': 'pencil', 'червон': 'red' };
const inkByWord = w => { w = w.toLowerCase(); for (const k in INK_WORDS) if (w.startsWith(k)) return INK_WORDS[k]; return null; };

// строка → [{t:'text'|'math'|'ins'|'note', s, style}]
let _run = 0;
function parseInline(src, style = {}) {
  const out = []; let buf = ''; const flush = () => { if (buf) out.push({ t: 'text', s: buf, style }); buf = ''; };
  const pair = (i, m) => { const j = src.indexOf(m, i + m.length); return j > i + m.length ? j : -1; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i], two = src.substr(i, 2);
    if (c === '\\' && i + 1 < src.length && /[\\*_=~$\[\]{}|#>-]/.test(src[i + 1])) { buf += src[++i]; continue; }
    if (c === '$') { const j = src.indexOf('$', i + 1); if (j > i + 1) { flush(); out.push({ t: 'math', s: src.slice(i + 1, j), style }); i = j; continue; } }
    let hit = false;
    for (const [m, k] of [['**', 'b'], ['__', 'u'], ['==', 'm'], ['~~', 'x']]) if (two === m) { const j = pair(i, m); if (j > 0) { flush(); out.push(...parseInline(src.slice(i + 2, j), { ...style, [k]: ++_run })); i = j + 1; hit = true; } break; }
    if (hit) continue;
    if (two === '[[') { const j = src.indexOf(']]', i + 2); if (j > 0) { flush(); out.push({ t: 'note', s: src.slice(i + 2, j).trim(), style: {} }); i = j + 1; continue; } }
    if (two === '{+') { const j = src.indexOf('+}', i + 2); if (j > 0) { flush(); out.push({ t: 'ins', s: src.slice(i + 2, j).trim(), style }); i = j + 1; continue; } }
    if (c === '{') { const m = /^\{([а-яёіїєґa-z]+)\s*:\s?/i.exec(src.slice(i)), ink = m && inkByWord(m[1]); if (ink) { let d = 1, j = i + 1; for (; j < src.length && d; j++) { if (src[j] === '{') d++; else if (src[j] === '}') d--; } if (!d) { flush(); out.push(...parseInline(src.slice(i + m[0].length, j - 1), { ...style, ink })); i = j - 1; continue; } } }
    buf += c;
  }
  flush(); return out;
}

// картинка: ![подпись](имя) или ![подпись|90](имя), число — ширина в миллиметрах
const PIC_LINE = /^!\[([^\]]*)\]\(([^)]+)\)$/, picOf = m => { const [, a, b] = /^(.*?)(?:\|\s*(\d+(?:[.,]\d+)?)\s*(?:мм|mm)?)?$/.exec(m[1]); return { cap: a.trim(), name: m[2].trim(), w: b ? Math.max(8, Math.min(260, +b.replace(',', '.'))) : 0 }; };
function parseMarkup(text) {
  const L = text.replace(/\r/g, '').replace(/\t/g, '  ').split('\n'), out = []; _run = 0;
  const block = (i, stop, into) => {
    for (; i < L.length; i++) {
      const s = L[i], t = s.trim(); if (stop && stop(t)) return i;
      let m;
      if (!t) { into.push({ t: 'blank' }); continue; }
      if ((m = /^```\s*(\S*)\s*(.*)$/.exec(t))) { const b = []; let j = i + 1; while (j < L.length && L[j].trim() !== '```') b.push(L[j++]); into.push({ t: 'fig', kind: figKind(m[1]), title: m[2], src: b }); i = j; continue; }
      if (/^:::\s*\S/.test(t)) { const kids = []; const j = block(i + 1, q => /^:::\s*$/.test(q), kids); into.push({ t: 'frame', kids }); i = j; continue; }
      if ((m = /^(#{1,3})\s+(.+)$/.exec(t))) { into.push({ t: 'head', n: m[1].length, c: parseInline(m[2].replace(/\s+#+$/, '')) }); continue; }
      if (/^={3,}$/.test(t)) { into.push({ t: 'break' }); continue; }
      if (/^(-{3,}|\*{3,}|—{3,})$/.test(t)) { into.push({ t: 'rule' }); continue; }
      if ((m = /^\$\$(.*)$/.exec(t))) { let b = m[1]; if (/\$\$$/.test(b) && b.length > 1) b = b.replace(/\$\$$/, ''); else { while (++i < L.length && !/\$\$\s*$/.test(L[i])) b += ' ' + L[i]; if (i < L.length) b += ' ' + L[i].replace(/\$\$\s*$/, ''); } into.push({ t: 'math', s: b.trim() }); continue; }
      if ((m = PIC_LINE.exec(t))) { const q = picOf(m); into.push({ t: 'fig', kind: 'pic', ...q, src: [] }); continue; }
      if (/^\|.*\|$/.test(t)) { const rows = []; let head = false; while (i < L.length && /^\|.*\|$/.test(L[i].trim())) { const cells = splitCells(L[i].trim()); if (cells.every(c => /^:?-{2,}:?$/.test(c.trim()))) head = rows.length === 1; else rows.push(cells.map(c => parseInline(c.trim()))); i++; } i--; into.push({ t: 'table', rows, head }); continue; }
      if ((m = /^>>\s*(.+)$/.exec(t))) { into.push({ t: 'par', align: 'right', c: parseInline(m[1]) }); continue; }
      if ((m = /^><\s*(.+)$/.exec(t))) { into.push({ t: 'par', align: 'center', c: parseInline(m[1]) }); continue; }
      if ((m = /^>\s*(.+)$/.exec(t))) { const b = [m[1]]; while (i + 1 < L.length && /^>\s*[^>\s<]/.test(L[i + 1].trim())) b.push(L[++i].trim().replace(/^>\s*/, '')); into.push({ t: 'quote', c: parseInline(b.join(' ')) }); continue; }
      if ((m = /^(\s*)(?:[-*•–]\s+)?\[([ xхXХ\-~])\]\s+(.+)$/.exec(s))) { into.push({ t: 'item', d: Math.min(3, m[1].length >> 1), mark: /[xх]/i.test(m[2]) ? '☑' : /[-~]/.test(m[2]) ? '☒' : '☐', c: parseInline(m[3]) }); continue; }
      if ((m = /^(\s*)([-*•–])\s+(.+)$/.exec(s))) { into.push({ t: 'item', d: Math.min(3, m[1].length >> 1), mark: '-', c: parseInline(m[3]) }); continue; }
      if ((m = /^(\s*)(\d{1,3}|[а-яa-z])([.)])\s+(.+)$/i.exec(s)) && (/\d/.test(m[2]) || m[3] === ')')) { into.push({ t: 'item', d: Math.min(3, m[1].length >> 1), mark: m[2] + m[3], c: parseInline(m[4]) }); continue; }
      into.push({ t: 'par', c: parseInline(t) });
    }
    return i;
  };
  block(0, null, out); return out;
}
const splitCells = t => { const o = []; let b = '', m = false; for (const c of t.slice(1, -1)) { if (c === '$') m = !m; if (c === '|' && !m) { o.push(b); b = ''; } else b += c; } o.push(b); return o; };
const FIG_WORDS = [['circ', /^(цеп|схема-цеп|электр|ланцюг|circuit)/], ['notes', /^(нот|music|мелод)/], ['mol', /^(молек|структурн|вещест|речов|mol|smiles)/], ['graph', /^(граф|graph|plot)/], ['scheme', /^(схема|scheme|mermaid|flow|блок)/], ['draw', /^(рис|малюн|draw)/], ['geom', /^(геом|чертеж|чертёж|кресл|фигур|фігур|тело|тіло|geom)/]];
const figKind = w => { w = (w || '').toLowerCase(); const k = FIG_WORDS.find(q => q[1].test(w)); return k ? k[0] : 'code'; };

/* ───────────── сокращения, как пишут на лекции ───────────── */
const ABBR = [ // [слово, сокращение, насколько это привычно: 1 — почти всегда]
  ['так как', 'т.к.', 1], ['то есть', 'т.е.', 1], ['и так далее', 'и т.д.', 1], ['и тому подобное', 'и т.п.', 1], ['таким образом', 'т.о.', .8], ['в том числе', 'в т.ч.', .8], ['например', 'напр.', .8], ['смотри', 'см.', .7],
  ['который', 'к-рый', .7], ['которая', 'к-рая', .7], ['которое', 'к-рое', .7], ['которые', 'к-рые', .7], ['которого', 'к-рого', .6], ['которых', 'к-рых', .6], ['количество', 'кол-во', .9], ['количества', 'кол-ва', .9],
  ['уравнение', 'ур-е', .7], ['уравнения', 'ур-я', .7], ['функция', 'ф-ция', .7], ['функции', 'ф-ции', .7], ['функцию', 'ф-цию', .7], ['определение', 'опр.', .6], ['производство', 'пр-во', .6], ['государство', 'гос-во', .6], ['государства', 'гос-ва', .6], ['правительство', 'прав-во', .4],
  ['общество', 'об-во', .5], ['общества', 'об-ва', .5], ['человек', 'чел.', .5], ['примерно', '≈', .5], ['больше', '>', .25], ['меньше', '<', .25], ['равно', '=', .4], ['следовательно', '⇒', .6], ['значит', '⇒', .3], ['век', 'в.', .5], ['веке', 'в.', .5], ['века', 'в.', .4], ['год', 'г.', .4], ['году', 'г.', .5], ['годы', 'гг.', .5], ['годах', 'гг.', .5],
  ['температура', 'темп-ра', .4], ['температуры', 'темп-ры', .4], ['свойство', 'св-во', .6], ['свойства', 'св-ва', .6], ['вещество', 'в-во', .7], ['вещества', 'в-ва', .7], ['множество', 'мн-во', .6], ['множества', 'мн-ва', .6], ['пространство', 'пр-во', .3], ['доказательство', 'док-во', .8], ['литература', 'лит-ра', .4], ['процент', '%', .5], ['процентов', '%', .7], ['максимальный', 'макс.', .5], ['минимальный', 'мин.', .5],
  ['тому що', 'т.щ.', .5], ['тобто', 'т.б.', .3], ['наприклад', 'напр.', .8], ['кількість', 'к-ть', .9], ['рівняння', 'р-ня', .6], ['функція', 'ф-ція', .7], ['функції', 'ф-ції', .7], ['речовина', 'реч-на', .5], ['суспільство', 'сусп-во', .5], ['дивись', 'див.', .7], ['року', 'р.', .5], ['століття', 'ст.', .6]
];
const _abbr = ABBR.map(([a, b, k]) => [new RegExp('(^|[^\\p{L}])(' + a.replace(/ /g, '\\s+') + ')(?![\\p{L}-])', 'giu'), b, k]);
function abbreviate(s, level, r) {
  if (!(level > 0)) return s;
  for (const [re, b, k] of _abbr) s = s.replace(re, (all, p, w) => { if (!r.p(Math.min(1, level * 1.35 * k))) return all; const up = w[0] !== w[0].toLowerCase() && /^\p{L}/u.test(b); return p + (up ? b[0].toUpperCase() + b.slice(1) : b); });
  return s.replace(/\.{2}(?!\.)/g, '.');
}
