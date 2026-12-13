const CACHE_NAME = 'cinecompass-v24';
const urlsToCache = [
    './',
    './index.html',
    './style.css?v=21',
    './app.js?v=24',
    './tmdb-client.js?v=1',
    './user-state.js?v=1',
    './appwrite-service.js?v=3',
    './recommendation-engine.js?v=21',
    './manifest.json',
    './assets/cinecompass-logo-horizontal.png',
    './assets/cinecompass-logo-icon.png',
    './assets/icons/favicon-32.png',
    './assets/icons/apple-touch-icon.png',
    './assets/icons/icon-192x192.png',
    './assets/icons/icon-512x512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(urlsToCache))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => Promise.all(
                cacheNames
                    .filter((cacheName) => cacheName !== CACHE_NAME)
                    .map((cacheName) => caches.delete(cacheName))
            ))
            .then(() => self.clients.claim())
    );
});

// Only the app shell (/ or /index.html) may be stored as ./index.html: other
// pages such as /updates/ must not replace it, or the offline home page would
// show the wrong document.
function isAppShellRequest(request) {
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return false;
    const scopePath = new URL('./', self.registration.scope).pathname;
    return url.pathname === scopePath || url.pathname === `${scopePath}index.html`;
}

function putInCache(request, response) {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.mode === 'navigate') {
        const appShell = isAppShellRequest(request);
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response.ok) putInCache(appShell ? './index.html' : request, response);
                    return response;
                })
                .catch(async () => (
                    (await caches.match(request, { ignoreSearch: appShell })) ||
                    (appShell ? caches.match('./index.html') : undefined) ||
                    Response.error()
                ))
        );
        return;
    }
    event.respondWith(
        fetch(request)
            .then((response) => {
                if (request.method === 'GET' && response.ok && request.url.startsWith(self.location.origin)) {
                    putInCache(request, response);
                }
                return response;
            })
            .catch(async () => (await caches.match(request)) || Response.error())
    );
});
