// Keeps a copy of the app (never what is entered in it) so it opens without internet.
// Change VERSION whenever any app file changes, so devices pick up the new copy.
const VERSION = '1';
const CACHE = 'nj-nursing-ce-' + VERSION;
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest',
  ...['app', 'core', 'data', 'quiz', 'store'].map(n => `js/${n}.js`), ...[180, 192, 512].map(n => `icons/icon-${n}.png`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('nj-nursing-ce-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await c.match('index.html')) || fetch(e.request)));
});
