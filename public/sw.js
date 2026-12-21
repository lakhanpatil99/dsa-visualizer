/* AlgoMania Minimal Navigation-Only Service Worker (V1)
 * Strictly network-first for page navigations with /offline.html fallback.
 * Never caches /api/*, /_next/data/*, auth flows, or third-party SDK/CDN requests.
 * Kill switch: copy /sw-kill-switch.js to /sw.js or set NEXT_PUBLIC_DISABLE_SW=true.
 */
const SW_CACHE = 'algomania-offline-v2';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SW_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SW_CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

function shouldIgnoreNavigation(request) {
  if (request.method !== 'GET' || request.mode !== 'navigate') return true;
  try {
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return true;
    const path = url.pathname;
    if (
      path.startsWith('/api/') ||
      path.startsWith('/_next/') ||
      path.startsWith('/auth/') ||
      path === '/offline.html'
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

self.addEventListener('fetch', (event) => {
  if (shouldIgnoreNavigation(event.request)) return;

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cache = await caches.open(SW_CACHE);
      const cachedOffline = await cache.match(OFFLINE_URL);
      return cachedOffline || Response.error();
    })
  );
});
