// примеры для README и приёмки: тексты берутся из app/samples.js, картинки рисует командная строка
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process'), root = path.join(__dirname, '..'), out = path.join(root, 'examples');
const S = Object.values(vm.runInThisContext(fs.readFileSync(path.join(root, 'app/samples.js'), 'utf8') + ';SAMPLES')), names = ['matematika', 'istoriya', 'fizika', 'biologiya', 'geometriya', 'himiya', 'zakon-oma', 'muzyka', 'pismo'];
if (S.length !== names.length) throw Error('в samples.js появились новые примеры: дайте им имена'); fs.mkdirSync(out, { recursive: true }); S.forEach((t, i) => fs.writeFileSync(path.join(out, names[i] + '.md'), t));
const JOBS = [
  ['matematika', '1-list-solnce.jpg', '--scene sheet --light sun --desk oak --shot 101 --pages 1'],
  ['istoriya', '2-razvorot-okno.jpg', '--scene spread --light window --desk walnut --shot 12 --style razmah --writer 7 --size 900 --pages 1'],
  ['fizika', '3-tetrad-lampa.jpg', '--scene note --light lamp --desk dark --shot 44 --style delovoy --writer 21 --pen gel --ink black --pages 1 --set wear=0.8'],
  ['biologiya', '4-skan.png', '--look scan --dpi 130 --style krugly --writer 88 --set accent=green --pages 1'],
  ['pismo', '5-vplotnuyu-vspyshka.jpg', '--scene close --light flash --desk white --shot 5 --style propis --writer 303 --paper line --pen fountain --ink violet --pages 1'],
  ['matematika', '6-poluprint-list-a4.jpg', '--hand print --paper a4 --scene sheet --light ceil --desk walnut --shot 9 --style melky --writer 15 --pages 1 --punch yes'],
  ['istoriya', '7-poslednyaya-para.jpg', '--scene note --light ceil --desk oak --shot 23 --style ostry --writer 404 --pages 2'],
  ['biologiya', '8-bez-fona.png', '--look clear --dpi 110 --paper a4grid --style vlevo --writer 5 --pages 1'],
  ['himiya', '9-pruzhina-palec.jpg', '--scene note --light window --desk stone --shot 12 --bind spiral --thumb yes --style krugly --writer 17 --pages 1'],
  ['geometriya', '10-vyrvannyi-list-skatert.jpg', '--scene sheet --light sun --desk cloth --shot 9 --bind spiral --style propis --writer 61 --fix white --set errors=0.9 --pages 1'],
  ['zakon-oma', '11-noutbuk.jpg', '--scene note --light any --desk any --shot 14 --style delovoy --writer 33 --pages 1'],
  ['muzyka', '12-noty.jpg', '--scene sheet --light lamp --desk oak --shot 2 --style melky --writer 8 --paper dot --pages 1']
];
const only = process.argv[2]; for (const [src, file, args] of JOBS) { if (only && !file.startsWith(only)) continue; const a = args.split(' '); if (file.startsWith('7')) a.push('--preset', 'Последняя пара'); execFileSync(process.execPath, [path.join(root, 'cli/konspekt.js'), path.join(out, src + '.md'), '-o', path.join(out, file), ...(args.includes('--size') ? [] : ['--size', '1100']), ...a], { stdio: 'inherit' }); }
