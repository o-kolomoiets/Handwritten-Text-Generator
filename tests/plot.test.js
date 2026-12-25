const test = require('node:test'), assert = require('node:assert/strict'), { load } = require('../tools/files.js');
const E = load(['run', 'DEF', 'makeWriter', 'layout', 'strokesOf', 'plotParts', 'plotHead', 'plotTail', 'toGcode', 'toSVG', 'PLOT', 'LIFTS', 'PlotLink', 'PAPERS']), W = E.makeWriter(54), st = { ...E.DEF, look: 'scan', errors: 0 };
const page = (text, o) => { const s = { ...st, ...o }, L = E.layout(text, W, s); return [E.strokesOf(L.pages[0], W, s), L.pages[0], L.paper]; }, TEXT = '# Тема\nОбычный текст.\n{красным: Важное слово} и дальше синим.\n==маркер== не пишется ручкой';

/* плата GRBL в миниатюре: 128 байт входного буфера, строки исполняются по одной, положение пера запоминается */
function grbl(o = {}) {
  const m = { x: 0, y: 0, z: 9, buf: '', max: 0, path: [], lines: 0, dead: false, out: '' }; let link; const say = s => setImmediate(() => { const t = s + '\r\n'; link.feed(t.slice(0, 3)); link.feed(t.slice(3)); });
  const step = () => { if (m.dead) return; const i = m.buf.indexOf('\n'); if (i < 0) return; const l = m.buf.slice(0, i); m.buf = m.buf.slice(i + 1); m.lines++; if (o.bad === m.lines) say('error:20'); else { const X = /X(-?[\d.]+)/.exec(l), Y = /Y(-?[\d.]+)/.exec(l), Z = /Z(-?[\d.]+)/.exec(l); if (Z) m.z = +Z[1]; if (X || Y) { const p = [X ? +X[1] : m.x, Y ? +Y[1] : m.y]; if (m.z <= 0) m.path.push([m.x, m.y, ...p]); [m.x, m.y] = p; } say('ok'); } setImmediate(step); };
  link = new E.PlotLink(s => { if (s.includes('\x18')) { m.buf = ''; m.reset = true; say("Grbl 1.1h ['$' for help]"); return; } m.buf += s; m.max = Math.max(m.max, m.buf.length); assert.ok(m.buf.length <= 128, 'переполнен буфер платы'); setImmediate(step); }, o.on); if (!o.quiet) link.feed("\r\nGrbl 1.1h ['$' for help]\r\n"); return { m, link };
}
test('лист раскладывается по ручкам, координаты в пределах листа', () => {
  const [S, p, pg] = page(TEXT), P = E.plotParts(S, p, pg); assert.deepEqual(P.map(q => q.ink), ['blue', 'red']); for (const q of P) { assert.ok(q.len > 5 && q.time > 1); for (const l of q.lines) { const x = /X(-?[\d.]+)/.exec(l), y = /Y(-?[\d.]+)/.exec(l); if (x) assert.ok(+x[1] >= 0 && +x[1] <= pg.w, l); if (y) assert.ok(+y[1] >= 0 && +y[1] <= pg.h, l); } }
  const T = E.plotParts(S, p, pg, { top: true, dx: 10, dy: 5 })[0].lines[0], N = P[0].lines[0], v = l => /X([\d.]+) Y([\d.]+)/.exec(l).slice(1).map(Number); assert.ok(Math.abs(v(T)[0] - v(N)[0] - 10) < .002 && Math.abs(v(T)[1] - (pg.h - v(N)[1]) - 5) < .002);
  const all = S.reduce((a, q) => a + q.p.length, 0), sent = P.reduce((a, q) => a + q.lines.length, 0); assert.ok(sent < all * .75, `команд ${sent}, точек ${all}`);
});
test('три способа поднимать ручку', () => {
  const [S, p, pg] = page('а'); assert.match(E.toGcode(S, p, pg), /G0 Z3[\s\S]*G1 Z0 F600/); assert.match(E.toGcode(S, p, pg, { lift: 'servo', ...E.LIFTS.servo }), /M3 S40\nG4 P0\.15[\s\S]*M3 S90/); assert.match(E.toGcode(S, p, pg, { lift: 'm280', up: 40, down: 90 }), /M280 P0 S40\nG4 P150/); assert.equal((E.toGcode(...page(TEXT)).match(/^M0/gm) || []).length, 1);
});
test('плоттер получает лист целиком, буфер не переполняется', async () => {
  const [S, p, pg] = page(TEXT), P = E.plotParts(S, p, pg), { m, link } = grbl(); assert.equal(link.fw, 'grbl'); await link.run(E.plotHead(E.PLOT)); await link.run(P[0].lines); await link.settle(); assert.equal(m.buf, ''); assert.ok(m.max > 60, 'строки уходят с запасом: ' + m.max); const len = m.path.reduce((a, q) => a + Math.hypot(q[2] - q[0], q[3] - q[1]), 0); assert.ok(Math.abs(len - P[0].len) < P[0].len * .01, `${len} ${P[0].len}`); assert.equal(m.z, 3); assert.equal(link.state, 'idle');
});
const till = async f => { for (let i = 0; i < 2000 && !f(); i++) await new Promise(q => setTimeout(q, 2)); assert.ok(f(), 'не дождались'); }, quiet = async m => { for (let n = -1, k = 0; k < 8;) { await new Promise(q => setTimeout(q, 5)); if (m.lines === n) k++; else { n = m.lines; k = 0; } } }; // плата замолчала
test('пауза ждёт конца штриха, стоп останавливает сразу', async () => {
  const [S, p, pg] = page(TEXT), P = E.plotParts(S, p, pg), { m, link } = grbl(); let n = 0; link.on.step = () => { if (++n === 150) link.pause(); }; const J = link.run(P[0].lines); await till(() => link.state === 'hold'); await quiet(m); assert.equal(m.z, 3, 'ручка поднята'); assert.ok(m.lines < P[0].lines.length); link.resume(); await J; assert.equal(m.lines, P[0].lines.length);
  const c = grbl(); c.link.pause(); const Q = c.link.run([...E.plotHead(E.PLOT), ...P[0].lines]); await quiet(c.m); assert.equal(c.m.lines, 3, 'пауза до начала листа'); c.link.resume(); await Q; assert.equal(c.link.held, false);
  const b = grbl(), K = b.link.run(P[0].lines); K.catch(() => {}); await till(() => b.m.lines > 5); b.link.stop(); await assert.rejects(K, /stop/); await quiet(b.m); assert.ok(b.m.reset); assert.equal(b.link.state, 'idle'); await b.link.run(['$X', 'G0 Z3']);
});
test('ошибка платы останавливает работу и объясняется', async () => {
  const a = grbl({ bad: 7 }); await assert.rejects(a.link.run(Array.from({ length: 40 }, (_, i) => `G1 X${i} Y1`)), /не понял команду: error:20/); assert.equal(a.link.state, 'dead');
  const b = grbl(), J = b.link.run(Array.from({ length: 400 }, (_, i) => `G1 X${i} Y1`)); setImmediate(() => b.link.feed('ALARM:1\r\n')); await assert.rejects(J, /в аварии/);
});
test('незнакомая плата получает по одной строке, Marlin — по три', () => {
  const sent = [], l = new E.PlotLink(s => sent.push(s)); l.run(['G0 X1', 'G0 X2', 'G0 X3', 'G0 X4', 'G0 X5']); assert.equal(sent.length, 1); l.feed('ok\n'); assert.equal(sent.length, 2); l.feed('echo:Unknown command: "$I"\nok\n'); assert.equal(l.fw, 'marlin'); assert.equal(sent.length, 5);
});
test('run отдаёт задание для плоттера', () => { const [r] = E.run({ text: TEXT, st, w: { seed: 54 }, view: 0, want: 'plot', plot: { lift: 'servo', up: 30, down: 80 } }); assert.equal(r.parts.length, 2); assert.equal(r.h, 205); assert.ok(r.parts[0].lines.includes('M3 S80')); });
