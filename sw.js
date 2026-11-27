/* RE:ESG 마음루틴 v3.1.1 · 오프라인 앱 셸 */
'use strict';

const SCOPE = new URL(self.registration.scope);
const PREFIX = 'reesg-mindroutine-shell:' + SCOPE.pathname + ':';
const CACHE = PREFIX + 'v3.1.1.1';
const SHELL = new URL('./index.html', SCOPE).href;
const FILES = [
  './index.html', './assets/styles.css', './assets/fern.webp', './assets/mark.png',
  './src/core.js', './src/model.js', './src/storage.js', './src/output.js',
  './src/config.js', './src/ui.js', './src/forms.js', './src/cards.js', './src/practice.js', './src/app.js',
].map(path => new URL(path, SCOPE).href);
const ASSETS = new Set(FILES);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin) return;
  const isApp = request.mode === 'navigate' && (url.pathname === SCOPE.pathname || url.pathname === new URL(SHELL).pathname);
  const asset = isApp ? SHELL : url.href;
  if (!ASSETS.has(asset)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(asset)) || fetch(asset);
  })());
});
