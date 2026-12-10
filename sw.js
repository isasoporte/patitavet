// Service worker: la app funciona sin internet una vez cargada.
const CACHE = 'patitavet-v1.6.4';
const ARCHIVOS = ['./', './index.html', './css/app.css', './js/app.js', './js/core.js', './js/docs.js', './js/screens.js', './js/modals.js', './js/actions.js', './js/extras.js', './js/util.js', './js/store.js', './js/seed.js', './js/config.js', './js/supabase-adapter.js', './js/planes.js', './js/importar.js', './js/tarjeta.js', './js/caja.js', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Red primero, caché si no hay internet (así siempre recibes la versión nueva).
  e.respondWith(fetch(req).then((res) => { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); return res; }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))));
});
