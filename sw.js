// Scope-specific cache keeps other GitHub Pages apps separate.
const PREFIX = 'dino-chef-' + self.registration.scope + '-';
const CACHE = PREFIX + 'v1';
const LOCAL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const CDN = ['https://cdn.tailwindcss.com', 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;500;700;800&display=swap'];
const external = new Set(['https://cdn.tailwindcss.com', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com']);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(LOCAL);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
    // Optional external resources never block service-worker installation.
    const cache = await caches.open(CACHE);
    await Promise.allSettled(CDN.map(async url => {
      const response = await fetch(url, {mode: 'no-cors'});
      if (response.ok || response.type === 'opaque') await cache.put(url, response);
    }));
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const local = url.href.startsWith(self.registration.scope);
  if (!local && !external.has(url.origin)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const usable = cached && (cached.type !== 'opaque' || req.mode === 'no-cors');
    if (req.mode === 'navigate' && local) {
      try {
        const response = await fetch(req);
        if (response.ok) await cache.put(req, response.clone());
        return response;
      } catch (err) { return cached || await cache.match('./index.html') || Response.error(); }
    }
    if (usable) return cached;
    try {
      const response = await fetch(req);
      if (response.ok || response.type === 'opaque') await cache.put(req, response.clone());
      return response;
    } catch (err) { return Response.error(); }
  })());
});
