/* ── плоттер по USB: страница пишется настоящей ручкой прямо отсюда ──
   Браузер отдаёт порт только по нажатию и только Chrome, Edge или Opera на компьютере. */
const PKEY = 'konspekt3-plot', plotSet = { ...PLOT, baud: 115200, step: 10 }; let port = null, plink = null, plotRun = false, plotAsk = null, plotT = 0;
const plotNum = { up: [0, 180], down: [-20, 180], feed: [200, 12000], wait: [0, 2], dx: [-50, 300], dy: [-50, 300] }, plotSay = t => { $('plM').textContent = t; };
function plotLoad() { try { const v = JSON.parse(localStorage.getItem(PKEY) || '{}'); for (const k in plotSet) if (typeof v[k] === typeof plotSet[k]) plotSet[k] = v[k]; if (!LIFTS[plotSet.lift]) plotSet.lift = 'z'; } catch (e) {} }
const plotSave = () => { try { localStorage.setItem(PKEY, JSON.stringify(plotSet)); } catch (e) {} };
function plotH() {
  const on = !!plink, busy = plotRun; $('plOn').textContent = on ? 'Отключить' : 'Подключить'; $('plLift').innerHTML = Object.entries(LIFTS).map(([k, v]) => `<button type="button" data-lift="${k}" aria-pressed="${k === plotSet.lift}">${v.name}</button>`).join('');
  for (const k in plotNum) if (document.activeElement !== $('pl-' + k)) $('pl-' + k).value = plotSet[k]; $('pl-wait').parentElement.hidden = plotSet.lift === 'z'; $('plTop').checked = plotSet.top; $('plBaud').value = plotSet.baud; $('plStep').value = plotSet.step;
  for (const b of $('plot').querySelectorAll('[data-g]')) b.disabled = !on || busy; $('plCmd').disabled = !on || busy; $('plGo').hidden = busy; $('plGo').disabled = !on; $('plPause').hidden = $('plStop').hidden = !busy; $('plPause').textContent = plink?.held ? 'Продолжить' : 'Пауза'; $('plR').hidden = busy || pages < 2;
}
async function plotOpen() {
  if (port) return plotClose(); if (!navigator.serial) return plotSay('Этот браузер не умеет работать с USB. Откройте программу в Chrome, Edge или Opera на компьютере либо скачайте G-code.');
  try { port = await navigator.serial.requestPort(); } catch (e) { port = null; return plotSay(e.name === 'SecurityError' ? 'Здесь браузер не даёт доступа к USB. Откройте программу на сайте o-kolomoiets.github.io/Handwritten-Text-Generator.' : 'Порт не выбран.'); }
  try { await port.open({ baudRate: plotSet.baud, bufferSize: 4096 }); } catch (e) { port = null; return plotSay('Порт занят другой программой или плоттер выключен.'); }
  const enc = new TextEncoder(), w = port.writable.getWriter(), me = port; let chain = Promise.resolve(); plink = new PlotLink(s => { chain = chain.then(() => w.write(enc.encode(s))).catch(() => {}); }, { line: l => { const L = $('plLog'); L.textContent = (L.textContent + l + '\n').split('\n').slice(-60).join('\n'); L.scrollTop = 1e6; if (/to unlock/i.test(l)) plotSay('Плоттер ждёт: нажмите «Домой, $H» или отправьте команду $X.'); }, fail: t => plotSay(t[0].toUpperCase() + t.slice(1)) });
  plink.free = async () => { await chain; try { w.releaseLock(); } catch (e) {} };
  (async () => { const dec = new TextDecoder(); while (me.readable) { const r = me.readable.getReader(); plink && (plink.reader = r); try { for (;;) { const { value, done } = await r.read(); if (done) break; plink?.feed(dec.decode(value, { stream: true })); } } catch (e) { break; } finally { r.releaseLock(); } if (port !== me) return; } if (port === me) { plink?.fail('связь с плоттером пропала'); port = plink = null; plotSay('Связь с плоттером пропала. Проверьте кабель.'); plotH(); } })();
  plotSay('Жду ответа плоттера…'); plotH(); for (let i = 0; i < 25 && !plink?.fw; i++) await new Promise(f => setTimeout(f, 100)); if (plink && !plink.fw) { await plotSend(['$I'], true); await new Promise(f => setTimeout(f, 400)); }
  if (plink) plotSay({ grbl: 'Подключён, прошивка GRBL.', marlin: 'Подключён, прошивка Marlin.' }[plink.fw] || 'Подключён, прошивка незнакомая: буду отправлять по одной команде.'); plotH();
}
async function plotClose() { const p = port, l = plink; port = plink = null; if (l) { if (l.job) l.stop(); await l.free(); try { await l.reader?.cancel(); } catch (e) {} } try { await p?.close(); } catch (e) {} plotSay('Отключён.'); plotH(); }
async function plotSend(lines, quiet) { if (!plink) return; const p = plink.run(lines); p.catch(() => {}); try { await Promise.race([p, new Promise((_, n) => setTimeout(() => n(Error('плоттер не отвечает')), 20000))]); } catch (e) { plink && (plink.job = null, plink.sent = [], plink.state = 'idle'); if (!quiet && e.message !== 'stop') plotSay(e.message[0].toUpperCase() + e.message.slice(1)); } }
// лист настоящего размера, чтобы подложить бумагу: ручка поднята, обходит углы
const plotEdge = () => { const { w, h } = PAPERS[S.paper], X = a => (a + plotSet.dx).toFixed(1), Y = a => (a + plotSet.dy).toFixed(1); return [...plotHead(plotSet), `G0 X${X(0)} Y${Y(0)}`, `G1 X${X(w)} Y${Y(0)} F${plotSet.feed}`, `G1 X${X(w)} Y${Y(h)}`, `G1 X${X(0)} Y${Y(h)}`, `G1 X${X(0)} Y${Y(0)}`]; };
const plotAct = { up: () => plotHead(plotSet), down: () => ['G21', 'G90', ...penDown(plotSet)], zero: () => ['G92 X0 Y0'], edge: plotEdge, home: () => ['$H'], xm: () => jog(-1, 0), xp: () => jog(1, 0), ym: () => jog(0, -1), yp: () => jog(0, 1) }, jog = (x, y) => [...plotHead(plotSet), 'G91', `G0 X${x * plotSet.step} Y${y * plotSet.step}`, 'G90'];
// вопрос между листами и ручками; false — человек передумал
const plotWait = t => new Promise(f => { plotAsk = v => { plotAsk = null; $('plNext').hidden = true; $('plPause').hidden = !plotRun; f(v); }; plotSay(t); $('plPause').hidden = true; $('plNext').hidden = false; $('plNext').focus(); });
async function plotGo() {
  if (!plink || plotRun) return; plotRun = true; plink.held = false; plotH(); $('plP').hidden = false; $('plP').value = 0; const L = plink; let ok = false;
  try {
    const a = Math.max(1, Math.min(pages, +$('pl0').value | 0 || S.page + 1)), b = Math.max(a, Math.min(pages, +$('pl1').value | 0 || a)); let ink = null;
    for (let i = a; i <= b; i++) {
      const r = await ask({ want: 'plot', view: i - 1, st: stOf({ look: 'scan' }), plot: { ...plotSet } }); if (r.err) throw Error(r.err); if (!plotRun) throw Error('stop'); const total = r.parts.reduce((s, p) => s + p.time, 0) || 1; let past = 0;
      if (i > a && !await plotWait(`Страница ${i}. Положите чистый лист${S.sides && PAPERS[S.paper].book && i % 2 === 0 ? ' или переверните этот' : ''} и нажмите «Дальше».`)) throw Error('stop');
      await L.run(plotHead(plotSet)); for (const p of r.parts) {
        if (ink !== p.ink && (ink || p.ink !== S.ink)) { await L.run(['G0 X0 Y0']); await L.settle(); if (!await plotWait(`Поставьте ручку: ${INKN[p.ink]}. Потом «Дальше».`)) throw Error('stop'); } ink = p.ink;
        L.on.step = (n, all) => { const now = performance.now(); if (now - plotT < 250 && n < all) return; plotT = now; const t = past + p.time * n / all, left = total - t; $('plP').value = t / total; if (L.state === 'run') plotSay(`Страница ${i}${b > a ? ' из ' + b : ''}: ${Math.floor(t / total * 100)}%, ещё ${left > 90 ? Math.round(left / 60) + ' мин' : Math.ceil(left) + ' с'}`); };
        await L.run(p.lines); past += p.time; L.on.step = null;
      }
      await L.run(plotTail(plotSet)); await L.settle();
    }
    ok = true; plotSay(b > a ? `Готово, страниц: ${b - a + 1}.` : 'Страница готова.');
  } catch (e) { L.on.step = null; plotSay(e.message === 'stop' ? 'Остановлено. Поднимаю ручку.' : e.message[0].toUpperCase() + e.message.slice(1)); if (plink === L && e.message === 'stop') { await new Promise(f => setTimeout(f, 700)); if (L.fw === 'grbl') await plotSend(['$X'], true); await plotSend(plotHead(plotSet), true); plotSay('Остановлено, ручка поднята.'); } }
  L.held = false; plotRun = false; $('plP').hidden = !ok; $('plNext').hidden = true; plotH();
}
function openPlot() { $('pl0').value = $('pl1').value = S.page + 1; $('plP').hidden = true; plotH(); if (!plink) plotSay(navigator.serial ? 'Включите плоттер, подсоедините кабель и нажмите «Подключить».' : 'Этот браузер не умеет работать с USB. Откройте программу в Chrome, Edge или Opera на компьютере либо скачайте G-code.'); $('plot').showModal(); }
function bindPlot() {
  $('plX').onclick = () => $('plot').close(); $('plot').addEventListener('cancel', e => { if (plotRun) e.preventDefault(); }); $('plOn').onclick = () => { if (plotRun) return; plotOpen(); }; $('plGo').onclick = plotGo; $('plNext').onclick = () => plotAsk?.(true);
  $('plPause').onclick = () => { if (!plink) return; if (plink.held) plink.resume(); else { plink.pause(); plotSay('Допишу штрих и остановлюсь.'); } plotH(); }; $('plStop').onclick = () => { plotRun = false; plotAsk?.(false); if (plink?.job) plink.stop(); };
  $('plLift').onclick = e => { const b = e.target.closest('[data-lift]'); if (!b) return; plotSet.lift = b.dataset.lift; plotSet.up = LIFTS[plotSet.lift].up; plotSet.down = LIFTS[plotSet.lift].down; plotSave(); plotH(); };
  $('plot').addEventListener('change', e => { const k = e.target.id?.slice(3), v = parseFloat(String(e.target.value).replace(',', '.')); if (plotNum[k]) { if (Number.isFinite(v)) plotSet[k] = Math.max(plotNum[k][0], Math.min(plotNum[k][1], v)); } else if (e.target.id === 'plTop') plotSet.top = e.target.checked; else if (e.target.id === 'plBaud') plotSet.baud = +e.target.value; else if (e.target.id === 'plStep') plotSet.step = +e.target.value; else return; plotSave(); plotH(); });
  $('plot').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b && !plotRun) plotSend(plotAct[b.dataset.g]()); }); $('plCmd').onkeydown = e => { if (e.key !== 'Enter') return; e.preventDefault(); const v = e.target.value.trim().toUpperCase(); if (v) { e.target.value = ''; plotSend([v]); } };
  navigator.serial?.addEventListener?.('disconnect', e => { if (port && (e.target === port || e.port === port)) { const l = plink; port = plink = null; l?.fail('связь с плоттером пропала'); plotSay('Плоттер отключился.'); plotH(); } }); addEventListener('beforeunload', e => { if (plotRun) e.preventDefault(); });
}
