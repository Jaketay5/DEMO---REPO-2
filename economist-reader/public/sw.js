// Keeps the app itself on the phone so it opens with no connection.
// Issues and pictures live in the app's own storage; this only covers the page, code and fonts.
const CACHE = 'weekly-shell-v1';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon-180.png', '/icon-512.png'])));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return;
  const put = (res) => {
    if (res && (res.ok || res.type === 'opaque')) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req.mode === 'navigate' ? '/' : req, copy));
    }
    return res;
  };
  if (req.mode === 'navigate') {
    // newest page when online, saved page when not
    e.respondWith(fetch(req).then(put).catch(() => caches.match('/')));
    return;
  }
  // code files have unique names, fonts never change: saved copy first
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(put)));
});
