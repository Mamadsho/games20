// При каждом изменении файлов игры увеличь номер версии.
const CACHE = 'games20-v3';
const FONTS = 'games20-fonts';
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Nunito:wght@700;900&display=swap';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];

// Шрифт желателен, но не обязателен: без него игра берёт системный.
async function saveFonts() {
  const cache = await caches.open(FONTS), css = await fetch(FONT_CSS);
  if (!css.ok) return;
  await cache.put(FONT_CSS, css.clone());
  const urls = [...new Set((await css.text()).match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g) || [])];
  await Promise.allSettled(urls.map(u => cache.add(u)));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
    await saveFonts().catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('games20-') && k !== CACHE && k !== FONTS) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Страница: сначала сеть (до 3 секунд), потом сохранённая копия.
async function page(req) {
  const cache = await caches.open(CACHE), saved = await cache.match('./');
  const net = fetch(req).then(r => { if (r.ok) cache.put('./', r.clone()); return r; });
  if (!saved) return net;
  net.catch(() => {});
  const slow = new Promise(done => setTimeout(done, 3000, saved));
  return Promise.race([net.then(r => r.ok ? r : saved), slow]).catch(() => saved);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') return e.respondWith(page(e.request));
  if (u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then(r => r || fetch(e.request)));
});
