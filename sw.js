/* Программа открывается без интернета и ставится на телефон.
   Страница всегда берётся из сети, а сохранённая копия — только если сети нет или она молчит четыре секунды.
   То, чем поделились из другого приложения, остаётся на устройстве: запрос «share» перехватывается здесь и в сеть не уходит. */
const C = 'konspekt-1', SHARE = 'konspekt-share', CORE = ['./', 'manifest.webmanifest', 'icons/192.png', 'icons/512.png', 'icons/180.png'];
addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C && n !== SHARE).map(n => caches.delete(n)))).then(() => clients.claim())));
const keep = async (req, res) => { if (res.ok || res.type === 'opaque') (await caches.open(C)).put(req, res.clone()); return res; };
async function page() {
  const net = fetch('./', { cache: 'no-cache' }).then(r => keep('./', r)), slow = new Promise(f => setTimeout(f, 4000)); try { const r = await Promise.race([net, slow]); if (r && r.ok) return r; } catch (e) {}
  return await caches.match('./') || net;
}
async function shared(req) {
  const f = await req.formData(), c = await caches.open(SHARE); for (const k of await c.keys()) await c.delete(k); await c.put('text', new Response(JSON.stringify({ title: f.get('title') || '', text: f.get('text') || '' })));
  let i = 0; for (const q of f.getAll('files')) if (q && q.name !== undefined) await c.put('file-' + i++, new Response(q, { headers: { 'x-name': encodeURIComponent(q.name), 'content-type': q.type || 'application/octet-stream' } })); return Response.redirect('./?shared', 303);
}
addEventListener('fetch', e => {
  const u = new URL(e.request.url), here = u.origin === location.origin && u.pathname.startsWith(new URL('./', location).pathname);
  if (here && e.request.method === 'POST' && u.pathname.endsWith('/share')) return e.respondWith(shared(e.request)); if (e.request.method !== 'GET') return;
  if (here && e.request.mode === 'navigate' && /\/(index\.html)?$/.test(u.pathname)) return e.respondWith(page());
  if (here && /\/(icons\/|manifest)/.test(u.pathname) || /^fonts\.(googleapis|gstatic)\.com$/.test(u.host)) e.respondWith(caches.match(e.request).then(hit => { const net = fetch(e.request).then(r => keep(e.request, r)); if (hit) { net.catch(() => {}); return hit; } return net; }));
});
