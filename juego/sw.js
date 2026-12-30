// Permite jugar sin internet. VERSION se cambia sola en cada publicación.
const VERSION = 'dev';
const CACHE = `brickblast-${VERSION}`;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'js/main.js', 'js/engine.js', 'js/levels.js', 'js/pictures.js', 'js/save.js', 'js/shop.js', 'js/daily.js', 'js/achievements.js', 'js/render.js', 'js/audio.js', 'js/aim.js', 'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png'];

self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('brickblast-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
