// @ts-nocheck  (archivo del service worker: usa funciones propias del navegador)
const CACHE_NAME = 'lacteos-shell-v31';
const CDN_CACHE = 'lacteos-cdn-v1';
const SHELL_ASSETS = [
    './',
    './index.html',
    './app.js?v=31',
    './novedades.js?v=31',
    './config.js?v=31',
    './login-fx.js?v=31',
    './merge.js?v=31',
    './reporte.js?v=31',
    './cierre.js?v=31',
    './app-fx.js?v=31',
    './ui-fx.js?v=31',
    './styles.css?v=31',
    './motion.css?v=31',
    './motion-fx.js?v=31',
    './manifest.json',
    './icon.svg',
    './auth.js?v=31',
    './visual-fx.js?v=31',
    './icon-180.png',
    './icon-192.png',
    './icon-512.png'
];
// Librerías externas que se guardan la primera vez para que la app abra sin internet
const CDN_HOSTS = [
    'cdn.tailwindcss.com',
    'unpkg.com',
    'www.gstatic.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(SHELL_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key !== CACHE_NAME && key !== CDN_CACHE).map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    // Librerías externas: usar la copia guardada y actualizarla en segundo plano
    if (url.origin !== self.location.origin) {
        if (!CDN_HOSTS.includes(url.hostname)) return;
        event.respondWith(
            caches.open(CDN_CACHE).then((cache) =>
                cache.match(req).then((cached) => {
                    const network = fetch(req).then((res) => {
                        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
                        return res;
                    }).catch(() => cached);
                    return cached || network;
                })
            )
        );
        return;
    }

    // Archivos propios: primero internet (para recibir mejoras), si no hay señal usa la copia
    event.respondWith(
        fetch(req)
            .then((networkRes) => {
                if (networkRes && networkRes.status === 200) {
                    const copy = networkRes.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
                }
                return networkRes;
            })
            .catch(() => caches.match(req).then((hit) => hit || caches.match(req, { ignoreSearch: true })))
    );
});