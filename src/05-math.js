/* ───────────── формулы: подмножество LaTeX → коробки со штрихами ─────────────
   Коробка: { w, up, dn, items: [{ K, x, y, s, line }] } в единицах глифа, y вверх от базовой линии.
   line — начерченная линия: без наклона почерка и со слабой дрожью. */
const MSYM = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'θ', iota: 'і', kappa: 'к', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', infty: '∞', partial: '∂', nabla: '∇', forall: '∀', exists: '∃', emptyset: '∅', varnothing: '∅', angle: '∠', triangle: '△', hbar: 'h', ell: 'l', degree: '°', prime: '′', ldots: '…', dots: '…', cdots: '⋯', checkmark: '✓', neg: '¬', lnot: '¬', therefore: '∴', because: '∵', square: '□', Box: '□', vdots: '⋮', ddots: '⋱', bullet: '•', varpi: 'π', varrho: 'ρ', varsigma: 'σ' };
const MBIN = { cdot: '⋅', times: '×', pm: '±', mp: '∓', div: '÷', cup: '∪', cap: '∩', circ: '∘', ast: '*', star: '*', wedge: '∧', land: '∧', vee: '∨', lor: '∨', setminus: '∖', oplus: '⊕', otimes: '⊗' };
const MREL = { le: '≤', leq: '≤', leqslant: '≤', ge: '≥', geq: '≥', geqslant: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', sim: '∼', to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', implies: '⇒', Leftrightarrow: '⇔', iff: '⇔', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇', propto: '∝', ll: '≪', gg: '≫', cong: '≅', simeq: '≃', mapsto: '↦', longmapsto: '↦', longrightarrow: '→', longleftarrow: '←', Longrightarrow: '⇒', Longleftrightarrow: '⇔', hookrightarrow: '→', gets: '←',  perp: '⊥', parallel: '∥', mid: '|', uparrow: '↑', downarrow: '↓' };
const MFN = new Set('sin cos tan tg ctg cot sec arcsin arccos arctan arctg arcctg sh ch th sinh cosh tanh ln log lg exp det dim ker rank sign deg'.split(' ')), MLIM = new Set('lim max min sup inf'.split(' ')), MBIG = { sum: '∑', prod: '∏', int: '∫', iint: '∫∫', oint: '∮', iiint: '∫∫∫' }, MDEL = { langle: '<', rangle: '>', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', lvert: '|', rvert: '|', vert: '|', lVert: '∥', rVert: '∥', Vert: '∥', lbrace: '{', rbrace: '}', lbrack: '[', rbrack: ']' }, MBB = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ' };
const ALIGN = /^(align|aligned|alignat|alignedat|split|eqnarray|gather|gathered|multline)$/, NOISE = /^\\(limits|nolimits|displaystyle|textstyle|scriptstyle|nonumber|notag|hline|centering|(?:big|Big|bigg|Bigg)[lrm]?|middle)$/;

function parseMath(src) {
  const T = src.match(/\\[a-zA-Zа-яА-Я]+|\\.|\d+(?:[.,]\d+)?|\s+|./gsu) || []; let i = 0;
  const skip = () => { while (i < T.length && /^\s+$/.test(T[i])) i++; };
  const raw = () => { skip(); if (T[i] !== '{') return T[i++] || ''; let d = 1, s = ''; i++; while (i < T.length) { if (T[i] === '{') d++; if (T[i] === '}' && !--d) { i++; break; } s += T[i++]; } return s; };
  const arg = () => { skip(); if (T[i] === '{') { i++; const g = list(t => t === '}'); i++; return g; } const a = atom(); return a ? [a] : []; };
  const delim = () => { skip(); let d = T[i++] || ''; if (d === '\\{') d = '{'; if (d === '\\}') d = '}'; if (d === '\\|') d = '∥'; if (MDEL[d.slice(1)]) d = MDEL[d.slice(1)]; return d; };
  const atom = () => {
    skip(); const t = T[i++]; if (t === undefined) return null;
    if (/^\d/.test(t)) return { t: 'num', s: t };
    if (t === '{') { i--; return { t: 'grp', a: arg() }; }
    if (t[0] === '\\') {
      const n = t.slice(1);
      if (n === 'frac' || n === 'dfrac' || n === 'tfrac') return { t: 'frac', a: arg(), b: arg() };
      if (n === 'sqrt') { skip(); let k = null; if (T[i] === '[') { i++; k = list(q => q === ']'); i++; } return { t: 'sqrt', n: k, a: arg() }; }
      if (n === 'text' || n === 'mathrm' || n === 'operatorname' || n === 'textbf') return { t: 'text', s: raw() };
      if (n === 'mathbb') { const a = arg(); return { t: 'grp', a: a.map(q => MBB[q.c] ? { ...q, c: MBB[q.c] } : q) }; } if (n === 'mathbf' || n === 'mathcal' || n === 'boldsymbol') return { t: 'grp', a: arg() };
      if (['vec', 'overline', 'bar', 'hat', 'dot', 'ddot', 'tilde', 'underline', 'overrightarrow'].includes(n)) return { t: 'acc', k: n, a: arg() };
      if (n === 'boxed' || n === 'fbox') return { t: 'box', a: arg() }; if (n === 'overbrace' || n === 'underbrace') return { t: 'brace', up: n[0] === 'o', a: arg() }; if (n === 'cancel' || n === 'bcancel' || n === 'xcancel') return { t: 'acc', k: 'cancel', a: arg() };
      if (n === 'binom' || n === 'dbinom' || n === 'tbinom') { const a = arg(), b = arg(); return { t: 'mat', e: 'pmatrix', rows: [[a], [b]] }; } if (n === 'overset' || n === 'stackrel' || n === 'underset') { const a = arg(); return { t: 'over', up: n[0] !== 'u', a, b: arg() }; } if (n === 'substack') return { t: 'mat', e: 'substack', rows: raw().split('\\\\').map(s => [parseMath(s)]) };
      if (n === 'textcolor' || n === 'color') { const c = inkByWord(raw()); return { t: 'ink', ink: c, a: n === 'color' && T[i] !== '{' ? list(t => t === '}') : arg() }; } if (n === 'label' || n === 'tag' || n === 'hspace' || n === 'vspace' || n === 'phantom') { if (T[i] === '*') i++; raw(); return { t: 'sp', w: 0 }; } if (n === 'not') { const a = atom(), z = { '=': '≠', '∈': '∉' }; return a && z[a.c] ? { ...a, c: z[a.c] } : a; }
      if (n === 'ce') { const s = raw(); return { t: 'grp', a: ceParse(s), ce: s }; } if (n === 'xrightarrow' || n === 'xleftarrow') { skip(); let lo = null; if (T[i] === '[') { i++; lo = list(q => q === ']'); i++; } return { t: 'xarr', k: n[1] === 'r' ? '->' : '<-', hi: arg(), lo }; }
      if (n === 'left') { const l = delim(), a = list(q => q === '\\right'); i++; const r = delim(); return { t: 'par', l, r, a }; }
      if (n === 'begin') { const e = raw().replace(/\*$/, ''), rows = [[]], H = []; let cs = ''; if (/^(array|tabular|alignat|alignedat)$/.test(e)) { skip(); if (T[i] === '[') { while (i < T.length && T[i++] !== ']'); } cs = raw(); } for (;;) { skip(); while (T[i] === '\\hline' || T[i] === '\\midrule' || T[i] === '\\toprule' || T[i] === '\\bottomrule') { H.push(rows.length - 1); i++; skip(); } rows[rows.length - 1].push(list(q => q === '&' || q === '\\\\' || q === '\\end')); const q = T[i++]; if (q === undefined) break; if (q === '\\\\') { rows.push([]); skip(); if (T[i] === '[' && /^[\d.,]/.test(T[i + 1] || '')) while (i < T.length && T[i++] !== ']'); } if (q === '\\end') { raw(); break; } } if (rows.length > 1 && rows[rows.length - 1].every(c => !c.length)) rows.pop(); if (/^(equation|displaymath|math)$/.test(e)) return { t: 'grp', a: rows.flat(2) }; return { t: 'mat', rows, e: e.replace('dcases', 'cases'), ...(H.length || cs.includes('|') ? { H, cs } : {}) }; }
      if (MBIG[n]) return { t: 'big', c: MBIG[n], int: n.includes('int') };
      if (MLIM.has(n)) return { t: 'lim', s: n }; if (MFN.has(n)) return { t: 'fn', s: n };
      if (MDEL[n]) return { t: 'sym', c: MDEL[n], k: 'del' }; if (MBIN[n]) return { t: 'sym', c: MBIN[n], k: 'bin' }; if (MREL[n]) return { t: 'sym', c: MREL[n], k: 'rel' }; if (MSYM[n]) return { t: 'sym', c: MSYM[n], k: 'ord' };
      if (n === ',' || n === ';' || n === ':' || n === ' ') return { t: 'sp', w: { ',': 26, ':': 34, ';': 42, ' ': 62 }[n] }; if (n === '!') return { t: 'sp', w: 0 }; if (n === 'quad') return { t: 'sp', w: 100 }; if (n === 'qquad') return { t: 'sp', w: 180 };
      if ('{}%$&#_|'.includes(n)) return { t: 'sym', c: n === '|' ? '∥' : n, k: 'ord' };
      return { t: 'text', s: n };
    }
    if (/[+\-−*]/.test(t)) return { t: 'sym', c: t === '-' || t === '−' ? '–' : t === '*' ? '⋅' : t, k: 'bin' };
    if (/[=<>≤≥≠≈≡→⇒⇔∈]/.test(t)) return { t: 'sym', c: t, k: 'rel' };
    if (/[,;:]/.test(t)) return { t: 'sym', c: t, k: 'punct' };
    if (/[()\[\]|]/.test(t)) return { t: 'sym', c: t, k: 'del' };
    if (t === "'") return { t: 'sym', c: '′', k: 'ord' };
    if (/[а-яёіїєґ]/i.test(t)) { let s = t; while (i < T.length && /^[а-яёіїєґ]$/i.test(T[i])) s += T[i++]; return { t: 'text', s }; }
    return { t: 'sym', c: t, k: 'ord' };
  };
  const list = stop => {
    const o = [];
    for (;;) { skip(); if (i < T.length && NOISE.test(T[i])) { i++; continue; } if (i >= T.length || stop(T[i])) break;
      if (T[i] === '^' || T[i] === '_') { const k = T[i++]; skip(); const a = T[i] === '*' ? (i++, [{ t: 'sym', c: '*', k: 'ord' }]) : arg(); let b = o[o.length - 1]; if (!b || b.t === 'sp') { b = { t: 'grp', a: [] }; o.push(b); } if (b.t === 'big' || b.t === 'lim' || b.t === 'ss' || b.t === 'brace') { b[k === '^' ? 'hi' : 'lo'] = a; } else { o.pop(); o.push({ t: 'ss', b, [k === '^' ? 'hi' : 'lo']: a }); } continue; }
      const a = atom(); if (a) o.push(a); else break; }
    return o;
  };
  const r = []; while (i < T.length) { r.push(...list(() => false)); if (i < T.length) i++; } return r;
}

// начерченная линия: лёгкий прогиб и медленное виляние; flat — «по линейке»
function drawLine(x0, y0, x1, y1, r, flat = 0) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.min(40, Math.round(L / 110) + 1)), ux = (x1 - x0) / (L || 1), uy = (y1 - y0) / (L || 1), q = 1 - flat, bow = r.n(.006 * L + 1) * q, K = []; let w = 0;
  for (let i = 0; i <= n; i++) { const t = i / n; w = w * .75 + r.n(1.5 + Math.min(4, L * .0022)) * q; const d = bow * 4 * t * (1 - t) + w * (i && i < n ? 1 : .5), s = (i === 0 ? r.n(2) : i === n ? r.n(3) : 0) * (1 + q); K.push([x0 + ux * (L * t + s) - uy * d, y0 + uy * (L * t + s) + ux * d, 0]); }
  return K;
}
const boxOf = (items, w) => { let up = 0, dn = 0; for (const q of items) for (const p of q.K) { const y = q.y + p[1] * q.s; if (y > up) up = y; if (-y > dn) dn = -y; } return { w, up, dn, items }; };
const shift = (B, x, y, s = 1) => B.items.map(q => ({ ...q, x: x + q.x * s, y: y + q.y * s, s: q.s * s }));
function wordBox(s, W, r, st, o = {}) { const B = buildWord(s, W, r, st, o), k = o.s || 1; return boxOf(B.strokes.map(K => ({ K, x: 0, y: 0, s: k })), B.width * k); }

