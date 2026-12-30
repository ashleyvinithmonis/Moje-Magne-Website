'use strict';
// Network first, so updates show at once; the saved copy is used when offline.
const CACHE = 'mm-library';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/_vercel/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    url.search = '';
    url.hash = '';
    try {
      const res = await fetch(req);
      if (res.ok && !res.redirected) e.waitUntil(cache.put(url.href, res.clone()).catch(() => {}));
      return res;
    } catch (err) {
      const hit = await cache.match(url.href) || await cache.match(url.href.replace(/index\.html$/, ''));
      if (hit) return hit;
      if (req.mode === 'navigate') {
        return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><p>You are offline and this page is not saved yet. Use "Save for offline" when you have internet.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      throw err;
    }
  })());
});
