const CACHE_NAME = 'cricpulse-os-v2';
const APP_SHELL = [
  './',
  './index.html',
  './obs.html',
  './manifest.webmanifest',
  './src/styles/m3-tokens.css',
  './src/styles/layout.css',
  './src/styles/components.css',
  './src/styles/obs.css',
  './src/main.js',
  './src/obsMain.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Never intercept or cache live sync SSE/REST streams or API calls
  if (url.pathname.startsWith('/__live_') || url.pathname.startsWith('/api/')) {
    return;
  }
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request))
  );
});
