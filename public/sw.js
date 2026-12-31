/* E-WARDROBE Offline PWA Service Worker */
const STATIC_CACHE_PREFIX = 'e-wardrobe-static-';
const STATIC_CACHE = '__EWARDROBE_STATIC_CACHE__';
const IMAGE_CACHE = 'e-wardrobe-images-v1';
const PRECACHE_URLS = __EWARDROBE_PRECACHE_URLS__;

const EXCLUDED_API_HOSTS = new Set([
  'data.weather.gov.hk',
  'api.open-meteo.com',
  'generativelanguage.googleapis.com',
  'api.openai.com',
  'openrouter.ai',
  'api.deepseek.com',
]);

function isExcludedRequest(url) {
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    return true;
  }
  if (EXCLUDED_API_HOSTS.has(url.hostname)) {
    return true;
  }
  // Strictly exclude Supabase REST / Auth / Realtime / Functions (keep Storage public images cacheable)
  if (
    url.hostname.endsWith('.supabase.co') &&
    !url.pathname.includes('/storage/v1/object/public/')
  ) {
    return true;
  }
  return false;
}

function isCacheableImageRequest(request, url) {
  if (request.destination === 'image') return true;
  if (
    url.hostname.endsWith('.supabase.co') &&
    url.pathname.includes('/storage/v1/object/public/')
  ) {
    return true;
  }
  return false;
}

function isStaticShellAsset(request, url) {
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    return true;
  }
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith('/assets/')) return true;
  return (
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'font' ||
    request.destination === 'manifest' ||
    /\.(?:js|css|woff2?|ttf|otf|png|jpg|jpeg|webp|svg|ico|webmanifest|json)$/i.test(
      url.pathname
    )
  );
}

self.addEventListener('install', (event) => {
  const urls = Array.isArray(PRECACHE_URLS) ? PRECACHE_URLS : ['/', '/index.html'];
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          urls.map((u) =>
            fetch(u, { cache: 'reload' }).then((res) => {
              if (res && res.ok) {
                return cache.put(u, res);
              }
              return null;
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) => name.startsWith(STATIC_CACHE_PREFIX) && name !== STATIC_CACHE
            )
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event?.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function networkFirstNavigation(request) {
  const cache = await caches.open(STATIC_CACHE);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const networkRes = await fetch(request, { signal: controller.signal });
    clearTimeout(timer);
    if (networkRes && networkRes.ok) {
      cache.put('/index.html', networkRes.clone()).catch(() => {});
      return networkRes;
    }
  } catch {
    // Offline or weak-signal timeout -> fall through to cached app shell
  }
  const cachedIndex = (await cache.match('/index.html')) || (await cache.match('/'));
  if (cachedIndex) return cachedIndex;
  return new Response('E-WARDROBE 離線快取尚未就緒，請先在連線狀態下開啟一次。', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

async function cacheFirstStatic(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res && (res.ok || res.type === 'opaque')) {
    cache.put(request, res.clone()).catch(() => {});
  }
  return res;
}

async function cacheFirstImage(request) {
  const cache = await caches.open(IMAGE_CACHE);
  const cached = (await cache.match(request)) || (await cache.match(request.url));
  if (cached) return cached;
  try {
    const res = await fetch(request);
    if (res && (res.ok || res.type === 'opaque')) {
      cache.put(request.url, res.clone()).catch(() => {});
    }
    return res;
  } catch {
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Strictly never intercept non-GET mutations (POST/PUT/PATCH/DELETE)
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept or cache Supabase DB/Auth/Realtime, /api/*, Weather, or AI endpoints
  if (isExcludedRequest(url)) return;

  // Do not intercept sw.js itself so updates always reach the browser
  if (url.origin === self.location.origin && url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (isCacheableImageRequest(request, url)) {
    // Same-origin app icons go in static cache; garment images go in IMAGE_CACHE
    if (
      url.origin === self.location.origin &&
      (url.pathname === '/apple-touch-icon.png' || url.pathname === '/icon-512.png')
    ) {
      event.respondWith(cacheFirstStatic(request));
      return;
    }
    event.respondWith(cacheFirstImage(request));
    return;
  }

  if (isStaticShellAsset(request, url)) {
    event.respondWith(cacheFirstStatic(request));
  }
});
