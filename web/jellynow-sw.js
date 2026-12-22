/* JellyNow offline page.
   This small service worker only steps in when opening a page fails (no
   internet, or the server is off): it shows JellyNow's offline page instead
   of the browser's error. Everything else goes straight to Jellyfin,
   untouched, and nothing else is cached. */
var CACHE = 'jellynow-offline-1';
var PAGE = 'jellynow/offline.html';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.add(new Request(PAGE, { cache: 'reload' })); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('jellynow-offline-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.mode !== 'navigate') return;          // only whole-page loads
  e.respondWith(fetch(e.request).catch(function () {
    return caches.match(PAGE).then(function (r) {
      return r || new Response('JellyNow is offline', { headers: { 'Content-Type': 'text/plain' } });
    });
  }));
});
