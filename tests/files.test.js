const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process'), { load } = require('../tools/files.js'), { jpeg } = require('../cli/jpeg.js');
const E = load(['zipStore', 'unzip', 'docxToMarkup', 'pdfOf', 'pngOf', 'crc32', 'run', 'DEF', 'parseMarkup']), root = path.join(__dirname, '..'), inflate = b => zlib.inflateRawSync(b), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'konspekt-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('ZIP читается обратно', async () => { const z = E.zipStore([{ name: 'стр 1.txt', data: 'привет' }, { name: 'б.bin', data: new Uint8Array([1, 2, 3]) }]), f = await E.unzip(z, inflate, () => true); assert.equal(f['стр 1.txt'], 'привет'); assert.equal(Object.keys(f).length, 2); await assert.rejects(E.unzip(new Uint8Array(100), inflate, () => true)); });
test('DOCX превращается в разметку', async () => {
  const w = 'xmlns:w="w" xmlns:m="m"', p = (t, pr = '') => `<w:p><w:pPr>${pr}</w:pPr>${t}</w:p>`, r = (t, pr = '') => `<w:r><w:rPr>${pr}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`, li = (id, l) => `<w:numPr><w:ilvl w:val="${l}"/><w:numId w:val="${id}"/></w:numPr>`;
  const doc = `<?xml version="1.0"?><w:document ${w}><w:body>${p(r('Тема &amp; план'), '<w:pStyle w:val="H1"/>')}${p(r('Обычный ') + r('жир', '<w:b/>') + r('ный', '<w:b/>') + r(' 5$'))}${p(r('раз'), li(1, 0))}${p(r('вложен'), li(2, 1))}${p(r('два'), li(1, 0))}<w:tbl><w:tr><w:tc>${p(r('а'))}</w:tc><w:tc>${p(r('б'))}</w:tc></w:tr><w:tr><w:tc>${p(r('1'))}</w:tc><w:tc>${p(r('2'))}</w:tc></w:tr></w:tbl>${p('<m:oMath><m:f><m:num><m:r><m:t>a</m:t></m:r></m:num><m:den><m:r><m:t>b</m:t></m:r></m:den></m:f></m:oMath>')}</w:body></w:document>`;
  const num = `<w:numbering ${w}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`, sty = `<w:styles ${w}><w:style w:styleId="H1"><w:name w:val="heading 1"/></w:style></w:styles>`;
  const s = E.docxToMarkup(await E.unzip(E.zipStore([{ name: 'word/document.xml', data: doc }, { name: 'word/numbering.xml', data: num }, { name: 'word/styles.xml', data: sty }]), inflate, () => true));
  assert.match(s, /^# Тема & план$/m); assert.match(s, /Обычный \*\*жирный\*\* 5\\\$/); assert.match(s, /^1\. раз$/m); assert.match(s, /^ {2}- вложен$/m); assert.match(s, /^2\. два$/m); assert.match(s, /\| а \| б \|\n\|---\|---\|\n\| 1 \| 2 \|/); assert.match(s, /\$\\frac\{a\}\{b\}\$/); assert.ok(E.parseMarkup(s).some(b => b.t === 'table'));
});
test('PNG и JPEG имеют верную структуру', () => {
  const w = 33, h = 17, px = new Uint8ClampedArray(w * h * 4).map((_, i) => i % 4 === 3 ? 255 : (i * 7) & 255), p = Buffer.from(E.pngOf(px, w, h, 300, b => zlib.deflateSync(b), false)); assert.equal(p.readUInt32BE(16), w); assert.equal(p.readUInt32BE(20), h);
  let o = 8, idat; while (o < p.length) { const n = p.readUInt32BE(o), t = p.toString('latin1', o + 4, o + 8); assert.equal(p.readUInt32BE(o + 8 + n), E.crc32(p, o + 4, o + 8 + n)); if (t === 'IDAT') idat = p.subarray(o + 8, o + 8 + n); o += 12 + n; } const raw = zlib.inflateSync(idat); assert.equal(raw.length, (w * 3 + 1) * h); assert.equal((raw[1] + raw[4]) & 255, px[4]);
  const j = jpeg(px, w, h, 90, 300); assert.deepEqual([...j.slice(0, 3)], [255, 216, 255]); assert.deepEqual([...j.slice(-2)], [255, 217]);
});
test('SVG и G-code', () => {
  const m = { text: 'Плоттер', st: { ...E.DEF, look: 'scan' }, w: { seed: 5 }, view: 0 }, s = E.run({ ...m, want: 'svg' })[0].text, g = E.run({ ...m, want: 'gcode' })[0].text; assert.match(s, /^<svg|^<\?xml/); assert.ok(!/NaN|undefined/.test(s)); assert.ok(!/NaN|undefined/.test(g)); assert.match(g, /G21/); assert.match(g, /G0?1 /);
});
test('командная строка', () => {
  const src = path.join(dir, 'a.md'), run = (...a) => execFileSync(process.execPath, [path.join(root, 'cli/konspekt.js'), ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); fs.writeFileSync(src, '# Тема\nтекст\n===\nвторая страница');
  for (const [f, sig] of [['a.pdf', '%PDF'], ['a.zip', 'PK']]) { run(src, '-o', path.join(dir, f), '--size', '240'); assert.equal(fs.readFileSync(path.join(dir, f)).toString('latin1', 0, sig.length), sig); }
  run(src, '-o', path.join(dir, 's.png'), '--look', 'scan', '--dpi', '50'); assert.ok(fs.existsSync(path.join(dir, 's-01.png')) && fs.existsSync(path.join(dir, 's-02.png'))); run(src, '-o', path.join(dir, 'v.svg'), '--pages', '2'); assert.ok(fs.existsSync(path.join(dir, 'v.svg')));
  for (const bad of [['--paper', 'нет'], ['--чепуха'], ['--set', 'foo=1'], ['-o', path.join(dir, 'x.bmp')], ['--pages', '9'], ['--dpi', '9999']]) assert.throws(() => run(src, ...bad), /Ошибка|failed/); assert.throws(() => run(path.join(dir, 'нет.md')));
});
test('index.html собран из этих исходников', () => { execFileSync(process.execPath, [path.join(root, 'tools/build.js'), '--check'], { stdio: 'pipe' }); });
