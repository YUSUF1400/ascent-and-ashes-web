/* Ascent & Ashes — Studio HQ · Service Worker (app-shell cache + live-state bridge)
   BUILD_ID is injected by scripts/build.py */
var BUILD_ID = '__BUILD_ID__';
var CACHE = 'aa-studio-' + BUILD_ID;

var PRECACHE = [
  './',
  './index.html',
  './css/styles.css',
  './js/data.js',
  './js/app.js',
  './manifest.json',
  './data/live-state.json',
  './assets/logo.png',
  './assets/banner.jpg',
  './assets/pilot-01-thumbnail.jpg',
  './assets/pilot-02-thumbnail.jpg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
  './assets/favicon.png',
  './assets/favicon.ico',
  './assets/fonts/BarlowCondensed-Medium.ttf',
  './assets/fonts/BarlowCondensed-SemiBold.ttf',
  './assets/fonts/BarlowCondensed-Bold.ttf',
  './assets/fonts/Inter-Regular.ttf',
  './assets/fonts/IBMPlexMono-Regular.ttf',
  './assets/fonts/IBMPlexMono-Medium.ttf',
  './assets/fonts/NotoSansArabic-Regular.ttf',
  './assets/fonts/NotoSansArabic-Bold.ttf'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(PRECACHE.map(function (url) { return new Request(url, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('aa-studio-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // App navigation: network first, fall back to cached shell (hash routing keeps everything in index.html)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
      })
    );
    return;
  }

  // Live-state feed: always network-first so Asra's GitHub updates show up immediately; fall back to cache when offline
  if (url.pathname.indexOf('/data/live-state.json') !== -1) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (r) { return r || new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } }); });
      })
    );
    return;
  }

  // Static assets: cache first with background refresh (stale-while-revalidate)
  event.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
