/* ───────────── редактор формул: формула собирается из окошек, LaTeX знать не нужно ─────────────
   Ряд — { a: [узлы] }. Узел: { t: 'c', c } — знак; { t, k: [ряды] } — дробь, корень, степень и так далее. */
const Row = (a = []) => ({ a }), mc = c => ({ t: 'c', c }), kidsOf = n => (n.k || []).filter(Boolean);
const TEX_OF = (() => { const o = { 'ℝ': '\\mathbb{R}', 'ℕ': '\\mathbb{N}', 'ℤ': '\\mathbb{Z}', 'ℚ': '\\mathbb{Q}', 'ℂ': '\\mathbb{C}', '⌊': '\\lfloor ', '⌋': '\\rfloor ', '⌈': '\\lceil ', '⌉': '\\rceil ', '☐': '☐', '−': '-', '–': '-', '∅': '\\varnothing ', '°': '^\\circ ', '′': "'", '∥': '\\parallel ', '…': '\\ldots ' }; for (const M of [MSYM, MBIN, MREL]) for (const k in M) if (!o[M[k]] && !/^[a-z]$/i.test(M[k])) o[M[k]] = '\\' + k + ' '; for (const c of '{}%$&#_') o[c] = '\\' + c; return o; })();
const FN_WORDS = new Set([...MFN]), WORDS = { sqrt: 'sqrt', 'корень': 'sqrt', sum: '∑', 'сумма': '∑', prod: '∏', int: '∫', 'интеграл': '∫', inf: '∞', infinity: '∞', 'бесконечность': '∞', pi: 'π', vec: 'vec', 'вектор': 'vec', deg: '°', 'градус': '°', partial: '∂', nabla: '∇', 'дробь': 'frac', frac: 'frac', 'система': 'cases', 'матрица': 'pmatrix' };
for (const g of 'alpha beta gamma delta epsilon theta lambda mu nu xi rho sigma tau phi psi omega eta zeta Gamma Delta Theta Lambda Sigma Phi Psi Omega'.split(' ')) WORDS[g] = MSYM[g]; Object.assign(WORDS, { 'альфа': 'α', 'бета': 'β', 'гамма': 'γ', 'дельта': 'δ', 'омега': 'ω', 'сигма': 'σ', 'лямбда': 'λ', 'тета': 'θ', 'фи': 'φ' });
const COMBO = { '<=': '≤', '>=': '≥', '!=': '≠', '->': '→', '=>': '⇒', '+-': '±', '~=': '≈', '...': '…', '<>': '≠' };
const cyr = c => /[а-яёіїєґ]/i.test(c), tall = n => n.k && (/frac|mat|big|root/.test(n.t) || kidsOf(n).some(r => r.a.some(tall)));

