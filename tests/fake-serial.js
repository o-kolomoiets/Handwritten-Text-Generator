/* Имитация плоттера на GRBL для проверок и картинок: вместо настоящего USB страница получает эту плату.
   Состояние видно в window.__plot: команды, положение, сколько миллиметров нарисовано опущенной ручкой. */
(() => {
  const enc = new TextEncoder(), dec = new TextDecoder(), P = window.__plot = { log: [], n: 0, x: 0, y: 0, z: 9, ink: 0, max: 0, bad: 0, speed: 40, reset: 0 }; // speed — команд за такт, такт — 4 мс
  const board = () => {
    let ctl, buf = ''; const say = s => { try { ctl.enqueue(enc.encode(s + '\r\n')); } catch (e) {} }, hello = "Grbl 1.1h ['$' for help]";
    const step = () => { for (let k = 0; k < P.speed; k++) { const i = buf.indexOf('\n'); if (i < 0) return; const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue; P.log.push(l); if (++P.n === P.bad) { say('error:20'); continue; }
      const num = (c, d) => { const m = new RegExp(c + '(-?[\\d.]+)').exec(l); return m ? +m[1] : d; }; P.z = num('Z', P.z); if (/[XY]/.test(l)) { const x = num('X', P.x), y = num('Y', P.y); if (P.z <= 0) P.ink += Math.hypot(x - P.x, y - P.y); P.x = x; P.y = y; } say(l === '$I' ? '[VER:1.1h:]\r\nok' : 'ok'); } };
    return { readable: null, writable: null, async close() { P.closed = 1; }, async open() { this.readable = new ReadableStream({ start(c) { ctl = c; } }); this.writable = new WritableStream({ write(b) { const s = dec.decode(b); if (s.includes('\x18')) { buf = ''; P.reset++; setTimeout(() => say(hello), 30); return; } buf += s.replace(/[!~]/g, ''); P.max = Math.max(P.max, buf.length); } }); setInterval(step, 4); setTimeout(() => say(hello), 200); } };
  };
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { requestPort: async () => board(), addEventListener() {} } });
})();
