const CACHE_NAME = 'cinema-center-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/catalog.html',
  '/product.html',
  '/cart.html',
  '/account.html',
  '/favorites.html',
  '/orders.html',
  '/about.html',
  '/help.html',
  '/collections.html'
];

// Install event
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(urlsToCache);
      })
  );
});

// Fetch event
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isApi = isSameOrigin && url.pathname.startsWith('/api/');
  const isCrossOrigin = !isSameOrigin;

  // Never intercept API or cross-origin requests
  if (isApi || isCrossOrigin) {
    event.respondWith(fetch(req).catch(() => new Response('Network error', { status: 502 })));
    return;
  }

  // Cache-first for same-origin navigation/assets
  event.respondWith(
    caches.match(req).then(cacheRes => cacheRes || fetch(req))
  );
});

// Activate event
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
}); 