function rowTex(R) {
  const A = R.a; let s = ''; const cmd = q => { s += q; }; const br = { '(': ')', '[': ']' };
  // скобки вокруг высокого содержимого растут вместе с ним
  const open = new Map(), close = new Set(); { const st = []; A.forEach((n, i) => { if (n.t !== 'c') return; if (br[n.c]) st.push(i); else if (st.length && br[A[st[st.length - 1]].c] === n.c) { const j = st.pop(); if (A.slice(j + 1, i).some(tall)) { open.set(j, 1); close.add(i); } } }); }
  for (let i = 0; i < A.length; i++) {
    const n = A[i], k = n.k ? n.k.map(r => r ? rowTex(r) : '') : [];
    if (n.t === 'c') { if (cyr(n.c)) { let w = ''; while (i < A.length && A[i].t === 'c' && (cyr(A[i].c) || /[ .,\-]/.test(A[i].c) && A[i + 1]?.t === 'c' && cyr(A[i + 1].c))) w += A[i++].c; i--; s += `\\text{${w}}`; continue; } if (n.c === ' ') { s += '\\;'; continue; } if (open.has(i)) s += '\\left'; if (close.has(i)) s += '\\right'; s += TEX_OF[n.c] || n.c; continue; }
    const sc = q => /^[0-9a-zA-Z]$/.test(q) ? q : `{${q}}`, low = (a, b) => (n.k[0] && a ? '_' + sc(a) : '') + (n.k[1] && b ? '^' + sc(b) : '');
    switch (n.t) {
      case 'fn': cmd('\\' + n.s + ' '); break; case 'lim': cmd('\\' + n.s + (k[0] ? `_{${k[0]}}` : '') + ' '); break; case 'big': cmd({ '∑': '\\sum', '∏': '\\prod', '∫': '\\int', '∫∫': '\\iint', '∫∫∫': '\\iiint', '∮': '\\oint' }[n.c] + low(k[0], k[1]) + ' '); break;
      case 'frac': cmd(`\\frac{${k[0]}}{${k[1]}}`); break; case 'sqrt': cmd(`\\sqrt{${k[0]}}`); break; case 'root': cmd(`\\sqrt[${k[0]}]{${k[1]}}`); break;
      case 'ss': if (!s) s += '{}'; cmd(low(k[0], k[1])); break; case 'par': { const d = c => ({ '{': '\\{', '}': '\\}', '∥': '\\|', '': '.', '<': '\\langle ', '>': '\\rangle ', '⌊': '\\lfloor ', '⌋': '\\rfloor ', '⌈': '\\lceil ', '⌉': '\\rceil ' })[c] || c; cmd(`\\left${d(n.l)}${k[0]}\\right${d(n.r)}`); break; }
      case 'mat': { const o = []; for (let r = 0; r < n.rows; r++) o.push(k.slice(r * n.cols, (r + 1) * n.cols).join(' & ')); cmd(n.e === 'substack' ? `\\substack{${o.join(' \\\\ ')}}` : `\\begin{${n.e}}${n.e === 'array' ? `{${n.cs || 'c'.repeat(n.cols)}}` : ''}${n.H?.includes(0) ? '\\hline ' : ''}${o.map((s, r) => s + (r < o.length - 1 ? ' \\\\ ' : n.H?.includes(r + 1) ? ' \\\\ ' : '') + (n.H?.includes(r + 1) ? '\\hline ' : '')).join('')}\\end{${n.e}}`); break; }
      case 'acc': cmd(`\\${n.v}{${k[0]}}`); break; case 'box': cmd(`\\boxed{${k[0]}}`); break; case 'brace': cmd(`\\${n.up ? 'over' : 'under'}brace{${k[0]}}${k[1] ? `${n.up ? '^' : '_'}{${k[1]}}` : ''}`); break; case 'over': cmd(`\\${n.up ? 'over' : 'under'}set{${k[0]}}{${k[1]}}`); break; case 'ink': cmd(`\\textcolor{${n.ink}}{${k[0]}}`); break; case 'raw': cmd(n.s); break;
    }
  }
  return s.replace(/ +/g, ' ').replace(/ (?=[}\]&)])/g, '').trim();
}
function rowOfAst(L) {
  const o = [], R = L2 => rowOfAst(L2 || []), txt = s => { for (const c of s) o.push(mc(c)); };
  for (const n of L) switch (n.t) {
    case 'num': txt(n.s); break; case 'sym': o.push(mc(n.c === '–' ? '-' : n.c)); break; case 'text': if (o.length && o[o.length - 1].t === 'c' && cyr(o[o.length - 1].c)) txt(' '); txt(n.s); break; case 'fn': o.push({ t: 'fn', s: n.s }); break; case 'lim': o.push({ t: 'lim', s: n.s, k: [R(n.lo)] }); break; case 'big': o.push({ t: 'big', c: n.c, k: [R(n.lo), R(n.hi)] }); break;
    case 'grp': if (n.ce !== undefined) o.push({ t: 'raw', s: `\\ce{${n.ce}}`, h: n.ce }); else o.push(...R(n.a).a); break; case 'xarr': o.push({ t: 'raw', s: `\\x${n.k === '<-' ? 'left' : 'right'}arrow${n.lo ? `[${rowTex(R(n.lo))}]` : ''}{${n.hi ? rowTex(R(n.hi)) : ''}}`, h: '⟶' }); break; case 'brace': o.push({ t: 'brace', up: n.up, k: [R(n.a), R(n.up ? n.hi : n.lo)] }); break; case 'over': o.push({ t: 'over', up: n.up, k: [R(n.a), R(n.b)] }); break; case 'ink': o.push({ t: 'ink', ink: n.ink, k: [R(n.a)] }); break; case 'ss': o.push(...R([n.b]).a, ...(n.hi && !n.lo && n.hi.length === 1 && n.hi[0].c === '∘' ? [mc('°')] : [{ t: 'ss', k: [n.lo ? R(n.lo) : null, n.hi ? R(n.hi) : null] }])); break; case 'frac': o.push({ t: 'frac', k: [R(n.a), R(n.b)] }); break; case 'sqrt': o.push(n.n ? { t: 'root', k: [R(n.n), R(n.a)] } : { t: 'sqrt', k: [R(n.a)] }); break;
    case 'par': if (/^[()[\]]$/.test(n.l) && /^[()[\]]$/.test(n.r)) { o.push(mc(n.l), ...R(n.a).a, mc(n.r)); break; } o.push({ t: 'par', l: n.l === '.' ? '' : n.l, r: n.r === '.' ? '' : n.r, k: [R(n.a)] }); break; case 'mat': { const cols = Math.max(1, ...n.rows.map(r => r.length)); o.push({ t: 'mat', e: n.e, H: n.H, cs: n.cs, rows: n.rows.length, cols, k: n.rows.flatMap(r => Array.from({ length: cols }, (_, j) => R(r[j]))) }); break; }
    case 'acc': o.push({ t: 'acc', v: n.k, k: [R(n.a)] }); break; case 'box': o.push({ t: 'box', k: [R(n.a)] }); break; case 'sp': if (n.w >= 26 && o.length) o.push(mc(' ')); break;
  }
  return Row(o);
}
const texRow = s => rowOfAst(parseMath(s));

