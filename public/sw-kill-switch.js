/* AlgoMania Service Worker Kill Switch
 * Replace public/sw.js with this file (or serve this as /sw.js) to unregister
 * the service worker for all existing clients and clear offline caches immediately.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll())
      .then((clients) => {
        clients.forEach((client) => {
          if (client.navigate) client.navigate(client.url).catch(() => {});
        });
      })
  );
});
