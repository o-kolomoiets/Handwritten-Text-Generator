/* ───────────── файлы: ZIP, PDF, PNG, DOCX. Без библиотек, работает и в браузере, и в Node ───────────── */
const _crc = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8, a = 0, b = u8.length) { let x = ~0; for (let i = a; i < b; i++) x = _crc[(x ^ u8[i]) & 255] ^ (x >>> 8); return ~x >>> 0; }
const _utf = s => typeof s === 'string' ? new TextEncoder().encode(s) : s;
function joinBytes(parts) { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); n = 0; for (const p of parts) { o.set(p, n); n += p.length; } return o; }

// Файлы собираются по кускам: hold(u8) убирает кусок из памяти (в браузере — new Blob), поэтому сотни страниц не мешают.
// картинки уже сжаты, поэтому архив без сжатия
function zipOut(hold = x => x) {
  const parts = [], dir = []; let off = 0, n = 0;
  return {
    take: () => parts.splice(0), // готовые куски можно сразу писать на диск
    add(name, data) {
      const nm = _utf(name), d = _utf(data), c = crc32(d), h = new DataView(new ArrayBuffer(30)), e = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5a21, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
      e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x800, true); e.setUint16(14, 0x5a21, true); e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, nm.length, true); e.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), nm, hold(d)); dir.push(new Uint8Array(e.buffer), nm); off += 30 + nm.length + d.length; n++; if (off > 4e9) throw Error('архив больше 4 ГБ, выгрузите страницы частями');
    },
    end() { const D = joinBytes(dir), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, n, true); z.setUint16(10, n, true); z.setUint32(12, D.length, true); z.setUint32(16, off, true); return [...parts, D, new Uint8Array(z.buffer)]; }
  };
}
const zipStore = files => { const z = zipOut(); for (const f of files) z.add(f.name, f.data); return joinBytes(z.end()); };
// inflate(u8) → u8 (или обещание) — распаковщик среды; want(name) выбирает нужные файлы
// want(имя) → true — текст, 'bin' — байты, иначе пропустить
async function unzip(u8, inflate, want) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = {}; let i = u8.length - 22; while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw Error('это не архив');
  let p = v.getUint32(i + 16, true); const n = v.getUint16(i + 10, true), dec = new TextDecoder(), names = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('ibm866').decode(b); } };
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw Error('архив повреждён'); const m = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), name = names(u8.subarray(p + 46, p + 46 + nl)), o = v.getUint32(p + 42, true); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    const kind = want(name); if (!kind) continue; const a = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), raw = u8.subarray(a, a + size); const u = m === 8 ? await inflate(raw) : raw; out[name] = kind === 'bin' ? new Uint8Array(u) : dec.decode(u);
  }
  return out;
}

