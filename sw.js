/* CBC INTELLIGENCE - minimal pass-through service worker (Android Chrome WebAPK installability).
   No precache, no runtime cache: every request falls through to the browser's default network path,
   so a stale HTML cache can never be served from this worker. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) { event.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (event) {
  /* intentionally no respondWith(): default browser passthrough, no SW cache layer */
});
