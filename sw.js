/** Tomatoes – Service Worker: cache shell for offline */
const CACHE_NAME = 'tomatoes-v1';
const URLS = [
  '/',
  '/index.html',
  '/css/main.css',
  '/js/app.js',
  '/js/state.js',
  '/js/storage.js',
  '/js/audio.js',
  '/js/timer.js',
  '/js/views.js',
  '/manifest.json',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.endsWith('.js') || u.pathname.endsWith('.css') || u.pathname.endsWith('.html') || u.pathname === '/' || u.pathname.endsWith('.json') || u.pathname.includes('/icons/')) {
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request).then(r => {
        const clone = r.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        return r;
      }))
    );
  }
});
