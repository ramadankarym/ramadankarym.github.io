// Ramadan page service worker: always-fresh assets with offline fallback.
const CACHE = 'ramadan-site-v42';
const CORE = [
  './', './fonts.css?v=1', './styles.css?v=10', './preview-hero.css?v=11', './desktop-fit.css?v=1',
  './desktop-pages.css?v=1', './rk-layout.css?v=1', './date-highlight.css?v=1', './social-buttons.css',
  './v10.css?v=14', './hijri.js?v=1', './cards.css?v=1', './countdown-core.js?v=24', './app.js?v=30', './v10.js?v=26', './rk-layout.js?v=2',
  './prayer-times.js?v=5', './surprise.js?v=3', './rajab-celebration.js?v=1', './manifest.webmanifest?v=10'
];
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // No cache:'reload' here: the page has just fetched these, so add() takes
      // them from the HTTP cache instead of downloading everything twice.
      .then((c) => Promise.all(CORE.map((u) => c.add(new URL(u, self.location.href).href).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' }).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
      }
      return response;
    }).catch(() => caches.match(event.request).then((cached) => {
      if (cached) return cached;
      if (event.request.mode === 'navigate') {
        const isEn = new URL(event.request.url).pathname.indexOf('/en/') === 0;
        return caches.match(isEn ? './en/' : './index.html').then((page) => page || caches.match('./index.html'));
      }
      return Response.error();
    }))
  );
});

// تذكير الإمساك والإفطار: الضغط على التنبيه يرجّع لصفحة الموقع.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) if ('focus' in client) return client.focus();
      return self.clients.openWindow(new URL(url, self.location.href).href);
    })
  );
});
