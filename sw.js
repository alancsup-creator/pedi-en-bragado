const CACHE_NAME = 'peb-v2';
const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4';
const urlsToCache = ['./', './index.html', './manifest.json', './icon-192.png', SDK];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(urlsToCache.map(url => cache.add(url)))
    )
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Supabase y placeholders van directo a la red
  if (url.hostname.includes('supabase.co') || url.hostname.includes('placehold.co')) return;
  // Solo manejamos nuestro origen y el SDK; el resto (Unsplash, etc.) lo resuelve el navegador
  const esNuestro = url.origin === self.location.origin;
  if (!esNuestro && req.url !== SDK) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        const esRetornoOAuth = url.search.includes('code=') || url.hash.includes('access_token');
        if (res && res.status === 200 && res.type === 'basic' && !esRetornoOAuth) {
          const copia = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copia));
        }
        return res;
      })
      .catch(async () => {
        const enCache = await caches.match(req, { ignoreSearch: true });
        if (enCache) return enCache;
        if (req.mode === 'navigate') {
          const inicio = await caches.match('./index.html');
          if (inicio) return inicio;
        }
        return new Response('Sin conexión', { status: 503, statusText: 'Offline' });
      })
  );
});
