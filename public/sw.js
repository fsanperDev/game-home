/* Game Home · Service Worker (PWA).
 *
 * - Al instalarse guarda TODA la app (HTML, JS, CSS, iconos y fuentes) para que funcione sin conexión
 *   desde el primer uso, también los juegos que aún no se han abierto.
 * - La lista de ficheros y la versión las escribe la compilación (vite.config.ts) en las dos líneas de abajo.
 * - Las versiones nuevas esperan a que el usuario pulse «Actualizar» (no se recarga en mitad de una partida).
 * - Solo guarda ficheros de la propia web: nunca peticiones a otros sitios (Worker de la nube, etc.).
 */
const BUILD_ID = 'dev';
const PRECACHE_URLS = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './pwa-192x192.png', './pwa-512x512.png', './apple-touch-icon.png', './maskable-512x512.png'];

const CACHE_NAME = `game-home-${BUILD_ID}`;
const APP_SHELL = './index.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Uno a uno: si falla un fichero suelto, el resto se guarda igual.
      await Promise.all(
        PRECACHE_URLS.map((u) =>
          cache.add(new Request(u, { cache: 'reload' })).catch(() => {
            /* se intentará al usarlo */
          }),
        ),
      );
    }),
  );
  // La primera instalación se activa sola; las actualizaciones esperan a «Actualizar».
  if (!self.registration.active) self.skipWaiting();
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING' || event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'GET_VERSION') event.source?.postMessage({ type: 'VERSION', build: BUILD_ID });
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('game-home-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function putInCache(req, res) {
  if (!res || !res.ok || res.type === 'opaque') return;
  const cache = await caches.open(CACHE_NAME);
  await cache.put(req, res);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Nada de otros sitios (la nube, imágenes por enlace…): pasan directas a la red.
  if (url.origin !== self.location.origin) return;

  // Navegación: primero la red (para tener la versión publicada); sin conexión, la app guardada.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) putInCache(APP_SHELL, res.clone());
          return res;
        })
        .catch(async () => (await caches.match(APP_SHELL)) || (await caches.match('./')) || Response.error()),
    );
    return;
  }

  // Ficheros con huella en el nombre (assets/*.js, *.css…): no cambian nunca → primero la caché.
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            putInCache(req, res.clone());
            return res;
          }),
      ),
    );
    return;
  }

  // Resto (iconos, manifiesto…): la caché al momento y se refresca por detrás.
  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          putInCache(req, res.clone());
          return res;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});
