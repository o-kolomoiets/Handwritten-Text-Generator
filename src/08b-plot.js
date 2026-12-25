/* ───────────── настоящей ручкой: SVG, G-code и связь с плоттером ───────────── */
const HEX = { blue: '#1b2f8a', navy: '#141c4a', black: '#1c1c1f', violet: '#4a2288', red: '#c22030', green: '#1d7a43', pencil: '#5a5a5a' };
const INKN = { blue: 'синяя', navy: 'тёмно-синяя', black: 'чёрная', violet: 'фиолетовая', red: 'красная', green: 'зелёная', pencil: 'карандаш' };
const penOnly = (strokes, c) => strokes.filter(q => q.kind !== 'mark' && !q.under && (c === undefined || q.ch === c));      // маркер и то, что под замазкой, ручкой не пишется
const slim = t => simplify(t.map(p => [p[0], p[1]]), .02);                                                              // отклонение до 0,02 мм глазу не видно, а команд втрое меньше
function toSVG(strokes, page, paper) {
  const f = v => v.toFixed(3), by = page.inks.map(() => []); for (const q of penOnly(strokes)) by[q.ch].push('<path d="M' + slim(q.p).map(p => f(p[0]) + ' ' + f(p[1])).join('L') + '"/>');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${paper.w}mm" height="${paper.h}mm" viewBox="0 0 ${paper.w} ${paper.h}"><g fill="none" stroke-width="0.4" stroke-linecap="round" stroke-linejoin="round">\n` + by.map((b, i) => b.length ? `<g id="${page.inks[i]}" stroke="${HEX[page.inks[i]]}">\n${b.join('\n')}\n</g>\n` : '').join('') + '</g></svg>';
}
/* чем плоттер поднимает ручку: осью Z, сервоприводом по M3 S… (GRBL) или по M280 (Marlin) */
const LIFTS = { z: { name: 'Ось Z', up: 3, down: 0 }, servo: { name: 'Сервопривод, M3', up: 40, down: 90 }, m280: { name: 'Сервопривод, M280', up: 40, down: 90 } };
const PLOT = { lift: 'z', up: 3, down: 0, feed: 2400, wait: .15, dx: 0, dy: 0, top: false };
const penUp = o => o.lift === 'z' ? [`G0 Z${o.up}`] : o.lift === 'servo' ? [`M3 S${o.up}`, `G4 P${o.wait}`] : [`M280 P0 S${o.up}`, `G4 P${Math.round(o.wait * 1000)}`];
const penDown = o => o.lift === 'z' ? [`G1 Z${o.down} F600`] : o.lift === 'servo' ? [`M3 S${o.down}`, `G4 P${o.wait}`] : [`M280 P0 S${o.down}`, `G4 P${Math.round(o.wait * 1000)}`];
// лист → по одному куску на каждую ручку. top: ноль в левом верхнем углу и Y вниз; обычно ноль слева снизу
function plotParts(strokes, page, paper, opt) {
  const o = { ...PLOT, ...opt }, f = v => v.toFixed(3), X = p => f(p[0] + o.dx), Y = p => f((o.top ? p[1] : paper.h - p[1]) + o.dy), out = [];
  page.inks.forEach((ink, c) => { const S = penOnly(strokes, c); if (!S.length) return; const L = []; let len = 0, way = 0, x = 0, y = 0; for (const q of S) { const t = slim(q.p); way += Math.hypot(t[0][0] - x, t[0][1] - y); L.push(`G0 X${X(t[0])} Y${Y(t[0])}`, ...penDown(o)); for (let i = 1; i < t.length; i++) { len += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]); L.push(`G1 X${X(t[i])} Y${Y(t[i])}${i === 1 ? ' F' + o.feed : ''}`); } L.push(...penUp(o)); [x, y] = t[t.length - 1]; }
    out.push({ ink, lines: L, strokes: S.length, len, time: len / o.feed * 60 + way / 60 + S.length * 2 * (o.lift === 'z' ? .25 : o.wait + .05) }); });
  return out;
}
const plotHead = o => ['G21', 'G90', ...penUp(o)], plotTail = o => [...penUp(o), 'G0 X0 Y0'];
// файл целиком: между цветами пауза M0
function toGcode(strokes, page, paper, opt) { const o = { ...PLOT, ...opt }, L = ['; Конспект от руки', ...plotHead(o)]; plotParts(strokes, page, paper, o).forEach((p, i) => { L.push(`; ${p.ink}`); if (i) L.push('G0 X0 Y0', `M0 ; поставьте ручку: ${p.ink}`); L.push(...p.lines); }); L.push('G0 X0 Y0', 'M2'); return L.join('\n') + '\n'; }

