// SERVICE WORKER: a helper the browser keeps running beside the website, so the app opens without internet.
// It answers from its saved copy at once, then fetches a newer one in the background for next time.
// So after you upload a change, the first visit still shows the old version and the second shows the new one.
const CACHE = 'workout-5';
const FILES = ['./', 'index.html', 'style.css', 'font.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  ...['helpers', 'data', 'demo', 'coach', 'timer', 'train', 'progress', 'plan', 'app', 'sync'].map(name => `js/${name}.js`)];

addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => skipWaiting())));

addEventListener('activate', event => event.waitUntil(
  caches.keys().then(names => Promise.all(names.filter(n => n.startsWith('workout-') && n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim())));

addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(event.request, { ignoreSearch: true });
    const newer = fetch(event.request, { cache: 'no-cache' }).then(answer => {
      if (answer.ok) cache.put(event.request.url.split('?')[0], answer.clone());
      return answer;
    });
    if (!saved) return newer;
    event.waitUntil(newer.catch(() => {})); // no internet is fine, the saved copy is already on screen
    return saved;
  }));
});
