/* ───────────── рукописный просмотр для редакторов: то же ядро, но вектором и сразу ───────────── */
const PREVIEW = { errors: 0, abbr: 0, tired: 0, wave: 0, mess: .3, speed: .35, nums: false, sides: false, chap: false, indent: false, look: 'scan' };
// штрихи коробки → линии в мм, y вниз; u — мм в единице
function boxLines(items, W, r, u, x0 = 0, y0 = 0, def = 'pencil') {
  const tan0 = Math.tan(W.slant * Math.PI / 180);
  return items.map(q => { const tan = q.line ? 0 : tan0, t = trajectory(q.K, W, rng((r() * 4294967296) >>> 0), { mess: q.line ? .15 : .3, speed: .3, line: q.line }); return { p: t.map(p => [x0 + (q.x + q.s * (p[0] + p[1] * tan)) * u, y0 - (q.y + q.s * p[1]) * u]), ink: q.ink || def, w: q.w || 1 }; });
}
// одна фигура рисунка: строка разметки → линии на поле в миллиметрах
// у чертежа по умолчанию карандаш, а подписи к нему делают ручкой
function stmtLines(line, seed, W, pen = 'blue') {
  const r = rng(hash('fig' + seed)), u = .031, st = { ...DEF, ...PREVIEW }, B = board({ W, r, st, u, width: 150 / u, flat: 0 }, 'pencil'), [L, ink] = inkTail(line); drawStmt(B, L, ink); return boxLines(B.it, W, r, u, 0, 0, pen);
}
const linesBox = S => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of S) for (const [x, y] of q.p) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return a > c ? [0, 0, 0, 0] : [a, b, c, d]; };
const thin = t => t.filter((_, i) => i % 2 === 0 || i === t.length - 1);
const pathOf = p => 'M' + thin(p).map(([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2)).join('L');
const linesSvg = (S, k = 1) => S.map(q => q.mark ? `<path d="${pathOf(q.p)}" stroke="${q.mark}" stroke-width="${(q.w * k).toFixed(2)}" stroke-opacity=".45"/>` : `<path d="${pathOf(q.p)}" stroke="${HEX[q.ink] || HEX.blue}" stroke-width="${((q.ink === 'pencil' ? .36 : .42) * q.w * k).toFixed(2)}"/>`).join('');
const svgWrap = (S, pad = 1.5, k = 1) => { const [a, b, c, d] = linesBox(S), w = c - a + pad * 2, h = d - b + pad * 2; return { w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(a - pad).toFixed(2)} ${(b - pad).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${linesSvg(S, k)}</svg>` }; };
// любой кусок разметки (формула, таблица, график…) → картинка, какой она будет на листе
function previewSvg(text, W, st, o = {}) {
  const s = { ...st, ...PREVIEW, paper: 'a4', ...o }, L = layout(text, W, s, 1), P = L.pages[0], S = strokesOf(P, W, s).map(q => ({ p: q.p, w: q.w, ink: P.inks[q.ch], mark: q.kind === 'mark' ? '#ffe100' : 0 })); return S.length ? svgWrap(S) : { w: 0, h: 0, svg: '' };
}
// что не так с рисунком: текст ошибки или пустая строка
function figError(kind, src, W, st) { const u = st.size / 100, B = figBox({ kind, src }, { W, r: rng(1), st: { ...st, ...PREVIEW }, u, width: 140 / u, flat: 0 }); return !B ? 'пока пусто' : B.err || ''; }

/* ───────────── где в тексте лежат рисунки, формулы и таблицы ─────────────
   a…b — место в тексте целиком, src — содержимое без ограждения */
function insertsOf(text) {
  const mk = s => /^\s*\\ce\{[^]*\}\s*$/.test(s) ? 'chem' : 'math'; // уравнение реакции правится в редакторе химии
  const out = [], N = text.length; let i = 0, open = null, table = null, mathAt = -1;
  const endTable = e => { if (table) { out.push({ kind: 'table', a: table, b: e, src: text.slice(table, e) }); table = null; } };
  while (i <= N) {
    let j = text.indexOf('\n', i); if (j < 0) j = N; const L = text.slice(i, j), t = L.trim();
    if (open) { if (t === '```') { if (open.kind !== 'code') out.push({ ...open, b: j, src: text.slice(open.c, Math.max(open.c, i - 1)) }); open = null; } }
    else if (mathAt >= 0) { if (/\$\$\s*$/.test(L)) { out.push({ kind: mk(text.slice(mathAt, j).trim().slice(2, -2)), a: mathAt, b: j, src: text.slice(mathAt, j).trim().slice(2, -2).trim() }); mathAt = -1; } }
    else if (t.startsWith('```')) { endTable(i - 1); const m = /^```\s*(\S*)/.exec(t); open = { kind: figKind(m[1]), a: i, c: j + 1, head: t }; }
    else if (t.startsWith('$$')) { endTable(i - 1); if (t.length > 4 && t.endsWith('$$')) out.push({ kind: mk(t.slice(2, -2)), a: i, b: j, src: t.slice(2, -2).trim() }); else mathAt = i; }
    else if (PIC_LINE.test(t)) { endTable(i - 1); out.push({ kind: 'pic', a: i, b: j, src: t }); }
    else if (/^\|.*\|$/.test(t)) { if (table === null) table = i; }
    else { endTable(i - 1); if (t.includes('$')) { const re = /(^|[^\\$])\$([^$\n]+)\$/g; let m; while ((m = re.exec(L))) { const a = i + m.index + m[1].length; out.push({ kind: mk(m[2]) === 'chem' ? 'chem' : 'tex', inline: true, a, b: a + m[2].length + 2, src: m[2] }); re.lastIndex--; } } }
    i = j + 1;
  }
  endTable(N); return out;
}
