/**
 * Service Worker — solarscan-mx (Sprint C-PWA, v2 2026-05-17).
 *
 * Estrategia:
 *   - Static assets (CSS/JS/fonts/images/icon): cache-first con fallback a network.
 *   - /api/*: NUNCA cacheado (estimaciones cambian con weather data, leads son LFPDPPP).
 *   - Navegación (HTML): **NUNCA cacheado** — el HTML es dinámico con cookie locale
 *     (es/en) + metadata SSR streamed. Cachearlo provocaba React #418 hydration
 *     mismatch porque el cliente recibía HTML con locale anterior mientras
 *     los chunks JS eran del build actual. Diagnosis: Gemini cross-audit 2026-05-17.
 *
 * Sin Workbox para mantener bundle pequeño y dependencias mínimas.
 * El SW se registra desde ServiceWorkerRegister.tsx solo en producción.
 */

// v2: invalida cache de navegación previa (era v1).
const VERSION = "solarscan-mx-v2";
const STATIC_CACHE = `${VERSION}-static`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const OFFLINE_URL = "/";

// v2: removemos "/" del precache — el HTML es dinámico con cookie locale.
const STATIC_PRECACHE = [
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

  // Navegación: SOLO network. NO cacheamos el HTML porque depende de la
  // cookie locale + metadata streamed por SSR. Cachearlo dispara React #418
  // hydration mismatch entre HTML viejo y chunks JS frescos (v2 fix).
  if (request.mode === "navigate") {
    event.respondWith(fetch(request));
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
