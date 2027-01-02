/* Planner: service worker. Pagina se ia întâi din rețea (deci o versiune nouă apare imediat), iar fără internet din copia salvată.
   Dacă pagina e pusă în spatele unei autentificări (ex. Cloudflare Access), redirecționarea spre login trece la browser, nu e ascunsă de copia salvată.
   Nu atinge localStorage și nu interceptează alte adrese (Dropbox). Datele tale nu trec pe aici. */
const CACHE = 'planner-2.0.11';
const FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', './apple-touch-icon.png'];
/* un fișier lipsă nu blochează instalarea: fiecare se salvează separat */
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fetch(f, { cache: 'no-cache' }).then(r => r.ok && !r.redirected && c.put(f, r)).catch(() => {}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('planner-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), root = new URL('./', self.registration.scope); if (e.request.method !== 'GET' || u.origin !== root.origin || !u.pathname.startsWith(root.pathname)) return;
  if (e.request.mode === 'navigate') return e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match('./'), net = fetch(e.request.url.split('#')[0], { cache: 'no-cache', redirect: 'manual' }).then(r => { if (r.ok) c.put('./', r.clone()); return r; });
    if (!old) return net; /* rețea lentă: după 4 s se deschide copia salvată, iar cea nouă se descarcă în fundal */
    e.waitUntil(net.catch(() => {})); return Promise.race([net.then(r => r.ok || r.type === 'opaqueredirect' ? r : old), new Promise(r => setTimeout(() => r(old), 4000))]).catch(() => old);
  })());
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
/* Notificări: Chrome trezește service worker-ul când vrea el (periodicsync). Lista e scrisă de planner în cache-ul „notif-planner”; aici se arată doar ce a venit la rând și încă are rost. */
const due = async () => {
  const c = await caches.open('notif-planner'), rd = async (k, d) => { try { return await (await c.match(k)).json(); } catch { return d; } }, l = await rd('./__notif', []), f = await rd('./__fired', {}), now = Date.now();
  if ((await self.clients.matchAll({ type: 'window' })).some(w => w.visibilityState === 'visible')) return; /* planner-ul e deschis și anunță singur */
  for (const x of l) if (x.at <= now && now <= x.till && f[x.id] !== x.d) { f[x.id] = x.d; await self.registration.showNotification(x.t, { body: x.b, tag: 'planner-' + x.id, icon: './icon-192.png', data: { h: x.h } }); }
  await c.put('./__fired', new Response(JSON.stringify(f)));
};
self.addEventListener('periodicsync', e => { if (e.tag === 'planner-notif') e.waitUntil(due()); });
self.addEventListener('notificationclick', e => {
  e.notification.close(); const h = e.notification.data?.h || 'azi';
  e.waitUntil((async () => { const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0]; if (w) { await w.focus().catch(() => {}); w.postMessage({ go: h }); } else await self.clients.openWindow('./#/' + h); })());
});
