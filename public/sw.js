const CACHE_NAME = "billkhana-pos-v5";
const STATIC_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache super-admin, auth, or mutation APIs
  if (
    url.pathname.startsWith("/api/super-admin") ||
    url.pathname.includes("/auth/")
  ) {
    return;
  }

  // Cache-first for immutable static icons and uploaded R2/DB images
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/api/images/") ||
    url.pathname.startsWith("/api/r2/") ||
    url.pathname.startsWith("/api/placeholder")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with cache fallback for Next.js static chunks, pages, receipts, manifests & init APIs
  // (Ensures dev/new deploys never serve stale JS chunks while still working 100% offline)
  if (
    url.pathname.startsWith("/_next/static/") ||
    request.mode === "navigate" ||
    url.pathname.endsWith("/pos/init") ||
    url.pathname.endsWith("/public") ||
    url.pathname.endsWith("/manifest") ||
    url.pathname.endsWith("/icon")
  ) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, clone));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;

          if (request.mode === "navigate") {
            const parts = url.pathname.split("/").filter(Boolean);
            if (parts.length >= 2) {
              const posShell = await caches.match(`/${parts[0]}/pos`);
              if (posShell) return posShell;
            }
          }
          return Response.error();
        })
    );
  }
});
