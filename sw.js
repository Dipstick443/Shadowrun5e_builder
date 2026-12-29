/* Shadowrun 5E Offline Sheet — Smart Network-First Service Worker
 * - Good signal: loads latest index.html on refresh (within 2s) and updates cache.
 * - Truly offline: fails fast (~ms) and serves cached sheet immediately.
 * - Patchy signal: serves cached sheet after 2s, keeps fetching in background (up to 25s),
 *   and notifies the page ONLY if a newer version actually downloaded.
 */

const CACHE_NAME = 'sr5-sheet-offline-v1';
const FAST_TIMEOUT_MS = 2000;
const BG_TIMEOUT_MS = 25000;
const PRECACHE_ASSETS = ['./index.html', './manifest.json', './icon-192.png'];

function getDocUrl() {
  return new URL('./index.html', self.location.href).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        PRECACHE_ASSETS.map((asset) =>
          fetch(new Request(asset, { cache: 'no-store' }))
            .then((resp) => (resp && resp.ok ? cache.put(new URL(asset, self.location.href).href, resp) : null))
            .catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

async function notifyClientsUpdateReady() {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  clients.forEach((client) => {
    client.postMessage({ type: 'SR5_UPDATE_READY' });
  });
}

async function handleDocumentRequest(event) {
  const docUrl = getDocUrl();
  const cache = await caches.open(CACHE_NAME);
  const cachedResp = (await cache.match(docUrl)) || (await cache.match('./')) || (await cache.match(event.request));
  const cachedForCompare = cachedResp ? cachedResp.clone() : null;

  let respondedFromCache = false;
  const controller = new AbortController();
  const bgTimer = setTimeout(() => controller.abort(), BG_TIMEOUT_MS);

  const networkPromise = fetch(new Request(docUrl, { cache: 'no-store' }), { signal: controller.signal })
    .then(async (resp) => {
      clearTimeout(bgTimer);
      if (!resp || !resp.ok) throw new Error('Network response not ok');
      const forCache = resp.clone();
      const forCompare = respondedFromCache ? resp.clone() : null;

      await cache.put(docUrl, forCache);

      if (respondedFromCache && forCompare) {
        try {
          const freshText = await forCompare.text();
          const oldText = cachedForCompare ? await cachedForCompare.text() : '';
          if (freshText && freshText !== oldText) {
            await notifyClientsUpdateReady();
          }
        } catch (e) {}
      }
      return resp;
    })
    .catch((err) => {
      clearTimeout(bgTimer);
      throw err;
    });

  if (!cachedResp) {
    return networkPromise;
  }

  let fastTimer;
  const timeoutPromise = new Promise((resolve) => {
    fastTimer = setTimeout(() => resolve(null), FAST_TIMEOUT_MS);
  });

  const winner = await Promise.race([
    networkPromise.catch(() => null),
    timeoutPromise
  ]);
  clearTimeout(fastTimer);

  if (winner) {
    return winner;
  }

  respondedFromCache = true;
  event.waitUntil(networkPromise.catch(() => {}));
  return cachedResp;
}

async function handleAssetRequest(event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(event.request);
  const netPromise = fetch(event.request)
    .then((resp) => {
      if (resp && resp.ok) cache.put(event.request, resp.clone());
      return resp;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(netPromise);
    return cached;
  }
  return (await netPromise) || Response.error();
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isDoc = event.request.mode === 'navigate'
    || url.pathname.endsWith('/')
    || url.pathname.endsWith('/index.html');

  if (isDoc) {
    event.respondWith(handleDocumentRequest(event));
  } else {
    event.respondWith(handleAssetRequest(event));
  }
});
