const CACHE_NAME = "billkhana-pos-v9";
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

async function cleanCachedResponse(res) {
  if (!res) return null;
  if (!res.redirected) return res;
  const headers = new Headers(res.headers);
  return new Response(res.body, {
    status: res.status || 200,
    statusText: res.statusText || "OK",
    headers,
  });
}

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

  // Cache-first for immutable hashed Next.js assets, static icons & uploaded images
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/api/images/") ||
    url.pathname.startsWith("/api/r2/") ||
    url.pathname.startsWith("/api/placeholder")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((res) => {
            if (res.ok && !res.redirected) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(request, clone));
            }
            return res;
          })
          .catch(() => new Response("", { status: 504 }));
      })
    );
    return;
  }

  const isRsc =
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");

  // Network-first for RSC flight payloads (exact match only; never serve HTML or redirects for RSC)
  if (isRsc) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, clone));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached && !cached.redirected) return cached;
          return new Response("", { status: 503 });
        })
    );
    return;
  }

  // Network-first with cache fallback for pages, manifests, and tenant GET APIs
  if (
    request.mode === "navigate" ||
    url.pathname.endsWith("/pos") ||
    url.pathname.endsWith("/login") ||
    url.pathname.startsWith("/api/t/")
  ) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => {
              c.put(request, clone.clone());
              if (request.mode === "navigate" && url.search) {
                c.put(url.pathname, clone);
              }
            });
          }
          return res;
        })
        .catch(async () => {
          const cached =
            (await caches.match(request)) ||
            (request.mode === "navigate"
              ? await caches.match(url.pathname)
              : null);
          if (cached) return cleanCachedResponse(cached);

          if (request.mode === "navigate") {
            const parts = url.pathname.split("/").filter(Boolean);
            if (parts.length >= 1) {
              const order = url.pathname.endsWith("/login")
                ? [`/${parts[0]}/login`, `/${parts[0]}/pos`]
                : [`/${parts[0]}/pos`, `/${parts[0]}/login`];
              for (const candidate of order) {
                const shell = await caches.match(candidate);
                if (shell) return cleanCachedResponse(shell);
              }
            }
            const rootShell = await caches.match("/");
            if (rootShell) return cleanCachedResponse(rootShell);
            return new Response("Offline", {
              status: 503,
              headers: { "Content-Type": "text/plain" },
            });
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
