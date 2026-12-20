const CACHE_NAME = "billkhana-pos-v7";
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

  // Never cache super-admin or auth/mutation endpoints
  if (
    url.pathname.startsWith("/api/super-admin") ||
    url.pathname.includes("/auth/")
  ) {
    return;
  }

  // Cache-first for immutable static icons & uploaded R2/DB images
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

  const isRsc =
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");

  // Network-first with cache fallback for JS/CSS chunks, pages, RSC, manifests, icons, and tenant GET APIs
  if (
    url.pathname.startsWith("/_next/static/") ||
    request.mode === "navigate" ||
    isRsc ||
    url.pathname.endsWith("/pos") ||
    url.pathname.endsWith("/login") ||
    url.pathname.startsWith("/api/t/")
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
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached) return cached;

          if (request.mode === "navigate") {
            const parts = url.pathname.split("/").filter(Boolean);
            if (parts.length >= 1) {
              const posShell = await caches.match(`/${parts[0]}/pos`, {
                ignoreSearch: true,
              });
              if (posShell) return posShell;
              const loginShell = await caches.match(`/${parts[0]}/login`, {
                ignoreSearch: true,
              });
              if (loginShell) return loginShell;
            }
          }
          return new Response(
            JSON.stringify({ offline: true, error: "Offline" }),
            {
              status: 503,
              headers: { "Content-Type": "application/json" },
            }
          );
        })
    );
  }
});
