// Paisa Aaya service worker: makes the app installable and lets it open with
// no signal. Pages and code are fetched fresh whenever the network answers
// (the team ships often), and the last good copy is used when it doesn't.
// Complaint data (/api/) is never cached: it must always be live.

const CACHE = 'paisa-aaya-v1';
const SHELL = [
  '/', '/index.html', '/office.html', '/manifest.webmanifest', '/office.webmanifest',
  '/src/styles.css', '/src/icon.svg', '/src/seed-complaints.json',
  '/src/app.js', '/src/office.js', '/src/pwa.js', '/src/conversation.js', '/src/nlu.js', '/src/voice.js',
  '/src/store.js', '/src/complaint.js', '/src/data.js',
  '/src/langs/index.js', '/src/langs/util.js', '/src/langs/hi.js', '/src/langs/bn.js', '/src/langs/en.js',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch {
      // Offline: same file without its query string (?lang=bn, ?source=pwa), then the page shell.
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      if (e.request.mode === 'navigate') {
        return (await cache.match(url.pathname.startsWith('/office') ? '/office.html' : '/index.html')) || Response.error();
      }
      return Response.error();
    }
  })());
});