// ряд → HTML; у каждого знака и окошка есть номер, чтобы попасть в него мышью
function rowHtml(R, X) {
  const id = X.rows.push(R) - 1, at = X.cur && X.cur.row === R ? X.cur.i : -1, car = '<i class="car"></i>'; let s = '';
  R.a.forEach((n, i) => { if (i === at) s += car; X.up.set(n, [R, i]); s += `<span class="n" data-r="${id}" data-n="${i}">${nodeHtml(n, X, R, i)}</span>`; }); if (at === R.a.length) s += car;
  return `<span class="r${R.a.length ? '' : ' e'}" data-r="${id}">${s}</span>`;
}
function nodeHtml(n, X, R, i) {
  const k = (n.k || []).map((r, j) => { if (!r) return ''; X.par.set(r, [n, j, R, i]); return rowHtml(r, X); }), brace = r => `<svg viewBox="0 0 10 40" preserveAspectRatio="none"><path d="${r ? 'M1 .5C6 .5 5 5 5 10s0 9 4.500 10C5 21 5 25 5 30s1 9.500-4 9.500' : 'M9 .5C4 .5 5 5 5 10s0 9-4.500 10C5 21 5 25 5 30s-1 9.500 4 9.500'}"/></svg>`;
  switch (n.t) {
    case 'c': { const c = n.c; if (/[a-zα-ω]/i.test(c) && !cyr(c)) return `<em>${esc(c)}</em>`; if (/[=<>≤≥≠≈≡→⇒⇔↔∈∉⊂⊃⊥∥]/.test(c)) return `<b class="re">${esc(c)}</b>`; if (/[-+±∓⋅×÷∪∩]/.test(c)) return `<b class="bi">${c === '-' ? '−' : esc(c)}</b>`; if (c === ',') return ',&thinsp;'; return c === ' ' ? '&nbsp;' : esc(c); }
    case 'fn': return `<span class="fn">${n.s}</span>`; case 'lim': return `<span class="v"><span class="fn">${n.s}</span><small>${k[0]}</small></span>`; case 'big': return /[∫∮]/.test(n.c) ? `<span class="in"><span class="op">${n.c}</span><span class="ss"><small>${k[1]}</small><small>${k[0]}</small></span></span>` : `<span class="v"><small>${k[1]}</small><span class="op">${n.c}</span><small>${k[0]}</small></span>`;
    case 'frac': return `<span class="fr"><span>${k[0]}</span><span>${k[1]}</span></span>`; case 'sqrt': return `<span class="sq"><svg viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M0 12l3-1.500 3 8L10 .5"/></svg><span>${k[0]}</span></span>`; case 'root': return `<small class="ri">${k[0]}</small><span class="sq"><svg viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M0 12l3-1.500 3 8L10 .5"/></svg><span>${k[1]}</span></span>`;
    case 'ss': return `<span class="ss${k[0] && k[1] ? '' : k[1] ? ' up' : ' dn'}">${k[1] ? `<small>${k[1]}</small>` : ''}${k[0] ? `<small>${k[0]}</small>` : ''}</span>`;
    case 'par': return `<span class="pa ${{ '|': 'li', '∥': 'li2', '{': 'cu' }[n.l] || (n.l ? '' : 'no')}">${n.l === '{' ? brace(0) : ''}<span>${k[0]}</span>${n.r === '}' ? brace(1) : ''}</span>`;
    case 'mat': { const c = { pmatrix: 'ro', bmatrix: 'sqb', vmatrix: 'li', cases: 'cs' }[n.e] || ''; return `<span class="ma ${c}">${n.e === 'cases' ? brace(0) : ''}<span style="grid-template-columns:repeat(${n.cols},auto)">${k.map(q => `<span>${q}</span>`).join('')}</span></span>`; }
    case 'acc': return `<span class="ac ${n.v}">${n.v === 'vec' || n.v === 'overrightarrow' ? '<i>→</i>' : n.v === 'hat' ? '<i>ˆ</i>' : n.v === 'dot' ? '<i>˙</i>' : n.v === 'tilde' ? '<i>˜</i>' : ''}${k[0]}</span>`; case 'box': return `<span class="bx">${k[0]}</span>`; case 'raw': return `<span class="rw">${esc(n.h)}</span>`; case 'ink': return `<span style="color:${HEX[n.ink] || 'inherit'}">${k[0]}</span>`; case 'over': return n.up ? `<span class="v"><small>${k[0]}</small>${k[1]}</span>` : `<span class="v">${k[1]}<small>${k[0]}</small></span>`; case 'brace': return `<span class="v bc${n.up ? ' up' : ''}">${n.up ? `<small>${k[1]}</small><i></i>${k[0]}` : `${k[0]}<i></i><small>${k[1]}</small>`}</span>`;
  } return '';
}
const showRow = R => rowHtml(R, { rows: [], up: new Map(), par: new Map(), cur: null });

