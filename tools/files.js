// порядок модулей и загрузка ядра в Node: те же файлы, что попадают в страницу
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = path.join(__dirname, '..', 'src');
const core = () => fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();
const read = f => fs.readFileSync(path.join(SRC, f), 'utf8');
function load(names) {
  const src = core().filter(f => !f.includes('gpu')).map(read).join('\n') + `\n;({${names.join(',')}})`;
  return vm.runInThisContext(src, { filename: 'core.js' });
}
module.exports = { core, read, load };
