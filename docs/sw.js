// Keeps the whole game on the device so it opens fast and plays without internet.
const VERSION = 'wakethief-e2196870ec', FILES = ["./","blade.glb","captain.glb","corvette.glb","corvette_ao.webp","deck_n.webp","deck_s.webp","flagship.glb","flagship_ao.webp","game.js","heavy.glb","hero.glb","hull_n.webp","hull_s.webp","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/maskable-512.png","licenses/LICENSE.saira-extra-condensed.txt","licenses/LICENSE.saira-stencil-one.txt","licenses/LICENSE.three.txt","licenses/LICENSE.txt","licenses/README.md","manifest.webmanifest","props.glb","raider.glb","raider_ao.webp","rifle.glb","saira-extra-condensed-latin-500-normal.woff2","saira-extra-condensed-latin-700-normal.woff2","saira-stencil-one-latin-400-normal.woff2","ships.json","smoke.png","snd/aim.mp3","snd/alarm.mp3","snd/block.mp3","snd/boost.mp3","snd/core.mp3","snd/engine.mp3","snd/engine.ogg","snd/explosion.mp3","snd/go.mp3","snd/gun.mp3","snd/heavy.mp3","snd/hit0.mp3","snd/hit1.mp3","snd/hit2.mp3","snd/hurt.mp3","snd/jet.mp3","snd/jet.ogg","snd/jump.mp3","snd/land.mp3","snd/m_brass.mp3","snd/m_brass.ogg","snd/m_drums.mp3","snd/m_drums.ogg","snd/m_low.mp3","snd/m_low.ogg","snd/m_pulse.mp3","snd/m_pulse.ogg","snd/mine.mp3","snd/open.mp3","snd/perfect.mp3","snd/roar.mp3","snd/roll.mp3","snd/shot.mp3","snd/slam.mp3","snd/splash.mp3","snd/storm.mp3","snd/storm.ogg","snd/swing0.mp3","snd/swing1.mp3","snd/swing2.mp3","snd/thunder.mp3","snd/ui.mp3","snd/wind.mp3","water_n.webp","wear_n.webp","wear_s.webp"]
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
