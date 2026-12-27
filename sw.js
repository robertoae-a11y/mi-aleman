/* Offline-Speicher. Bei jeder Änderung an der App die Nummer erhöhen. */
var VERSION = 'aleman-1';
var FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest',
  'data/base.js', 'data/cards-0.js', 'data/cards-a.js', 'data/cards-b.js', 'data/cards-c.js', 'data/cards-d.js', 'data/cards-e.js',
  'data/cloze-0.js', 'data/cloze-f.js', 'data/dialogs-f.js',
  'js/core.js', 'js/sound.js', 'js/ui.js', 'js/practice.js', 'js/app.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('aleman-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || e.request.url.indexOf(self.registration.scope) !== 0) return;
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (r) { return r || fetch(e.request); });
  }));
});
