// анимации и картинки для README: node tools/gifs.js [имя…]. Нужен ffmpeg.
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), vm = require('vm'), { execFileSync } = require('child_process'), { load } = require('./files.js');
const E = load(['run', 'DEF', 'PRESETS', 'STYLES', 'natural', 'makeWriter', 'layout', 'strokesOf', 'renderPhoto', 'viewOf', 'pngOf', 'inkLayer', 'render']), root = path.join(__dirname, '..'), out = path.join(root, 'docs/img');
fs.mkdirSync(out, { recursive: true }); const S = Object.values(vm.runInThisContext(fs.readFileSync(path.join(root, 'app/samples.js'), 'utf8') + ';SAMPLES')), png = (f, px, w, h) => fs.writeFileSync(f, E.pngOf(px, w, h, 96, b => zlib.deflateSync(b, { level: 1 }), false));
function gif(name, fps, width, draw) { // draw(кадр => путь к png)
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gif-')); let n = 0; draw(() => path.join(d, String(n++).padStart(4, '0') + '.png'), i => path.join(d, String(i).padStart(4, '0') + '.png'), () => n);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(d, '%04d.png'), '-vf', `scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, path.join(out, name)]);
  fs.rmSync(d, { recursive: true, force: true }); console.log(name, (fs.statSync(path.join(out, name)).size / 1e6).toFixed(1) + ' МБ');
}
const who = (st, seed, style) => E.makeWriter(seed, { style, ...E.natural(seed, style) });

const JOBS = {
  // страница заполняется рукой
  pishet() {
    const text = '# Закон Ома\n**Опр.** Сила тока прямо пропорциональна напряжению и обратно пропорциональна сопротивлению:\n$$I=\\frac{U}{R}$$\n- $U$ — напряжение, В\n- $R$ — сопротивление, Ом\n::: рамка\n==Запомнить:== ток растёт вместе с напряжением.\n:::\n```график\ny = 0.5x\ny = x | красным\nx: 0..6\nоси: U, I\n```\n> Для участка цепи: $U=IR$, $R=\\frac{U}{I}$';
    const st = { ...E.DEF, scene: 'sheet', light: 'window', desk: 'oak', shot: 12, cam: 0, errors: 0, objects: true, nums: false, crump: .4, size: 3.1, leaf: 0, style: 'propis' }, W = who(st, 54, 'propis'), L = E.layout(text, W, st), P = L.pages[0], A = E.strokesOf(P, W, st), V = E.viewOf(st, 1, 0), total = A.reduce((s, q) => s + q.p.length + 12, 0), N = 56;
    gif('pishet.gif', 11, 540, (next, at, count) => { for (let k = 0; k <= N; k++) { let left = total * k / N; const part = []; for (const q of A) { if (left <= 0) break; part.push(left >= q.p.length ? q : { ...q, p: q.p.slice(0, Math.max(2, Math.floor(left))) }); left -= q.p.length + 12; } const R = E.renderPhoto(i => i === 0 ? { strokes: part, page: P } : null, V, st, 540, P.low); png(next(), R.img, R.w, R.h); } for (let i = 0; i < 14; i++) fs.copyFileSync(at(N), next()); });
  },
  // один и тот же текст, разные снимки
  snimki() {
    const set = [['sheet', 'sun', 'oak', 101, 'propis'], ['note', 'lamp', 'dark', 44, 'delovoy'], ['note', 'window', 'stone', 12, 'krugly', { thumb: true }], ['sheet', 'flash', 'white', 31, 'ostry'], ['note', 'ceil', 'walnut', 5, 'vlevo', { bind: 'spiral' }], ['sheet', 'window', 'cloth', 9, 'razmah'], ['note', 'any', 'any', 14, 'propis']];
    gif('snimki.gif', 5, 480, (next, at, count) => set.forEach(([scene, light, desk, shot, style, more], i) => { const [r] = E.run({ text: S[0], st: { ...E.DEF, scene, light, desk, shot, cam: .1, ...more }, w: { seed: 50 + i, style, ...E.natural(50 + i, style) }, view: 0, want: 'image', size: 480 }), f = next(); png(f, new Uint8ClampedArray(r.buf), r.w, r.h); for (let k = 0; k < 6; k++) fs.copyFileSync(f, next()); }));
  },
  // что бывает в кадре: шесть снимков в два ряда
  veshi() {
    const set = [{ scene: 'note', bind: 'spiral', desk: 'walnut', shot: 5 }, { scene: 'note', thumb: true, desk: 'cloth', shot: 12 }, { scene: 'sheet', thumb: true, desk: 'stone', shot: 7 }, { scene: 'note', shot: 14 }, { scene: 'sheet', bind: 'spiral', desk: 'dark', shot: 7 }, { scene: 'sheet', paper: 'a4', punch: true, desk: 'oak', shot: 3 }], w = 460, h = Math.round(w * 4 / 3), g = 8, W = w * 3 + g * 2, H = h * 2 + g, px = new Uint8ClampedArray(W * H * 4).fill(255);
    set.forEach((o, i) => { const [r] = E.run({ text: S[(i * 2) % 5], st: { ...E.DEF, ...o }, w: { seed: 20 + i * 3, ...E.natural(20 + i * 3) }, view: 0, want: 'image', size: w }), a = new Uint8ClampedArray(r.buf), X = i % 3 * (w + g), Y = (i / 3 | 0) * (h + g); for (let y = 0; y < r.h && y < h; y++) px.set(a.subarray(y * r.w * 4, (y + 1) * r.w * 4), ((Y + y) * W + X) * 4); });
    const f = path.join(os.tmpdir(), 'veshi.png'); png(f, px, W, H); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-q:v', '3', path.join(out, 'veshi.jpg')]); fs.unlinkSync(f); console.log('veshi.jpg');
  },
  // все стили на одном листе
  stili() {
    const w = 1500, rowH = 176, ids = Object.keys(E.STYLES), px = new Uint8ClampedArray(w * rowH * (ids.length + 1) * 4).fill(255);
    [...ids.map(id => [id, 'cursive']), ['delovoy', 'print']].forEach(([id, hand], k) => { const st = { ...E.DEF, look: 'scan', paper: 'line', size: 3, nums: false, errors: 0, indent: false, mess: .22, abbr: 0 }, seed = 11 + k * 7, q = E.natural(seed, id), W = E.makeWriter(seed, { style: id, hand, slant: hand === 'print' ? q.slant * .4 : q.slant, join: q.join }), L = E.layout(`{карандашом: ${hand === 'print' ? 'Полупечатный' : E.STYLES[id].name}}\nВ каждой букве видно, кто её писал.`, W, st), R = E.render(E.strokesOf(L.pages[0], W, st), L.pages[0], st, 230), y0 = Math.round(15.5 * 230 / 25.4), x0 = 20; for (let y = 0; y < rowH; y++) for (let x = 0; x < w; x++) { const i = ((y + y0) * R.w + Math.min(R.w - 1, x + x0)) * 4, o = ((k * rowH + y) * w + x) * 4; if (y + y0 < R.h) for (let c = 0; c < 4; c++) px[o + c] = R.img[i + c]; } });
    png(path.join(out, 'stili.png'), px, w, rowH * (ids.length + 1)); console.log('stili.png');
  }
};
const pick = process.argv.slice(2); for (const k in JOBS) if (!pick.length || pick.includes(k)) JOBS[k]();
