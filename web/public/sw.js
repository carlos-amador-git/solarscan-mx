/**
 * Service Worker — solarscan-mx (Sprint C-PWA).
 *
 * Estrategia:
 *   - Static assets (CSS/JS/fonts/images/icon): cache-first con fallback a network.
 *   - /api/*: NUNCA cacheado (estimaciones cambian con weather data, leads son LFPDPPP).
 *   - Navegación (HTML): network-first con fallback a la última home cacheada offline.
 *
 * Sin Workbox para mantener bundle pequeño y dependencias mínimas.
 * El SW se registra desde ServiceWorkerRegister.tsx solo en producción.
 */

const VERSION = "solarscan-mx-v1";
const STATIC_CACHE = `${VERSION}-static`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const OFFLINE_URL = "/";

const STATIC_PRECACHE = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-maskable.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_PRECACHE)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => !k.startsWith(VERSION))
          .map((k) => caches.delete(k)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // NUNCA cachear /api/* — datos frescos o LFPDPPP-sensitive
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/data/")) {
    return;
  }

  // Otros orígenes (tiles OSM, fonts CDN): dejar pasar sin tocar
  if (url.origin !== self.location.origin) return;

  // Navegación: network-first
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((resp) => {
          const copy = resp.clone();
          caches.open(RUNTIME_CACHE).then((c) => c.put(request, copy));
          return resp;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match(OFFLINE_URL)),
        ),
    );
    return;
  }

  // Static assets: cache-first
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((resp) => {
        if (!resp || resp.status !== 200 || resp.type === "opaque") return resp;
        const copy = resp.clone();
        caches.open(RUNTIME_CACHE).then((c) => c.put(request, copy));
        return resp;
      });
    }),
  );
});
