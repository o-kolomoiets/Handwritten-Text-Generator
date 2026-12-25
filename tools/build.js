// сборка: ядро, шейдеры и интерфейс → один index.html, который открывается двойным щелчком
const fs = require('fs'), path = require('path'), { core, read } = require('./files.js'), root = path.join(__dirname, '..'), A = f => fs.readFileSync(path.join(root, 'app', f), 'utf8');
const files = core(), gpu = files.filter(f => f.includes('gpu')), put = (s, k, v) => { if (!s.includes(k)) throw Error('нет метки ' + k); if (/<\/script/i.test(v)) throw Error('внутри кода не должно быть закрывающего тега script'); return s.split(k).join(v); };
let html = A('template.html');
html = put(html, '/*CORE*/', files.filter(f => !gpu.includes(f)).map(f => `// ── src/${f}\n${read(f).trimEnd()}`).join('\n\n'));
html = put(html, '/*GPU*/', gpu.map(read).join('\n').trimEnd()); html = put(html, '/*UI*/', ['samples.js', 'edit-core.js', 'edit-draw.js', 'edit-math.js', 'edit-forms.js', 'edit-science.js', 'own.js', 'plot.js', 'ui.js'].map(f => `// ── app/${f}\n${A(f).trimEnd()}`).join('\n\n'));
const out = path.join(root, 'index.html');
if (process.argv.includes('--check')) { if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== html) { console.error('index.html устарел: запустите node tools/build.js'); process.exit(1); } console.log('index.html свежий'); }
else { fs.writeFileSync(out, html); console.log('index.html', (html.length / 1024).toFixed(0) + ' КБ'); }
