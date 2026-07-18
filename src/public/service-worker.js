// Acorn Ledger service worker — robust auto-updating cache.
//
// The ONLY thing you bump on a release is CACHE_VERSION. Everything else
// (which files are fresh, when old caches die) follows from it. This removes
// the old footgun where ?v= query strings had to be hand-synced in 3 places.
const CACHE_VERSION = 'v33-2026-07-18';
const CACHE_NAME = `acorn-ledger-${CACHE_VERSION}`;

// App shell precached for offline. Bare paths (no ?v=) — versioning is handled
// by CACHE_VERSION + the fetch strategies below, not by manual query strings.
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/browser-ocr.js',
  '/receipt-parser.js',
  '/storage.js',
  '/presets.js',
  '/profile.js',
  '/hero-eye.js',
  '/quack-loader.js',
  '/data/category-list.json',
  '/data/business-purposes.json',
  '/vendor/tesseract/tesseract.min.js',
  '/vendor/tesseract/worker.min.js',
  '/vendor/tesseract-core/tesseract-core.wasm.js',
  '/vendor/tesseract-core/tesseract-core-simd.wasm.js',
  '/vendor/tesseract-core/tesseract-core-lstm.wasm.js',
  '/vendor/tesseract-core/tesseract-core-simd-lstm.wasm.js',
  '/vendor/tesseract-core/tesseract-core.wasm',
  '/vendor/tesseract-core/tesseract-core-simd.wasm',
  '/vendor/tesseract-core/tesseract-core-lstm.wasm',
  '/vendor/tesseract-core/tesseract-core-simd-lstm.wasm',
  '/tessdata/eng.traineddata.gz',
  '/assets/loading.webp',
  '/assets/upload-duck-cloud.png',
  '/assets/fab-camera.png',
  '/assets/edit-duck.png',
  '/assets/label-receipt-duck.png',
  '/assets/duck-foot.png',
  '/assets/leaf-sprig.png',
  '/assets/duck-fallback.svg',
  '/manifest.webmanifest',
  '/assets/hero.png',
  '/assets/squirrel-camera.png',
  '/assets/squirrel-sparkle.png',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/apple-touch-icon.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  // Precache the shell, but DO NOT auto-activate. We wait until the page tells
  // us to (so the user gets a "new version" prompt instead of a surprise swap).
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
});

self.addEventListener('activate', (event) => {
  // Delete every cache that isn't the current version, then take control.
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// The page posts this when the user accepts the "new version" prompt.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Network-first: always try fresh, fall back to cache (keeps offline navigation working).
async function networkFirst(request, fallbackUrl) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(fallbackUrl || request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(fallbackUrl || request);
    if (cached) return cached;
    throw error;
  }
}

// Stale-while-revalidate: serve cache instantly, refresh in the background so
// the NEXT load is fresh. Never leaves the user permanently stuck on old code.
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.status === 200 && response.type === 'basic') {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return; // POST APIs (parse/export/drive) pass straight through

  const url = new URL(request.url);

  // API responses are NEVER cached — always hit the network so data is never stale.
  if (url.pathname.startsWith('/api/')) return;

  // Only manage same-origin GETs. Cross-origin (Google Fonts) falls through to network.
  if (url.origin !== self.location.origin) return;

  // HTML navigations → network-first so new versions always propagate.
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, '/index.html'));
    return;
  }

  // Static assets (JS/CSS/images) → stale-while-revalidate.
  event.respondWith(staleWhileRevalidate(request));
});
