// Основа: случайные числа с зерном и мелкие функции.
// Все модули — обычные скрипты в одной области видимости: сборка склеивает их по порядку имён.
'use strict';

const GAUSS = new Float64Array(8192); // нормальное распределение таблицей: вызовов сотни тысяч на страницу
for (let i = 0; i < 8192; i++) { let lo = -3, hi = 3; const p = (i + .5) / 8192, cdf = x => { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - d : d; }; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; cdf(m) < p ? lo = m : hi = m; } GAUSS[i] = Math.max(-2.6, Math.min(2.6, lo)); }
function rng(seed) {
  let a = (seed >>> 0) || 1;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.n = (s = 1) => s * GAUSS[(f() * 8192) | 0];
  f.u = (a, b) => a + (b - a) * f();
  f.p = p => f() < p;
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  return f;
}
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const norm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
