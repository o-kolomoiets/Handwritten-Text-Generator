// базовый JPEG без библиотек: пиксели RGBA → Uint8Array. Нужен только командной строке, в браузере есть свой.
const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const QY = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const QC = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, ...Array(32).fill(99)];
// таблицы Хаффмана из стандарта: сколько кодов каждой длины и значения по порядку
const DC = [[0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0]], DV = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], hex = s => s.match(/../g).map(h => parseInt(h, 16));
const AC = [[0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d], [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77]];
const AV = [hex('01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa'),
  hex('0001020311040521310612415107617113223281081442 91a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa'.replace(/ /g, ''))];
const huff = (n, v) => { const o = []; let c = 0, k = 0; for (let l = 0; l < 16; l++) { for (let i = 0; i < n[l]; i++) o[v[k++]] = [c++, l + 1]; c <<= 1; } return o; }, HD = DC.map(n => huff(n, DV)), HA = AC.map((n, i) => huff(n, AV[i]));
const COS = new Float32Array(64); for (let u = 0; u < 8; u++) for (let x = 0; x < 8; x++) COS[u * 8 + x] = Math.cos((2 * x + 1) * u * Math.PI / 16) * (u ? .5 : Math.SQRT1_2 / 2);

function jpeg(px, w, h, q = 92, dpi = 0) {
  const k = q < 50 ? 5000 / q : 200 - 2 * q, T = [QY, QC].map(t => t.map(v => Math.max(1, Math.min(255, Math.floor((v * k + 50) / 100)))));
  let buf = Buffer.alloc(w * h + 65536), n = 0, bits = 0, len = 0; const need = m => { if (n + m > buf.length) buf = Buffer.concat([buf, Buffer.alloc(buf.length)]); }, byte = b => { buf[n++] = b; }, word = v => { byte(v >> 8); byte(v & 255); }, seg = (m, d) => { need(d.length + 4); byte(0xff); byte(m); word(d.length + 2); for (const b of d) byte(b); };
  const put = (c, l) => { bits = (bits << l) | c; len += l; while (len >= 8) { const b = (bits >> (len - 8)) & 255; buf[n++] = b; if (b === 255) buf[n++] = 0; len -= 8; } bits &= (1 << len) - 1; };
  byte(0xff); byte(0xd8); seg(0xe0, [74, 70, 73, 70, 0, 1, 1, dpi ? 1 : 0, (dpi || 1) >> 8, (dpi || 1) & 255, (dpi || 1) >> 8, (dpi || 1) & 255, 0, 0]); T.forEach((t, i) => seg(0xdb, [i, ...ZZ.map(z => t[z])]));
  seg(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]); for (const i of [0, 1]) { seg(0xc4, [i, ...DC[i], ...DV]); seg(0xc4, [16 + i, ...AC[i], ...AV[i]]); } seg(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0]);
  const B = new Float32Array(64), M = new Float32Array(64), Z = new Int32Array(64), prev = [0, 0, 0], F = T.map(t => Float32Array.from(t, v => 1 / v));
  const block = (c) => {
    const f = F[c ? 1 : 0], hd = HD[c ? 1 : 0], ha = HA[c ? 1 : 0];
    for (let y = 0; y < 64; y += 8) for (let u = 0; u < 8; u++) { let s = 0; const a = u * 8; for (let x = 0; x < 8; x++) s += B[y + x] * COS[a + x]; M[y + u] = s; }
    for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) { let s = 0; const a = v * 8; for (let y = 0; y < 8; y++) s += M[y * 8 + u] * COS[a + y]; Z[a + u] = Math.round(s * f[a + u]); }
    const size = v => 32 - Math.clz32(v < 0 ? -v : v), code = (v, l) => put(v < 0 ? v + (1 << l) - 1 : v, l), d = Z[0] - prev[c]; prev[c] = Z[0]; let l = size(d); put(hd[l][0], hd[l][1]); if (l) code(d, l);
    let run = 0, last = 63; while (last && !Z[ZZ[last]]) last--; for (let i = 1; i <= last; i++) { const v = Z[ZZ[i]]; if (!v) { run++; continue; } while (run > 15) { put(ha[0xf0][0], ha[0xf0][1]); run -= 16; } l = size(v); const e = ha[run << 4 | l]; put(e[0], e[1]); code(v, l); run = 0; } if (last < 63) put(ha[0][0], ha[0][1]);
  };
  // яркость в полном размере, цвет вдвое грубее — как у телефона
  const Y = new Float32Array(256), Cb = new Float32Array(64), Cr = new Float32Array(64);
  for (let my = 0; my < h; my += 16) for (let mx = 0; mx < w; mx += 16) {
    need(6000); Cb.fill(0); Cr.fill(0); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = (Math.min(h - 1, my + y) * w + Math.min(w - 1, mx + x)) * 4, r = px[o], g = px[o + 1], b = px[o + 2], i = (y >> 1) * 8 + (x >> 1); Y[y * 16 + x] = .299 * r + .587 * g + .114 * b - 128; Cb[i] += (-.168736 * r - .331264 * g + .5 * b) / 4; Cr[i] += (.5 * r - .418688 * g - .081312 * b) / 4; }
    for (const [ox, oy] of [[0, 0], [8, 0], [0, 8], [8, 8]]) { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) B[y * 8 + x] = Y[(oy + y) * 16 + ox + x]; block(0); } B.set(Cb); block(1); B.set(Cr); block(2);
  }
  if (len) put((1 << (8 - len)) - 1, 8 - len); need(2); byte(0xff); byte(0xd9); return new Uint8Array(buf.subarray(0, n));
}
module.exports = { jpeg };
