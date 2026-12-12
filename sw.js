// OpenCBCT Planner service worker: makes the installed app work offline.
// It only ever fetches the app's own files, from the same site the app was opened from, and keeps them in the
// browser's cache. Scans are never sent anywhere: the page itself still cannot make network connections
// (its security policy has connect-src 'none'), and this worker ignores every request that is not one of the files below.
const VERSION = 'ocp-1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './demo/sample-scan-M01.js'];
const OWN = new Set(FILES.map(f => new URL(f, self.location).href));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Cached copy first (works offline); then refresh that one file from the same site in the background, so an
// updated app is used from the next start.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url); url.search = ''; url.hash = '';
  if (req.method !== 'GET' || !OWN.has(url.href)) return; // not one of our files: the browser handles it as usual
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(url.href);
    const fresh = fetch(req).then(r => { if (r.ok) c.put(url.href, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(fresh); return hit; }
    return (await fresh) || new Response('Offline and not cached yet', { status: 503 });
  }));
});