// страница: { data, w, h, mm: [ш, в], filter: 'DCTDecode' | 'FlateDecode' }
function pdfOut(hold = x => x) {
  const parts = [], off = [], kids = []; let len = 0; const put = (x, big) => { const b = _utf(x); parts.push(big ? hold(b) : b); len += b.length; }, obj = (n, f) => { off[n] = len; put(n + ' 0 obj\n'); f(); put('\nendobj\n'); };
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  return {
    take: () => parts.splice(0),
    add(q) { const a = 3 + kids.length * 3, w = (q.mm[0] / 25.4 * 72).toFixed(2), h = (q.mm[1] / 25.4 * 72).toFixed(2), cs = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`; kids.push(a + ' 0 R');
      obj(a, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`));
      obj(a + 1, () => { put(`<</Type/XObject/Subtype/Image/Width ${q.w}/Height ${q.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/${q.filter || 'DCTDecode'}/Length ${q.data.length}>>stream\n`); put(q.data, true); put('\nendstream'); });
      obj(a + 2, () => put(`<</Length ${cs.length}>>stream\n${cs}\nendstream`)); },
    end() { obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => put(`<</Type/Pages/Count ${kids.length}/Kids[${kids.join(' ')}]>>`)); const x = len, N = 3 + kids.length * 3; put('xref\n0 ' + N + '\n0000000000 65535 f \n' + Array.from({ length: N - 1 }, (_, i) => String(off[i + 1]).padStart(10, '0') + ' 00000 n \n').join('') + `trailer<</Size ${N}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return parts; }
  };
}
const pdfOf = images => { const d = pdfOut(); for (const q of images) d.add(q); return joinBytes(d.end()); };

const pngChunk = (type, d) => { const o = new Uint8Array(12 + d.length), v = new DataView(o.buffer); v.setUint32(0, d.length); o.set(_utf(type), 4); o.set(d, 8); v.setUint32(8 + d.length, crc32(o, 4, 8 + d.length)); return o; };
const pngDpi = dpi => { const d = new Uint8Array(9), v = new DataView(d.buffer), m = Math.round(dpi / .0254); v.setUint32(0, m); v.setUint32(4, m); d[8] = 1; return pngChunk('pHYs', d); };
const withDpi = (u8, dpi) => joinBytes([u8.subarray(0, 33), pngDpi(dpi), u8.subarray(33)]); // сразу после IHDR
// строки пикселей с фильтром «разность с левым»: фото и сканы сжимаются заметно лучше
function rawRows(px, w, h, ch, filter) { const L = w * ch + (filter ? 1 : 0), o = new Uint8Array(L * h); for (let y = 0; y < h; y++) { let p = y * L, s = y * w * 4; if (filter) o[p++] = 1; for (let x = 0; x < w; x++, s += 4) for (let c = 0; c < ch; c++) o[p++] = filter && x ? px[s + c] - px[s + c - 4] : px[s + c]; } return o; }
function pngOf(px, w, h, dpi, deflate, alpha) { const H = new Uint8Array(13), v = new DataView(H.buffer); v.setUint32(0, w); v.setUint32(4, h); H[8] = 8; H[9] = alpha ? 6 : 2; return joinBytes([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', H), pngDpi(dpi), pngChunk('IDAT', deflate(rawRows(px, w, h, alpha ? 4 : 3, true))), pngChunk('IEND', new Uint8Array(0))]); }

/* ── DOCX → разметка конспекта ── */
function parseXml(s) {
  const root = { n: '', a: {}, k: [] }, st = [root], un = t => t.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[e] ?? m);
  for (const m of s.matchAll(/<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    const top = st[st.length - 1]; if (m[5] !== undefined) { top.k.push(un(m[5])); continue; }
    if (m[1]) { if (st.length > 1) st.pop(); continue; }
    const e = { n: m[2], a: {}, k: [] }; for (const q of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) e.a[q[1]] = un(q[2] ?? q[3]); top.k.push(e); if (!m[4]) st.push(e);
  }
  return root;
}
const _kid = (e, n) => e && e.k.find(k => k.n === n), _kids = (e, n) => e ? e.k.filter(k => k.n === n) : [], _val = e => e ? e.a['w:val'] ?? e.a['m:val'] ?? '' : undefined, _on = e => !!e && !/^(0|false|none|off)$/.test(_val(e) || '');
const _txt = e => typeof e === 'string' ? e : e.k.map(_txt).join('');
const MATH_CH = { 'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta', 'ε': '\\varepsilon', 'θ': '\\theta', 'λ': '\\lambda', 'μ': '\\mu', 'π': '\\pi', 'ρ': '\\rho', 'σ': '\\sigma', 'τ': '\\tau', 'φ': '\\varphi', 'ω': '\\omega', 'Δ': '\\Delta', 'Σ': '\\Sigma', 'Ω': '\\Omega', '∑': '\\sum', '∏': '\\prod', '∫': '\\int', '∮': '\\oint', '∞': '\\infty', '≤': '\\le', '≥': '\\ge', '≠': '\\ne', '≈': '\\approx', '→': '\\to', '⇒': '\\Rightarrow', '⋅': '\\cdot', '∙': '\\cdot', '×': '\\times', '±': '\\pm', '∂': '\\partial', '∇': '\\nabla', '∈': '\\in', '−': '-', '…': '\\dots' };
function ommlToTex(e) {
  if (typeof e === 'string') return ''; const all = x => x ? x.k.map(ommlToTex).join('') : '', part = n => all(_kid(e, n)), pr = n => _val(_kid(_kid(e, e.n + 'Pr'), n));
  switch (e.n) {
    case 'm:r': return _kids(e, 'm:t').map(_txt).join('').replace(/[^\x00-\x7F]/g, c => MATH_CH[c] ? MATH_CH[c] + ' ' : c).replace(/[%#&]/g, '\\$&').replace(/(^|[^\\a-z])(sin|cos|tan|cot|tg|ctg|ln|log|lg|lim|exp|max|min)(?![a-z])/g, '$1\\$2 ');
    case 'm:f': return `\\frac{${part('m:num')}}{${part('m:den')}}`;
    case 'm:sSup': return `{${part('m:e')}}^{${part('m:sup')}}`; case 'm:sSub': return `{${part('m:e')}}_{${part('m:sub')}}`; case 'm:sSubSup': return `{${part('m:e')}}_{${part('m:sub')}}^{${part('m:sup')}}`;
    case 'm:rad': { const d = part('m:deg'); return `\\sqrt${d ? `[${d}]` : ''}{${part('m:e')}}`; }
    case 'm:nary': { const c = pr('m:chr') ?? '∫', a = part('m:sub'), b = part('m:sup'); return `${MATH_CH[c] || '\\sum'}${a ? `_{${a}}` : ''}${b ? `^{${b}}` : ''} ${part('m:e')}`; }
    case 'm:d': { const q = c => c === '{' || c === '}' ? '\\' + c : c || '.', a = pr('m:begChr') ?? '(', b = pr('m:endChr') ?? ')'; return `\\left${q(a)}${_kids(e, 'm:e').map(all).join(',')}\\right${q(b)}`; }
    case 'm:limLow': return `{${part('m:e').trim()}}_{${part('m:lim')}}`.replace(/^\{\\lim\}/, '\\lim'); case 'm:limUpp': return `{${part('m:e')}}^{${part('m:lim')}}`; case 'm:func': return part('m:fName') + ' ' + part('m:e');
    case 'm:acc': { const c = pr('m:chr'); return `\\${c === '\u20d7' ? 'vec' : c === '\u0305' || c === '\u0304' ? 'bar' : c === '\u0307' ? 'dot' : 'hat'}{${part('m:e')}}`; } case 'm:bar': return `\\bar{${part('m:e')}}`;
    case 'm:m': return `\\begin{matrix}${_kids(e, 'm:mr').map(r => _kids(r, 'm:e').map(all).join('&')).join('\\\\')}\\end{matrix}`; case 'm:eqArr': return `\\begin{matrix}${_kids(e, 'm:e').map(all).join('\\\\')}\\end{matrix}`;
    default: return /Pr$/.test(e.n) ? '' : all(e);
  }
}
const mdEsc = s => s.replace(/\\/g, '\\\\').replace(/\$/g, '\\$').replace(/\*\*|__|==|~~|\[\[|\{\+/g, m => '\\' + m[0] + '\\' + m[1]);
function docxToMarkup(files) {
  const body = _kid(_kid(parseXml(files['word/document.xml'] || ''), 'w:document'), 'w:body'); if (!body) throw Error('в файле нет текста');
  // списки: номер → формат каждого уровня
  const num = {}, N = files['word/numbering.xml'] && _kid(parseXml(files['word/numbering.xml']), 'w:numbering'); if (N) { const abs = {}; for (const a of _kids(N, 'w:abstractNum')) abs[a.a['w:abstractNumId']] = Object.fromEntries(_kids(a, 'w:lvl').map(l => [l.a['w:ilvl'], _val(_kid(l, 'w:numFmt'))])); for (const n of _kids(N, 'w:num')) num[n.a['w:numId']] = abs[_val(_kid(n, 'w:abstractNumId'))] || {}; }
  const heads = {}, lists = {}, S = files['word/styles.xml'] && _kid(parseXml(files['word/styles.xml']), 'w:styles'); for (const s of _kids(S, 'w:style')) { const m = /^(?:heading|заголовок)\s*(\d)/i.exec(_val(_kid(s, 'w:name')) || ''), t = /^(title|название)$/i.test(_val(_kid(s, 'w:name')) || ''); if (m || t) heads[s.a['w:styleId']] = t ? 1 : Math.min(3, +m[1]); const np = _kid(_kid(s, 'w:pPr'), 'w:numPr'); if (np && !m) lists[s.a['w:styleId']] = np; }
  const count = {}, INK = c => { if (!/^[0-9a-f]{6}$/i.test(c || '')) return null; const [r, g, b] = [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16)); return r > 150 && g < 100 && b < 100 ? 'красным' : g > 100 && r < 110 && b < 120 ? 'зелёным' : b > 120 && r < 110 && g < 140 ? 'синим' : null; };
  const inline = (p, head) => {
    const seg = []; const walk = e => { for (const k of e.k) { if (typeof k === 'string') continue;
      if (k.n === 'm:oMathPara') { for (const m of _kids(k, 'm:oMath')) seg.push({ m: ommlToTex(m), block: true }); } else if (k.n === 'm:oMath') seg.push({ m: ommlToTex(k) });
      else if (k.n === 'w:r') { const q = _kid(k, 'w:rPr'), f = { b: !head && _on(_kid(q, 'w:b')), u: _on(_kid(q, 'w:u')), x: _on(_kid(q, 'w:strike')), m: _on(_kid(q, 'w:highlight')), c: INK(_val(_kid(q, 'w:color'))) }; let t = ''; for (const c of k.k) t += c.n === 'w:t' ? _txt(c) : c.n === 'w:tab' ? ' ' : c.n === 'w:br' ? (c.a['w:type'] === 'page' ? '\f' : '\n') : c.n === 'w:noBreakHyphen' ? '-' : ''; if (t) seg.push({ t, f }); if (k.k.some(c => /^(w:drawing|w:pict|mc:AlternateContent)$/.test(c.n))) { const s = blip(k); if (s && /\.(png|jpe?g|gif|bmp|webp|svg)$/i.test(s)) seg.push({ pic: s }); } }
      else if (/^w:(hyperlink|ins|smartTag|sdt|sdtContent|fldSimple)$/.test(k.n)) walk(k); } }; walk(p);
    // соседние куски одинакового вида склеиваем: Word любит дробить слова
    const j = []; for (const s of seg) { const l = j[j.length - 1]; if (s.t !== undefined && l && l.t !== undefined && JSON.stringify(l.f) === JSON.stringify(s.f)) l.t += s.t; else j.push(s); }
    return j.map(s => { if (s.pic) return `\n![](${s.pic})\n`; if (s.m !== undefined) return s.block ? `\n$$${s.m.trim()}$$\n` : `$${s.m.trim()}$`; const [, a, t, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s.t); if (!t) return s.t; return a + t.split('\n').map(l => { let q = mdEsc(l); if (!l.trim()) return l; if (s.f.b) q = `**${q}**`; if (s.f.u) q = `__${q}__`; if (s.f.m) q = `==${q}==`; if (s.f.x) q = `~~${q}~~`; return s.f.c ? `{${s.f.c}: ${q}}` : q; }).join('\n') + z; }).join('');
  };
  const REL = {}; for (const r of _kids(files['word/_rels/document.xml.rels'] && _kid(parseXml(files['word/_rels/document.xml.rels']), 'Relationships'), 'Relationship')) REL[r.a.Id] = r.a.Target; const blip = e => { for (const k of e.k || []) { if (typeof k === 'string') continue; const id = k.n === 'a:blip' ? k.a['r:embed'] : k.n === 'v:imagedata' ? k.a['r:id'] : ''; if (id && REL[id]) return REL[id]; const q = blip(k); if (q) return q; } return ''; };
  const out = [], para = p => {
    const q = _kid(p, 'w:pPr'), h = heads[_val(_kid(q, 'w:pStyle'))], np = _kid(q, 'w:numPr') || lists[_val(_kid(q, 'w:pStyle'))], jc = _val(_kid(q, 'w:jc')); let t = inline(p, !!h).replace(/^[ \t\n\u00a0]+|[ \t\n\u00a0]+$/g, ''); if (!t) return '';
    if (h) return '#'.repeat(h) + ' ' + t.replace(/\s*\n\s*/g, ' ');
    if (np) { const id = _val(_kid(np, 'w:numId')), l = +(_val(_kid(np, 'w:ilvl')) || 0), f = (num[id] || {})[l]; if (id !== '0') { const pad = '  '.repeat(Math.min(3, l)); if (!f || f === 'bullet') return pad + '- ' + t.replace(/\n/g, ' '); const c = count[id] = (count[id] || []).slice(0, l + 1); while (c.length <= l) c.push(0); c[l]++; const mark = /Letter/.test(f) ? 'абвгдежзиклмнопрстуфхцчшщэюя'[(c[l] - 1) % 28] + ')' : c[l] + '.'; return pad + mark + ' ' + t.replace(/\n/g, ' '); } }
    if (/^(#{1,3}\s|>|\||```|:::|={3,}$|-{3,}$)/.test(t)) t = '\\' + t;
    return jc === 'right' || jc === 'end' ? '>> ' + t : jc === 'center' ? '>< ' + t : t;
  };
  const walk = (e, list) => { for (const k of e.k) { if (k.n === 'w:p') { list.push(para(k)); if (_kid(_kid(k, 'w:pPr'), 'w:sectPr')) list.push(''); } else if (k.n === 'w:sdt') walk(_kid(k, 'w:sdtContent') || { k: [] }, list);
    else if (k.n === 'w:tbl') { const rows = _kids(k, 'w:tr').map(r => _kids(r, 'w:tc').map(c => _kids(c, 'w:p').map(p => inline(p, true).trim().replace(/\n+/g, ' ')).filter(Boolean).join(' ').replace(/\|/g, '/'))); const n = Math.max(0, ...rows.map(r => r.length)); if (n) { list.push('', ...rows.flatMap((r, i) => { const s = '| ' + Array.from({ length: n }, (_, j) => r[j] || ' ').join(' | ') + ' |'; return i ? [s] : [s, '|' + '---|'.repeat(n)]; }), ''); } } } };
  walk(body, out); return out.join('\n').replace(/\n?\f\n?/g, '\n===\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
