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

// Feast notifications (runs only where the browser supports background checks)
importScripts('assets/feasts.js');
self.addEventListener('periodicsync', event => {
  if (event.tag !== 'mm-feasts') return;
  event.waitUntil((async () => {
    const today = self.MMFeasts.upcoming(new Date()).filter(f => f.days === 0);
    const stamp = new Date().toDateString();
    const store = await caches.open('mm-notify');
    const last = await store.match('last');
    if (!today.length || (last && await last.text() === stamp)) return;
    await self.registration.showNotification('Today’s feast', { body: today.map(f => f.name).join('\n'), tag: 'mm-feast', icon: 'assets/icon-192.png' });
    await store.put('last', new Response(stamp));
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(new URL('feasts.html', self.registration.scope).href));
});