/* ── разговор с плоттером: строки уходят по мере того, как он их принимает ──
   write(текст) отправляет, feed(текст) получает. GRBL держит во входном буфере 128 байт, Marlin — 4 команды.
   Состояния: idle — ждёт, run — пишет, hold — пауза, dead — авария или обрыв. */
class PlotLink {
  constructor(write, on = {}) { this.write = write; this.on = on; this.fw = ''; this.tail = ''; this.sent = []; this.q = []; this.i = 0; this.done = 0; this.state = 'idle'; this.held = false; this.job = null; this.said = []; }
  get room() { return this.fw === 'grbl' ? 120 - this.sent.reduce((a, b) => a + b, 0) : this.fw === 'marlin' ? (3 - this.sent.length) * 200 : this.sent.length ? 0 : 200; }
  feed(text) { const L = (this.tail + text).split(/\r?\n/); this.tail = L.pop(); for (const l of L) if (l.trim()) this.line(l.trim()); }
  line(l) {
    this.said.push(l); if (this.said.length > 200) this.said.shift(); this.on.line?.(l);
    if (/^grbl\b/i.test(l) || /^\[VER:/i.test(l)) { const was = this.fw; this.fw = 'grbl'; if (/^grbl/i.test(l) && this.state !== 'idle' && was) this.fail('плоттер перезапустился'); }
    else if (/marlin|^start$|echo:unknown command/i.test(l)) this.fw = 'marlin';
    if (/^ok\b/i.test(l)) { if (this.sent.length) { this.sent.shift(); if (this.job) { this.done++; this.on.step?.(this.done, this.q.length); if (this.done >= this.q.length) { const j = this.job; this.job = null; this.state = 'idle'; j.ok(); return; } } } this.pump(); }
    else if (/^error/i.test(l)) { if (this.sent.length) this.sent.shift(); if (this.job) this.fail('плоттер не понял команду: ' + l); } else if (/^alarm/i.test(l)) this.fail('плоттер в аварии: ' + l + '. Проверьте концевики и отправьте $X');
  }
  put(s) { this.sent.push(s.length + 1); this.write(s + '\n'); }
  // на паузе дописывается начатый штрих, ручка поднимается, и только тогда всё замирает
  pump() { while (this.job && this.i < this.q.length && (this.state === 'run' || this.state === 'hold' && !/^G0 X/.test(this.q[this.i])) && this.q[this.i].length + 1 <= this.room) this.put(this.q[this.i++]); }
  run(lines) { if (this.job) return Promise.reject(Error('плоттер занят')); if (!lines.length) return Promise.resolve(); this.q = lines.map(l => l.replace(/\s*;.*$/, '').trim()).filter(Boolean); this.i = this.done = 0; this.state = this.held ? 'hold' : 'run'; return new Promise((ok, bad) => { this.job = { ok, bad }; this.pump(); }); }
  // дождаться, пока ручка доедет: ответ на эту команду приходит после всех движений
  settle() { return this.run([this.fw === 'marlin' ? 'M400' : 'G4 P0.01']); }
  // пауза действует и между кусками: следующий не начнётся, пока не попросят
  pause() { this.held = true; if (this.state === 'run') this.state = 'hold'; }
  resume() { this.held = false; if (this.state === 'hold') { this.state = 'run'; this.pump(); } }
  stop() { const grbl = this.fw === 'grbl'; if (grbl) this.write('!\x18'); else if (this.fw === 'marlin') this.write('M410\n'); const j = this.job; this.job = null; this.sent = []; this.state = 'idle'; this.held = false; j?.bad(Error('stop')); }
  fail(why) { const j = this.job; this.job = null; this.sent = []; this.state = 'dead'; this.held = false; if (this.fw === 'grbl') this.write('!'); j ? j.bad(Error(why)) : this.on.fail?.(why); }
}
