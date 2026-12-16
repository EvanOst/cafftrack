/* CaffTrack 2.0 Beta: online-first service worker; no response caching. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  try {
    for (const key of await caches.keys()) {
      if (/cafftrack/i.test(key)) await caches.delete(key);
    }
  } catch (error) { console.warn('Old cache cleanup skipped', error); }
  await self.clients.claim();
})()));
