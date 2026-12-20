// Dünya Nabzı – uygulama kabuğunu önbelleğe alır (çevrimdışı açılış, hızlı yükleme). API istekleri her zaman ağdan.
const C = 'dn-v7';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', 'app.js', 'style.css', 'vendor/globe-bundle.js', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css']).catch(() => {}))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const big = /\/(img|vendor)\//.test(u.pathname) || u.pathname.endsWith('.geojson');
  e.respondWith(big
    ? caches.match(e.request).then(r => r || fetch(e.request).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); return res; }))
    : fetch(e.request).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); return res; }).catch(() => caches.match(e.request)));
});