// кнопка — это кусок формулы; ? — куда встанет курсор
const MPAL = {
  'Главное': ['\\frac{a}{b}', 'x^{n}', 'x_{n}', '\\sqrt{x}', '\\sqrt[3]{x}', '(x)', '\\left|x\\right|', '\\vec{a}', '\\overline{x}', '\\begin{cases}a \\\\ b\\end{cases}', '\\begin{pmatrix}a & b \\\\ c & d\\end{pmatrix}', '\\begin{vmatrix}a & b \\\\ c & d\\end{vmatrix}', '\\boxed{x}', '\\underbrace{x}_{n}', '\\begin{align}a &= b \\\\ &= c\\end{align}', '\\sin ', '\\cos ', '\\tg ', '\\ln ', '\\log_{a}'],
  'Анализ': ['\\int', '\\int_{a}^{b}', '\\iint', '\\oint', '\\sum_{i=1}^{n}', '\\prod_{i=1}^{n}', '\\lim_{x \\to 0}', '\\frac{dy}{dx}', '\\frac{\\partial f}{\\partial x}', "f'(x)", '\\Delta x', '\\nabla', '\\infty', '\\arcsin ', '\\arccos ', '\\arctg ', '\\ctg ', '\\lg ', '\\exp '],
  'Знаки': [...'±⋅×÷=≠≈≡≤≥≪≫∝→⇒⇔↦∈∉⊂⊆∪∩∖∅∀∃¬∧∨⊕⊗ℝℕℤℚℂ⊥∥∠△°…⋯⋮⋱′∴{}|[]⌊⌋%'], 'Буквы': [...'αβγδεζηθλμνξπρστφχψωΓΔΘΛΞΠΣΦΨΩ'],
  'Готовые': ['x_{1,2}=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}', 'a^2+b^2=c^2', '\\sin^2 x+\\cos^2 x=1', 'S=\\frac{1}{2}ab\\sin \\gamma', "(uv)'=u'v+uv'", '\\int_{a}^{b}f(x)dx=F(b)-F(a)', '\\vec{F}=m\\vec{a}', 'E=mc^2', 'S=v_0t+\\frac{at^2}{2}', 'pV=\\nu RT', 'C_n^k=\\frac{n!}{k!(n-k)!}', 'V=\\frac{4}{3}\\pi R^3']
};
EDS.math = EDS.tex = {
  title: 'Формула',
  open(root, src, changed, at) {
    const tag = (/\\tag\*?\{[^}]*\}/.exec(src) || [''])[0]; let R = texRow(src.replace(tag, '')), cur = { row: R, i: R.a.length }, X, undo = [], redo = [], group = 'Главное', inline = at ? at.kind === 'tex' : false, pvT = 0;
    root.innerHTML = `<div class="fo"><div class="fpv" id="fV" aria-live="polite" aria-label="Как будет от руки"></div>
      <div class="fed" id="fE"><div class="fm" id="fM"></div><textarea id="fI" aria-label="Набор формулы" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" rows="1"> </textarea></div>
      <div class="prop"><div class="seg fg">${Object.keys(MPAL).map(g => `<button type="button" data-g="${g}">${g}</button>`).join('')}</div><span class="sp"></span><button type="button" class="btn" id="fU" aria-label="Отменить" title="Отменить, Ctrl+Z">↶</button><button type="button" class="btn" id="fR" aria-label="Вернуть" title="Вернуть, Ctrl+Y">↷</button></div>
      <div class="fpal" id="fP"></div><div class="prop" id="fX" hidden></div>
      <div class="prop"><div class="seg fw"><button type="button" data-in="0">Отдельной строкой</button><button type="button" data-in="1">Внутри текста</button></div><details class="ftx"><summary>Код LaTeX</summary><input class="txt" id="fT" spellcheck="false" aria-label="Код LaTeX"></details></div>
      <p class="hint">Печатайте как на калькуляторе: <kbd>1/2</kbd>, <kbd>x^2</kbd>, <kbd>a_1</kbd>, <kbd>(a+b)/c</kbd>, <kbd>sqrt(x)</kbd>, <kbd>pi</kbd>, <kbd>&lt;=</kbd>. Пробел или стрелка → выводит из окошка.</p></div>`;
    const q = s => root.querySelector(s), I = q('#fI'), snap1 = () => { undo.push(state()); if (undo.length > 300) undo.shift(); redo = []; };
    // состояние для отмены: дерево и путь к курсору
    const pathTo = row => { const p = []; for (;;) { const u = X.par.get(row); if (!u) return p; p.unshift([u[3], u[1]]); row = u[2]; } }, state = () => JSON.stringify([R, pathTo(cur.row), cur.i]), restore = s => { const [r, p, i] = JSON.parse(s); R = r; let row = R; for (const [a, b] of p) row = row.a[a].k[b]; cur = { row, i }; draw(); }, back = (a, b) => { if (a.length) { b.push(state()); restore(a.pop()); } };
    function draw(keep) {
      X = { rows: [], up: new Map(), par: new Map(), cur }; q('#fM').innerHTML = rowHtml(R, X); q('#fU').disabled = !undo.length; q('#fR').disabled = !redo.length; const t = rowTex(R); if (!keep) q('#fT').value = t; I.value = ' '; I.setSelectionRange(1, 1);
      const m = matAt(); q('#fX').hidden = !m; if (m) q('#fX').innerHTML = `<span class="hint">${m.e === 'cases' ? 'Система' : 'Таблица'}:</span><button type="button" class="btn" data-m="r+">+ строка</button><button type="button" class="btn" data-m="r-"${m.rows < 2 ? ' disabled' : ''}>− строка</button><button type="button" class="btn" data-m="c+">+ столбец</button><button type="button" class="btn" data-m="c-"${m.cols < 2 ? ' disabled' : ''}>− столбец</button>`;
      const c = q('.car'), E = q('#fE'); if (c) { const a = c.getBoundingClientRect(), b = E.getBoundingClientRect(); if (a.left < b.left + 20) E.scrollLeft -= b.left + 40 - a.left; else if (a.right > b.right - 20) E.scrollLeft += a.right - b.right + 40; }
      clearTimeout(pvT); pvT = setTimeout(() => { if (!I.isConnected) return; try { const P = t ? previewSvg('$$' + t + '$$', edWriter(), edSt()) : { svg: '' }; q('#fV').innerHTML = P.svg; const s = q('#fV svg'); if (s) { s.style.width = Math.min(100, P.w * 1.15) + '%'; } } catch (e) { q('#fV').textContent = ''; } }, 60); changed();
    }
    const matAt = () => { for (let r = cur.row; ;) { const u = X.par.get(r); if (!u) return null; if (u[0].t === 'mat') return u[0]; r = u[2]; } }, exit = () => { const u = X.par.get(cur.row); if (!u) return false; cur = { row: u[2], i: u[3] + 1 }; return true; };
    const add = (n, into = -1) => { cur.row.a.splice(cur.i, 0, n); if (into >= 0 && n.k?.[into]) { X.par.set(n.k[into], [n, into, cur.row, cur.i]); n.k.forEach((r, j) => r && X.par.set(r, [n, j, cur.row, cur.i])); cur = { row: n.k[into], i: 0 }; } else cur.i++; };
    const fix = () => { X = { rows: [], up: new Map(), par: new Map(), cur }; rowHtml(R, X); };
    // слово перед курсором: sqrt, alpha, sin…
    function word(next = '') {
      const A = cur.row.a; let j = cur.i; while (j > 0 && A[j - 1].t === 'c' && /[a-zа-яё]/i.test(A[j - 1].c)) j--; const w = A.slice(j, cur.i).map(n => n.c).join(''); if (w.length < 2) return false; let s = w, k = j; while (s.length > 1 && !(WORDS[s] || FN_WORDS.has(s) || MLIM.has(s))) { if (cyr(s[0])) return false; s = s.slice(1); k++; } if (s.length < 2) return false;
      A.splice(k, cur.i - k); cur.i = k; const v = WORDS[s]; if (FN_WORDS.has(s) && !v) { add({ t: 'fn', s }); return 'fn'; } if (MLIM.has(s)) { const n = { t: 'lim', s, k: [Row()] }; add(n, next === '_' || next === ' ' ? 0 : -1); if (cur.row === n.k[0]) cur.row.auto = 2; return 'in'; }
      if (v === 'sqrt' || v === 'vec') { const r = Row(); r.auto = 1; add(v === 'sqrt' ? { t: 'sqrt', k: [r] } : { t: 'acc', v, k: [r] }, 0); return 'in'; } if (v === 'frac') { add({ t: 'frac', k: [Row(), Row()] }, 0); return 'in'; } if (v === 'cases' || v === 'pmatrix') { const c = v === 'cases' ? 1 : 2; add({ t: 'mat', e: v, rows: 2, cols: c, k: Array.from({ length: 2 * c }, () => Row()) }, 0); return 'in'; }
      if ('∑∏∫'.includes(v)) { add({ t: 'big', c: v, k: [Row(), Row()] }); return 'big'; } add(mc(v)); return 'c';
    }
    const balance = () => { let d = 0; for (const n of cur.row.a.slice(0, cur.i)) if (n.t === 'c') d += n.c === '(' ? 1 : n.c === ')' ? -1 : 0; return d; };
    function type(c) {
      const A = () => cur.row.a, prev = () => A()[cur.i - 1], live = () => cur.row.auto && cur.row.a.length && !cur.row.par;
      if (!/[a-zа-яё]/i.test(c)) { const w = word(c); if (w === 'in' && c === ' ') return; fix(); }
      if (c === ' ') { const p = prev(); if (p?.t === 'c' && cyr(p.c)) add(mc(' ')); else if (X.par.get(cur.row) && cur.i === A().length && A().length) exit(); return; }
      if (c === '(' && cur.row.auto && !A().length && !cur.row.par) { cur.row.par = 1; return; } if (c === ')' && cur.row.par && balance() <= 0) { cur.row.par = 0; cur.row.auto = 0; exit(); return; }
      // окошко, открытое знаком (степень, индекс, знаменатель), закрывается само, как в калькуляторе; пределы у ∑, ∫ и lim — пробелом
      if (c === ')') while (live() && balance() <= 0 && X.par.get(cur.row)) { cur.row.auto = 0; exit(); }
      if (c === '^' || c === '_') { const u = X.par.get(cur.row); if (live() && u && /^(ss|big|lim)$/.test(u[0].t) && u[1] !== (c === '^' ? 1 : 0)) { cur.row.auto = 0; exit(); } }
      if (/[-+=<>≤≥≠≈→⇒,;/*]/.test(c)) while (cur.row.auto === 1 && live() && balance() <= 0 && !(prev()?.t === 'c' && /[-+=<>!~]/.test(prev().c)) && X.par.get(cur.row)) { cur.row.auto = 0; exit(); }
      if (c === '/') {
        let j = cur.i; const a = A(); const step = () => { const n = a[j - 1]; if (!n) return false; if (n.t === 'c' && n.c === ')') { let d = 0, z = j - 1; for (; z >= 0; z--) if (a[z].t === 'c') { if (a[z].c === ')') d++; else if (a[z].c === '(' && !--d) break; } if (z < 0) return false; j = z; if (a[j - 1]?.t === 'fn') j--; return true; } if (n.t === 'c' && !/[0-9a-zα-ω.,!∞°′]/i.test(n.c) || n.t === 'big' || n.t === 'lim') return false; if (n.t === 'c' && n.c === ',' && !/\d/.test(a[j - 2]?.c || '')) return false; j--; return true; }; while (step());
        let top = a.splice(j, cur.i - j); cur.i = j; if (top.length > 1 && top[0].c === '(' && top[top.length - 1].c === ')') { let d = 0, ok = true; top.forEach((n, i) => { if (n.c === '(') d++; if (n.c === ')') d--; if (!d && i < top.length - 1) ok = false; }); if (ok) top = top.slice(1, -1); } const n = { t: 'frac', k: [Row(top), Row()] }; n.k[1].auto = 1; add(n, top.length ? 1 : 0); return;
      }
      if (c === '^' || c === '_') { const s = c === '^' ? 1 : 0; let n = prev(); if (n && (n.t === 'ss' || n.t === 'big' || n.t === 'lim' && !s)) { n.k[s] ??= Row(); X.par.set(n.k[s], [n, s, cur.row, cur.i - 1]); cur = { row: n.k[s], i: n.k[s].a.length }; } else { n = { t: 'ss', k: [null, null] }; n.k[s] = Row(); add(n, s); } cur.row.auto = n.t === 'ss' ? 1 : 2; return; }
      const two = COMBO[(prev()?.c || '') + c], three = c === '.' && prev()?.c === '.' && A()[cur.i - 2]?.c === '.'; if (three) { A().splice(cur.i - 2, 2); cur.i -= 2; add(mc('…')); return; } if (two) { A().splice(cur.i - 1, 1); cur.i--; add(mc(two)); return; }
      if (c === '"' || c === '\n' || c === '\\' || c === '`' || c === '~' && 0) return; add(mc(c === '*' ? '⋅' : c === "'" || c === '’' ? '′' : c === '−' || c === '–' ? '-' : c));
    }
    const typeAll = s => { snap1(); for (const c of s) { type(c); fix(); } draw(); };
    const paste = s => { s = s.trim().replace(/^\$+|\$+$/g, ''); if (/\\[a-z]|[{}]/i.test(s)) { snap1(); const n = texRow(s).a; cur.row.a.splice(cur.i, 0, ...n); cur.i += n.length; draw(); } else { typeAll(s); snap1(); if (word()) draw(); } };
    function erase() {
      snap1(); const A = cur.row.a, n = A[cur.i - 1]; if (n) { if (kidsOf(n).some(r => r.a.length)) { const j = n.k.map((r, i) => r ? i : -1).filter(i => i >= 0).pop(); cur = { row: n.k[j], i: n.k[j].a.length }; } else { A.splice(cur.i - 1, 1); cur.i--; } }
      else { const u = X.par.get(cur.row); if (!u) { undo.pop(); return; } const [n1, , row, i] = u, all = n1.t === 'ss' && n1.k[0] && n1.k[1] ? null : kidsOf(n1).flatMap(r => r.a); if (all) { row.a.splice(i, 1, ...all); let k = 0; for (const r of kidsOf(n1)) { if (r === cur.row) break; k += r.a.length; } cur = { row, i: i + k }; } else { const j = u[1]; row.a.splice(i + 1, 0, ...cur.row.a); n1.k[j] = null; cur = { row, i: i + 1 }; } }
      draw();
    }
    const slots = n => n.k.map((_, i) => i).filter(i => n.k[i]);
    function go(d) { // влево и вправо проходим все окошки подряд
      const A = cur.row.a; cur.row.auto = 0; if (d > 0 ? cur.i < A.length : cur.i > 0) { const n = A[d > 0 ? cur.i : cur.i - 1]; if (n.k) { const s = slots(n), j = d > 0 ? s[0] : s[s.length - 1]; cur = { row: n.k[j], i: d > 0 ? 0 : n.k[j].a.length }; } else cur.i += d; return; }
      const u = X.par.get(cur.row); if (!u) return; const s = slots(u[0]), z = s.indexOf(u[1]) + d; if (z >= 0 && z < s.length) { const r = u[0].k[s[z]]; cur = { row: r, i: d > 0 ? 0 : r.a.length }; } else cur = { row: u[2], i: u[3] + (d > 0 ? 1 : 0) };
    }
    function vert(d) { let r = cur.row, first = true; for (;;) { const u = X.par.get(r); if (!u) break; const [n, j, row] = u; let z = -1; if (n.t === 'frac') z = j + d; else if (n.t === 'ss' || n.t === 'big') z = j - d; else if (n.t === 'mat') z = j + d * n.cols; if (z >= 0 && z < n.k.length && n.k[z]) { cur = { row: n.k[z], i: first ? Math.min(cur.i, n.k[z].a.length) : 0 }; return; } r = row; first = false; } const n = cur.row.a[cur.i - 1]; if (n && (n.t === 'ss' || n.t === 'big')) { const s = d < 0 ? 1 : 0; if (n.k[s]) cur = { row: n.k[s], i: n.k[s].a.length }; } }
    function matOp(o) { const m = matAt(); if (!m) return; snap1(); const nr = o === 'r+' ? m.rows + 1 : o === 'r-' ? m.rows - 1 : m.rows, nc = o === 'c+' ? m.cols + 1 : o === 'c-' ? m.cols - 1 : m.cols; if (nr < 1 || nc < 1 || nr > 12 || nc > 12) return; const k = []; for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) k.push(i < m.rows && j < m.cols ? m.k[i * m.cols + j] : Row()); m.k = k; m.rows = nr; m.cols = nc; const r0 = k.includes(cur.row) ? cur.row : k[k.length - 1]; cur = { row: o === 'r+' ? k[(nr - 1) * nc] : r0, i: 0 }; draw(); }
    const pal = () => { q('#fP').innerHTML = MPAL[group].map((s, i) => `<button type="button" data-p="${i}" title="${esc(s.trim())}">${showRow(texRow(s))}</button>`).join(''); for (const b of root.querySelectorAll('[data-g]')) b.setAttribute('aria-pressed', b.dataset.g === group); for (const b of root.querySelectorAll('[data-in]')) b.setAttribute('aria-pressed', (b.dataset.in === '1') === inline); };
    function put(s) { // шаблон: буквы-образцы становятся пустыми окошками
      snap1(); if (word()) fix(); if (group === 'Готовые' || group === 'Знаки' || group === 'Буквы') { const n = group === 'Готовые' ? texRow(s).a : [mc(s)]; cur.row.a.splice(cur.i, 0, ...n); cur.i += n.length; draw(); return; }
      const T = texRow(s).a; if (/^\(x\)$/.test(s)) { cur.row.a.splice(cur.i, 0, mc('('), mc(')')); cur.i++; draw(); return; } if (/^x[\^_]/.test(s)) { type(s[1]); cur.row.auto = 0; draw(); return; }
      const keep = /partial|dy|f'|Delta|nabla|infty|to 0|=1/.test(s), n = T[T.length - 1], hollow = r => { r.a.forEach(q => kidsOf(q).forEach(hollow)); if (r.a.length === 1 && r.a[0].t === 'c' && /[a-dnx]/.test(r.a[0].c)) r.a = []; }; if (!keep && n.k) kidsOf(n).forEach(hollow); cur.row.a.splice(cur.i, 0, ...T); cur.i += T.length; if (n.k) { const j = slots(n).find(j => !n.k[j].a.length); if (j !== undefined) cur = { row: n.k[/big/.test(n.t) && !n.k[0].a.length ? 0 : j], i: 0 }; } draw();
    }
    root.onclick = e => { const b = e.target.closest('button'); if (b) { if (b.dataset.g) { group = b.dataset.g; pal(); } else if (b.dataset.p) put(MPAL[group][b.dataset.p]); else if (b.dataset.in) { inline = b.dataset.in === '1'; pal(); } else if (b.dataset.m) matOp(b.dataset.m); else return; I.focus({ preventScroll: true }); } };
    q('#fU').onclick = () => { back(undo, redo); I.focus(); }; q('#fR').onclick = () => { back(redo, undo); I.focus(); };
    q('#fE').onpointerdown = e => { e.preventDefault(); I.focus({ preventScroll: true }); let el = e.target.closest?.('.n,.r'); const x = e.clientX; if (!el || el === q('#fM').firstChild) { const S = [...q('#fM').firstChild.children].filter(z => z.classList.contains('n')); let i = S.findIndex(z => { const b = z.getBoundingClientRect(); return x < (b.left + b.right) / 2; }); cur = { row: R, i: i < 0 ? R.a.length : i }; } else { const row = X.rows[+el.dataset.r]; if (el.dataset.n !== undefined) { const b = el.getBoundingClientRect(); cur = { row, i: +el.dataset.n + (x > (b.left + b.right) / 2 ? 1 : 0) }; } else { const S = [...el.children].filter(z => z.classList.contains('n')), i = S.findIndex(z => { const b = z.getBoundingClientRect(); return x < (b.left + b.right) / 2; }); cur = { row, i: i < 0 ? row.a.length : i }; } } cur.row.auto = 0; draw(); };
    I.oninput = () => { const v = I.value; if (v.startsWith(' ') && v.length > 1) typeAll(v.slice(1)); else if (!v.length) erase(); else if (v !== ' ') typeAll(v); I.value = ' '; I.setSelectionRange(1, 1); }; I.onpaste = e => { e.preventDefault(); paste(e.clipboardData.getData('text/plain')); };
    I.onfocus = () => q('#fE').classList.add('on'); I.onblur = () => q('#fE').classList.remove('on');
    I.onkeydown = e => { const K = e.key, c = e.ctrlKey || e.metaKey; if (e.isComposing) return; if (c && /^[zя]$/i.test(K)) e.shiftKey ? back(redo, undo) : back(undo, redo); else if (c && /^[yн]$/i.test(K)) back(redo, undo); else if (c) return; else if (K === 'ArrowLeft') { go(-1); draw(); } else if (K === 'ArrowRight') { if (word()) fix(); else go(1); draw(); } else if (K === 'ArrowUp' || K === 'ArrowDown') { vert(K === 'ArrowUp' ? -1 : 1); draw(); } else if (K === 'Home' || K === 'End') { cur.i = K === 'Home' ? 0 : cur.row.a.length; draw(); } else if (K === 'Backspace') erase(); else if (K === 'Delete') { const n = cur.row.a[cur.i]; if (!n) return e.preventDefault(); snap1(); if (kidsOf(n).some(r => r.a.length)) go(1); else cur.row.a.splice(cur.i, 1); draw(); } else if (K === 'Tab') { let n = 0; do go(e.shiftKey ? -1 : 1); while (++n < 400 && cur.row.a.length && (X.par.get(cur.row) || (e.shiftKey ? cur.i > 0 : cur.i < cur.row.a.length))); draw(); } else if (K === 'Enter') { if (matAt()) matOp('r+'); else { if (word()) draw(); edDone(); } } else return; e.preventDefault(); };
    q('#fT').oninput = e => { snap1(); R = texRow(e.target.value); cur = { row: R, i: R.a.length }; draw(true); };
    pal(); draw(); return { get: () => { if (word()) { fix(); draw(); } const t = rowTex(R); return inline ? { inline: '$' + t + '$' } : '$$' + t + (tag ? ' ' + tag : '') + '$$'; }, empty: () => !R.a.length, focus: () => I.focus(), close: () => clearTimeout(pvT), tex: () => rowTex(R), type: typeAll, paste };
  }
};
