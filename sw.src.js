// Keeps the whole game on the device so it opens fast and plays without internet.
const VERSION = 'wakethief-__HASH__', FILES = __FILES__
addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())))
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('wakethief-') && n !== VERSION).map(n => caches.delete(n)))).then(() => clients.claim())))
addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(registration.scope)) return
  if (e.request.mode === 'navigate') { // newest page when online, saved page when not
    e.respondWith(fetch(e.request).catch(() => caches.match('./', { cacheName: VERSION })))
    return
  }
  e.respondWith(caches.match(e.request, { cacheName: VERSION, ignoreSearch: true }).then(r => r || fetch(e.request)))
})