function layoutMath(nodes, cx) {
  const { W, r, st } = cx, disp = cx.disp, items = []; let x = 0, prev = null; const lone = { join: false };
  const line = (a, b, c, d) => ({ K: drawLine(a, b, c, d, r, .2), x: 0, y: 0, s: 1, line: 2 });
  const sub = (a, o = {}) => layoutMath(a, { ...cx, disp: false, ...o });
  const paren = (c, up, dn) => { // скобка по росту содержимого
    const h = up + dn, y0 = -dn, P = (pts, w) => ({ w, items: [{ K: pts.map(([a, b, k]) => [a * w + r.n(1.5), y0 + b * h + r.n(2), k || 0]), x: 0, y: 0, s: 1, line: 3 }] }), w = Math.min(46, 16 + h * .06);
    switch (c) { case '(': return P([[1, 1.02], [.2, .74], [.12, .3], [.9, -.02]], w); case ')': return P([[0, 1.02], [.85, .72], [.85, .28], [.05, -.02]], w); case '[': return P([[1, 1.02], [.2, 1.01, 1], [.15, .5], [.18, -.01, 1], [1, -.02]], w * .8); case ']': return P([[0, 1.02], [.85, 1.01, 1], [.85, .5], [.82, -.01, 1], [0, -.02]], w * .8);
      case '{': return P([[1, 1.03], [.52, .95], [.55, .62], [.08, .5, 1], [.55, .38], [.5, .05], [1, -.03]], w * 1.15); case '}': return P([[0, 1.03], [.52, .95], [.48, .62], [.95, .5, 1], [.48, .38], [.52, .05], [0, -.03]], w * 1.15); case '|': return P([[.5, 1.02], [.48, .5], [.5, -.02]], 14); case '<': return P([[1, 1.02], [.5, .76], [0, .5, 1], [.5, .24], [1, -.02]], w * 1.25); case '>': return P([[0, 1.02], [.5, .76], [1, .5, 1], [.5, .24], [0, -.02]], w * 1.25); case '⌊': return P([[.15, 1.03], [.15, .5], [.15, -.01, 1], [1, -.02]], w * .8); case '⌋': return P([[.85, 1.03], [.85, .5], [.85, -.01, 1], [0, -.02]], w * .8); case '⌈': return P([[1, 1.03], [.15, 1.02, 1], [.15, .5], [.15, -.02]], w * .8); case '⌉': return P([[0, 1.03], [.85, 1.02, 1], [.85, .5], [.85, -.02]], w * .8); case '∥': { const a = P([[.2, 1.02], [.2, .5], [.2, -.02]], 22), b = P([[.8, 1.02], [.8, .5], [.8, -.02]], 22); return { w: 22, items: [...a.items, ...b.items] }; }
      case '.': case '': return { w: 0, items: [] }; default: return P([[.5, 1], [.5, 0]], 14); } };
  const push = (B, y = 0, s = 1) => { items.push(...shift(B, x, y, s)); x += B.w * s; };
  for (let n of nodes) {
    let gap = prev ? 12 : 0, B, k = n.k || n.t;
    if (n.t === 'sp') { x += n.w + (n.w && prev === 'punct' ? 30 : 0); prev = null; continue; }
    if (n.t === 'sym') { const unary = k === 'bin' && !n.lead && (!prev || ['bin', 'rel', 'punct', 'open'].includes(prev)); if (n.k === 'del' && /[(\[]/.test(n.c)) k = 'open'; gap = !prev ? 0 : unary ? 6 : k === 'bin' ? 30 : k === 'rel' ? 40 : k === 'punct' ? 8 : 12; if (unary) k = 'un'; B = wordBox(n.c, W, r, st, lone); }
    if (prev === 'bin') gap = Math.max(gap, 28); if (prev === 'rel') gap = Math.max(gap, 38); if (prev === 'punct') gap = 34; if (prev === 'fn' && k !== 'open') gap = Math.max(gap, 52); if (prev === 'un') gap = 8; if (n.t === 'sqrt' && (prev === 'bin' || prev === 'rel')) gap += 16; if (prev === 'open') gap = n.t === 'fn' ? 44 : 26; else if (n.t === 'sym' && /[)\]]/.test(n.c)) gap = Math.max(gap, 18);
    if ((n.t === 'fn' || n.t === 'big' || n.t === 'lim') && prev && prev !== 'open') gap = Math.max(gap, 38);
    x += gap * (1 + r.n(.12));
    if (n.t === 'sym') push(B);
    else if (n.t === 'num') push(wordBox(n.s, W, r, st));
    else if (n.t === 'text' || n.t === 'fn') { n.s.split(/\s+/).forEach((w, i) => { if (i) x += 70; if (w) push(wordBox(w, W, r, st)); }); }
    else if (n.t === 'grp') push(sub(n.a, { disp }));
    else if (n.t === 'ss') {
      const deg = n.hi && n.hi.length === 1 && n.hi[0].c === '∘'; if (deg) n = { ...n, hi: null }; const b = n.b.t === 'grp' ? sub(n.b.a) : layoutMath([n.b], cx), hi = n.hi && sub(n.hi), lo = n.lo && sub(n.lo), k1 = .66; push(b); const x0 = x + 3; let w = 0;
      if (hi) { items.push(...shift(hi, x0 + 4, Math.max(b.up - 48, 78) + hi.dn * k1 + r.n(4), k1)); w = hi.w * k1 + 6; }
      if (lo) { items.push(...shift(lo, x0 - 2, -Math.max(b.dn * .6, 22) - 14 + r.n(4), k1)); w = Math.max(w, lo.w * k1); } if (deg) { const z = wordBox('°', W, r, st, lone); items.push(...shift(z, x0 + 2, 0)); w = Math.max(w, z.w); } x = x0 + w;
    } else if (n.t === 'frac') {
      const s = disp ? .96 : .74, a = sub(n.a), b = sub(n.b), w = Math.max(a.w, b.w) * s + 26, y = 48 + r.n(3); items.push({ ...line(x, y, x + w, y + r.n(4)) }); items.push(...shift(a, x + (w - a.w * s) / 2, y + 26 + a.dn * s, s), ...shift(b, x + (w - b.w * s) / 2, y - 26 - b.up * s, s)); x += w + 4;
    } else if (n.t === 'sqrt') {
      const a = sub(n.a, { disp }), up = Math.max(110, a.up) + 34, dn = Math.max(8, a.dn), x0 = x + (n.n ? 14 : 0); if (n.n) { const q = sub(n.n); items.push(...shift(q, x, up * .55, .5)); }
      items.push({ K: [[x0, up * .34 + r.n(3), 0], [x0 + 12, up * .42, 1], [x0 + 26, -dn - 4, 1], [x0 + 44, up + r.n(3), 1], [x0 + 60 + a.w * .5, up + 4 + r.n(4), 0], [x0 + 64 + a.w, up + 2 + r.n(4), 0]], x: 0, y: 0, s: 1, line: 2 }); items.push(...shift(a, x0 + 54, 0)); x = x0 + 66 + a.w;
    } else if (n.t === 'big') {
      const s = disp ? (n.int ? 1.02 : 1.0) : .72, b = wordBox(n.c, W, r, st, lone), y = n.int ? -8 : (disp ? 0 : 6), hi = n.hi && sub(n.hi), lo = n.lo && sub(n.lo), q = .6;
      if (n.int) { items.push(...shift(b, x + 8, y, s)); const xr = x + 8 + b.w * s; if (hi) items.push(...shift(hi, xr + 8, y + b.up * s - 34, q)); if (lo) items.push(...shift(lo, xr - 24, y - b.dn * s - 4, q)); x = xr + Math.max(hi ? hi.w * q + 14 : 0, lo ? lo.w * q - 14 : 0) + 4; }
      else { const w = Math.max(b.w * s, hi ? hi.w * q : 0, lo ? lo.w * q : 0); items.push(...shift(b, x + (w - b.w * s) / 2, y, s)); if (hi) items.push(...shift(hi, x + (w - hi.w * q) / 2, y + b.up * s + 16 + hi.dn * q, q)); if (lo) items.push(...shift(lo, x + (w - lo.w * q) / 2, y - b.dn * s - 16 - lo.up * q, q)); x += w + 6; }
    } else if (n.t === 'lim') {
      const b = wordBox(n.s, W, r, st), lo = n.lo && sub(n.lo), q = .6, w = Math.max(b.w, lo ? lo.w * q : 0); items.push(...shift(b, x + (w - b.w) / 2, 0)); if (lo) items.push(...shift(lo, x + (w - lo.w * q) / 2, -b.dn - 18 - lo.up * q, q)); x += w; k = 'fn';
    } else if (n.t === 'par') { const a = sub(n.a, { disp }), up = Math.max(140, a.up) + 8, dn = Math.max(24, a.dn) + 6, l = paren(n.l, up, dn), q = paren(n.r, up, dn); push(l); x += 8; push(a); x += 10; push(q); }
    else if (n.t === 'mat') {
      const M = n.rows.map(R => R.map(c => sub(c))), al = ALIGN.test(n.e), cols = Math.max(...M.map(R => R.length)), cw = Array(cols).fill(0); M.forEach(R => R.forEach((c, j) => cw[j] = Math.max(cw[j], c.w)));
      if (cx.maxw && /^(cases|rcases|array)$/.test(n.e)) { // длинное условие в системе переносим внутри своей графы
        const over = cw.reduce((a, b) => a + b, 0) + 62 * (cols - 1) + 70 - cx.maxw, j = cw.indexOf(Math.max(...cw)); if (over > 0 && cw[j] - over > 260) { M.forEach((R, i) => { if (R[j] && R[j].w > cw[j] - over) R[j] = wrapCell(n.rows[i][j], cw[j] - over, cx); }); cw[j] = Math.max(...M.map(R => R[j]?.w || 0)); } }
      const ru = M.map(R => Math.max(105, ...R.map(c => c.up))), rd = M.map(R => Math.max(14, ...R.map(c => c.dn))), gapY = 46; let H = -gapY; M.forEach((_, i) => H += ru[i] + rd[i] + gapY);
      const br = { pmatrix: '()', bmatrix: '[]', vmatrix: '||', Vmatrix: '∥∥', cases: '{.', rcases: '.}', Bmatrix: '{}' }[n.e] || '..', up = 50 + H / 2, dn = H / 2 - 50, l = paren(br[0], up + 14, dn + 14), q = paren(br[1], up + 14, dn + 14), left = /^(cases|rcases|array)$/.test(n.e), pull = j => al && !/^(gather|gathered|multline)$/.test(n.e) ? (j % 2 ? 0 : 1) : left ? 0 : .5, gapX = j => al ? (j % 2 ? 90 : 26) : 62;
      push(l); x += 12; let y = up; const x0 = x; M.forEach((R, i) => { y -= ru[i]; let xx = x0; R.forEach((c, j) => { items.push(...shift(c, xx + (cw[j] - c.w) * pull(j) + r.n(4), y + r.n(4))); xx += cw[j] + gapX(j); }); y -= rd[i] + gapY; }); x = x0 + cw.reduce((a, b, j) => a + b + (j < cols - 1 ? gapX(j) : 0), 0) + 12;
      if (n.H) { const yb = [up + 23]; let Y = up; M.forEach((_, i) => { Y -= ru[i] + rd[i] + gapY; yb.push(Y + 23); }); const x1 = x - 6; for (const h of n.H) items.push(line(x0 - 14, yb[Math.min(h, yb.length - 1)], x1 + 6, yb[Math.min(h, yb.length - 1)])); let c = 0, xx = x0; for (const s of n.cs.replace(/[pmb]\{[^}]*\}/g, 'l').replace(/[^lcr|]/g, '')) { if (s === '|') items.push(line(c === 0 ? x0 - 14 : c >= cols ? x1 + 6 : xx - 31, up + 16, c === 0 ? x0 - 14 : c >= cols ? x1 + 6 : xx - 31, -dn - 8)); else { xx += (cw[c] || 0) + 62; c++; } } } // линейки таблицы в формуле
      push(q);
    } else if (n.t === 'acc') {
      const a = sub(n.a), x0 = x; push(a); const y = Math.max(a.up, 100) + 22; if (n.k === 'cancel') items.push(line(x0 - 8, -a.dn - 8, x + 8, a.up + 8)); else if (n.k === 'underline') items.push(line(x0, -a.dn - 14, x, -a.dn - 16)); else if (n.k === 'hat') items.push({ K: [[x0 + a.w * .2, y, 0], [x0 + a.w * .5, y + 26, 1], [x0 + a.w * .85, y, 0]], x: 0, y: 0, s: 1, line: 2 }); else if (n.k === 'dot' || n.k === 'ddot') { for (const q of n.k === 'dot' ? [.5] : [.3, .7]) items.push({ K: [[x0 + a.w * q, y + 6, 0], [x0 + a.w * q + 3, y, 0]], x: 0, y: 0, s: 1 }); } else if (n.k === 'tilde') items.push({ K: [[x0, y, 0], [x0 + a.w * .3, y + 14, 0], [x0 + a.w * .7, y + 2, 0], [x0 + a.w, y + 14, 0]], x: 0, y: 0, s: 1, line: 2 });
      else { items.push(line(x0 - 2, y, x + 4, y + 2)); if (n.k === 'vec' || n.k === 'overrightarrow') items.push({ K: [[x - 14, y + 16, 0], [x + 6, y + 2, 1], [x - 12, y - 12, 0]], x: 0, y: 0, s: 1, line: 2 }); }
    } else if (n.t === 'ink') { const a = sub(n.a, { disp }); push({ ...a, items: a.items.map(q => ({ ...q, ink: q.ink || n.ink || undefined })) });
    } else if (n.t === 'over') { const b = sub(n.b, { disp }), a = sub(n.a), q = .6, w = Math.max(b.w, a.w * q); items.push(...shift(b, x + (w - b.w) / 2, 0), ...shift(a, x + (w - a.w * q) / 2, n.up ? Math.max(b.up, 60) + 16 + a.dn * q : -b.dn - 18 - a.up * q, q)); x += w; k = n.b.length === 1 && n.b[0].k === 'rel' ? 'rel' : k;
    } else if (n.t === 'brace') { // фигурная скобка сверху или снизу с подписью
      const a = sub(n.a, { disp }), s = n.up ? 1 : -1, w = Math.max(a.w, 60), y = n.up ? Math.max(a.up, 100) + 14 : -Math.max(a.dn, 8) - 14, x0 = x, c = x0 + w / 2, L = (n.up ? n.hi : n.lo) && sub(n.up ? n.hi : n.lo), q = .62; push(a); x = x0 + w; items.push({ K: [[x0, y, 0], [x0 + 12, y + s * 15, 0], [c - 16, y + s * 17, 0], [c, y + s * 34, 1], [c + 16, y + s * 17, 0], [x - 12, y + s * 15, 0], [x, y, 0]], x: 0, y: 0, s: 1, line: 2 }); if (L) items.push(...shift(L, c - L.w * q / 2, n.up ? y + 48 + L.dn * q : y - 48 - L.up * q, q));
    } else if (n.t === 'xarr') { // стрелка реакции: тянется под условия над ней и под ней
      const hi = n.hi && sub(n.hi), lo = n.lo && sub(n.lo), q = .62, w = Math.max(210, (hi ? hi.w * q : 0) + 50, (lo ? lo.w * q : 0) + 50), y = 46, x0 = x + 30, x1 = x0 + w, dbl = n.k === '<=>' || n.k === '=', hd = (X, Y, d, half) => items.push({ K: half ? [[X, Y, 0], [X - d * 30, Y + half * 19, 0]] : [[X - d * 32, Y + 19, 0], [X, Y + r.n(1.5), 1], [X - d * 30, Y - 18, 0]], x: 0, y: 0, s: 1, line: 2 });
      if (dbl) { items.push(line(x0, y + 12, x1, y + 12 + r.n(2)), line(x0, y - 12, x1, y - 12 + r.n(2))); if (n.k === '<=>') { hd(x1, y + 12, 1, 1); hd(x0, y - 12, -1, -1); } } else { items.push(line(x0, y, x1, y + r.n(3))); if (n.k !== '<-') hd(x1, y, 1); if (n.k !== '->') hd(x0, y, -1); }
      if (hi) items.push(...shift(hi, x0 + (w - hi.w * q) / 2 - 6, y + (dbl ? 34 : 24) + hi.dn * q, q)); if (lo) items.push(...shift(lo, x0 + (w - lo.w * q) / 2 - 6, y - (dbl ? 34 : 26) - lo.up * q, q)); x = x1 + 30; k = 'sp';
    } else if (n.t === 'bond') { const w = 74, y = 46, x0 = x + 6; for (const d of n.n === 1 ? [0] : n.n === 2 ? [-11, 11] : [-19, 0, 19]) items.push(line(x0, y + d, x0 + w, y + d + r.n(2))); x = x0 + w + 6; k = 'sp'; } else if (n.t === 'tiny') { const a = sub(n.a); push(a, 0, .72);
    } else if (n.t === 'box') { const x0 = x; x += 18; const a = sub(n.a, { disp }); push(a); x += 18; const u = a.up + 18, d = -a.dn - 16; items.push({ K: [[x0, u, 0], [x, u + 3, 1], [x + 2, d, 1], [x0 + 2, d - 2, 1], [x0 - 2, u + 6, 0]], x: 0, y: 0, s: 1, line: 2 }); }
    prev = k === 'sp' ? null : k;
  }
  return boxOf(items, x);
}
const mathBox = (src, W, r, st, disp, maxw) => layoutMath(typeof src === 'string' ? parseMath(src) : src, { W, r, st, disp, maxw });
// текст в графе системы: переносим по словам, формулы не рвём
function wrapCell(nodes, maxw, cx) {
  const P = []; let run = null; for (const n of nodes) { if (n.t === 'text') { run = null; for (const s of n.s.split(/\s+/).filter(Boolean)) P.push([{ t: 'text', s }]); } else if (run) run.push(n); else P.push(run = [n]); }
  const L = [[]]; let x = 0; for (const n of P) { const b = layoutMath(n, { ...cx, disp: false }), g = x ? 70 : 0; if (x && x + g + b.w > maxw) { L.push([]); x = 0; } L[L.length - 1].push([b, x ? x + 70 : 0]); x = (x ? x + 70 : 0) + b.w; } const items = []; let w = 0; L.forEach((l, i) => { for (const [b, q] of l) { items.push(...shift(b, q, -i * 172)); w = Math.max(w, q + b.w); } }); return boxOf(items, w);
}
// где формулу можно разорвать: знаки отношения и действия вне скобок
const mathFlat = N => N.flatMap(n => n.t === 'grp' && n.ce !== undefined ? n.a : [n]);
function mathCuts(nodes) { const o = []; let d = 0; nodes.forEach((n, i) => { if (n.t === 'sym' && n.k === 'del') { if (/[(\[{⌊⌈<]/.test(n.c)) d++; else if (/[)\]}⌋⌉>]/.test(n.c)) d = Math.max(0, d - 1); } const p = nodes[i - 1]; if (!d && i && i < nodes.length - 1 && (n.t === 'xarr' || n.t === 'sym' && (n.k === 'rel' || n.k === 'bin' && !(p.t === 'sym' && (/^(bin|rel|punct)$/.test(p.k) || /[(\[{]/.test(p.c)))))) o.push(i); }); return o; }
/* длинная формула → несколько строк. Знак, на котором разорвали, повторяется в начале следующей, как учат в школе */
function mathLines(nodes, maxw, cx) {
  const size = L => layoutMath(L, { ...cx, r: rng(1) }).w, C = mathCuts(nodes); if (!C.length || size(nodes) <= maxw) return [nodes]; const E = [0, ...C, nodes.length], out = []; let a = 0;
  while (a < E.length - 1) { let b = a + 1, best = b; while (b < E.length && size([...nodes.slice(E[a], E[b]), ...(b < E.length - 1 ? [nodes[E[b]]] : [])]) <= maxw) { best = b; b++; } // лучше рвать на «=», чем на «+», если строка при этом не слишком пустая
    if (best < E.length - 1) for (let k = best; k > a + 1; k--) if (nodes[E[k]].k === 'rel' || nodes[E[k]].t === 'xarr') { if (size(nodes.slice(E[a], E[k])) > maxw * .5) best = k; break; }
    const L = nodes.slice(E[a], E[best]); if (a && L[0].t === 'sym') L[0] = { ...L[0], lead: 1 }; if (best < E.length - 1 && nodes[E[best]].t === 'sym') L.push(nodes[E[best]]); out.push(L); a = best; }
  return out;
}
