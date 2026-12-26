/* Planner: service worker. Pagina se ia întâi din rețea (deci o versiune nouă apare imediat), iar fără internet din copia salvată.
   Nu atinge localStorage și nu interceptează alte adrese (Dropbox). Datele tale nu trec pe aici. */
const CACHE = 'planner-2.0.1';
const FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', './apple-touch-icon.png'];
/* un fișier lipsă nu blochează instalarea: fiecare se salvează separat */
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fetch(f, { cache: 'no-cache' }).then(r => r.ok && c.put(f, r)).catch(() => {}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('planner-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), root = new URL('./', self.registration.scope); if (e.request.method !== 'GET' || u.origin !== root.origin || !u.pathname.startsWith(root.pathname)) return;
  if (e.request.mode === 'navigate') return e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match('./'), net = fetch(e.request.url.split('#')[0], { cache: 'no-cache' }).then(r => { if (r.ok) c.put('./', r.clone()); return r; });
    if (!old) return net; /* rețea lentă: după 4 s se deschide copia salvată, iar cea nouă se descarcă în fundal */
    e.waitUntil(net.catch(() => {})); return Promise.race([net.then(r => r.ok ? r : old), new Promise(r => setTimeout(() => r(old), 4000))]).catch(() => old);
  })());
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
