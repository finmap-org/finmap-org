const STATIC_CACHE = 'finmap-static-v2.5.2';
const DATA_CACHE = 'finmap-data-v2.5.0';
const APP_CACHE_PREFIX = 'finmap-';
const CURRENT_CACHES = new Set([STATIC_CACHE, DATA_CACHE]);

const STATIC_FILES = [
  '/',
  '/index.html',
  '/js/main.js',
  '/js/types.js',
  '/js/config.js',
  '/js/ui.js',
  '/js/utils.js',
  '/manifest.json',
  '/images/icons/favicon.png',
  '/images/icons/ios/180.png',
  '/js/d3.v7.min.js',
  '/js/plotly-4.3.1.min.js',
];

const MARKET_DATA_URLS = [
  'https://raw.githubusercontent.com/finmap-org/',
  'https://data.finmap.org/',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then(cache => cache.addAll(STATIC_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(cacheNames =>
        Promise.all(
          cacheNames
            .filter(
              cacheName =>
                cacheName.startsWith(APP_CACHE_PREFIX) &&
                !CURRENT_CACHES.has(cacheName),
            )
            .map(cacheName => caches.delete(cacheName)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  if (isMarketDataRequest(request.url)) {
    event.respondWith(staleWhileRevalidate(request, DATA_CACHE, event));
  } else if (isDynamicDataRequest(request.url)) {
    event.respondWith(networkFirst(request, DATA_CACHE));
  } else if (isStaticAsset(request.url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
  }
});

function isStaticAsset(url) {
  const resourceUrl = new URL(url);
  const { hostname, pathname, origin } = resourceUrl;

  return (
    (origin === self.location.origin && STATIC_FILES.includes(pathname)) ||
    hostname === 'd3js.org' ||
    hostname.endsWith('.d3js.org') ||
    pathname.endsWith('.js') ||
    pathname.endsWith('.ts') ||
    pathname.endsWith('.css') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.svg')
  );
}

function isMarketDataRequest(url) {
  const { hostname, pathname } = new URL(url);

  return (
    MARKET_DATA_URLS.some(dataUrl => url.startsWith(dataUrl)) ||
    (hostname === 'raw.githubusercontent.com' && pathname.endsWith('.json'))
  );
}

function isDynamicDataRequest(url) {
  const { hostname } = new URL(url);

  return (
    hostname === 'news.finmap.org' ||
    hostname === 'wikipedia.org' ||
    hostname.endsWith('.wikipedia.org')
  );
}

function isCacheableResponse(response) {
  return response.status === 200 || response.type === 'opaque';
}

async function openCache(cacheName) {
  try {
    return await caches.open(cacheName);
  } catch {
    return null;
  }
}

async function matchCachedResponse(cache, request) {
  try {
    return await cache.match(request);
  } catch {
    return undefined;
  }
}

async function cacheResponse(cache, request, response) {
  if (!isCacheableResponse(response)) {
    return;
  }

  try {
    await cache.put(request, response.clone());
  } catch {
    // Cache write failures must not hide a successful network response.
  }
}

function offlineResponse() {
  return new Response('Offline and no cached response is available.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}

async function cacheFirst(request, cacheName) {
  const cache = await openCache(cacheName);
  const cachedResponse = cache ? await matchCachedResponse(cache, request) : undefined;

  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const response = await fetch(request);

    if (cache) {
      await cacheResponse(cache, request, response);
    }

    return response;
  } catch {
    return offlineResponse();
  }
}

function staleWhileRevalidate(request, cacheName, event) {
  const updatePromise = fetch(request).then(async response => {
    const cache = await openCache(cacheName);

    if (cache) {
      await cacheResponse(cache, request, response);
    }

    return response;
  });

  event.waitUntil(updatePromise.then(() => undefined, () => undefined));

  return openCache(cacheName)
    .then(async cache => {
      const cachedResponse = cache ? await matchCachedResponse(cache, request) : undefined;
      return cachedResponse ?? updatePromise;
    })
    .catch(async () => {
      try {
        return await updatePromise;
      } catch {
        return offlineResponse();
      }
    });
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    const cache = await openCache(cacheName);

    if (cache) {
      await cacheResponse(cache, request, response);
    }

    return response;
  } catch {
    const cache = await openCache(cacheName);
    const cachedResponse = cache ? await matchCachedResponse(cache, request) : undefined;

    return cachedResponse ?? offlineResponse();
  }
}
