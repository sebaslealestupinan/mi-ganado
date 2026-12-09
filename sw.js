// Service worker mínimo: cachea la "cáscara" de la app para que abra rápido.
const CACHE = 'ganado-shell-v1';
const SHELL = ['./', './index.html', './app.js', './config.js', './manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Red primero, caché como respaldo
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
