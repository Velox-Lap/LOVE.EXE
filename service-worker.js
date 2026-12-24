/* LOVE.EXE 6.0 — versioned app-shell cache with safe update behavior. */
const CACHE_NAME = 'love-exe-shell-v6-0-1';
const CACHE_PREFIX = 'love-exe-shell-';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './birthday-protocol.css',
  './ui-enhancements.css',
  './creator-studio.css',
  './app.js',
  './birthday-protocol.js',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations prefer the newest HTML, with a cache fallback when offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('./index.html', response.clone());
        }
        return response;
      } catch {
        return (await caches.match('./index.html')) || new Response('LOVE.EXE is offline. Reconnect once to load the app shell.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // App-shell assets use stale-while-revalidate for fast repeat visits and fresh files.
  const networkUpdate = fetch(request).then(async (response) => {
    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  });
  event.waitUntil(networkUpdate.catch(() => undefined));
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try { return await networkUpdate; }
    catch { return new Response('', { status: 504, statusText: 'Offline and not cached' }); }
  })());
});
