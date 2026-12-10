// Ramadan page service worker: always-fresh assets with offline fallback.
const CACHE = 'ramadan-site-v35';
const CORE = [
  './', './index.html', './en/', './styles.css', './app.js', './countdown-core.js', './tool.js', './scenes.js',
  './preview-hero.css', './v10.css', './v10.js', './daily-card.js', './ramadan-logo.svg',
  './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './styles.css?v=10', './app.js?v=28', './countdown-core.js?v=23', './tool.js?v=26', './scenes.js?v=22',
  './preview-hero.css?v=11', './v10.css?v=14', './v10.js?v=26', './daily-card.js?v=23', './card/', './card/card-scene.js',
  './desktop-fit.css?v=1', './desktop-pages.css?v=1', './rk-layout.css?v=1', './rk-layout.js?v=2',
  './prayer-times.js?v=3', './prayer-times-en.js?v=1', './surprise.js?v=3', './rajab-celebration.js?v=1',
  './fonts.css?v=1', './23-tjz.woff2', './date-highlight.css?v=1'
];
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(CORE.map((u) => c.add(new Request(new URL(u, self.location.href).href, { cache: 'reload' })).catch(() => null))))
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
