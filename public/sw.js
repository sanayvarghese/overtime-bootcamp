const STATIC_CACHE = "overtime26-static-v4";
const TILES_CACHE = "overtime26-tiles-v3";
const PAGES_CACHE = "overtime26-pages-v3";
const API_CACHE = "overtime26-api-v3";

const CACHE_ALLOWLIST = new Set([
  STATIC_CACHE,
  TILES_CACHE,
  PAGES_CACHE,
  API_CACHE,
]);

const PRECACHE_URLS = [
  "/offline.html",
  "/manifest.json",
  "/icons/icon-96x96.png",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/apple-touch-icon.png",
];
const MAX_TILE_ENTRIES = 250;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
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
          keys
            .filter((key) => !CACHE_ALLOWLIST.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "CLEAR_USER_CACHE") {
    event.waitUntil(
      Promise.all([
        caches.delete(PAGES_CACHE),
        caches.delete(API_CACHE),
      ]).then(() => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ ok: true });
        }
      })
    );
  }
});

function buildRscCacheRequest(url) {
  const params = new URLSearchParams(url.search);
  params.delete("_rsc");
  params.set("__sw_rsc", "1");
  return new Request(`${url.origin}${url.pathname}?${params.toString()}`, {
    method: "GET",
  });
}

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    const excess = keys.length - maxEntries;
    await Promise.all(keys.slice(0, excess).map((k) => cache.delete(k)));
  } catch {
    // Ignore cache trimming errors
  }
}

function isAuthRedirect(reqUrl, res) {
  if (!res.redirected) return false;
  try {
    const dest = new URL(res.url);
    return (
      dest.pathname === "/login" ||
      dest.pathname === "/unauthorised" ||
      dest.pathname !== reqUrl.pathname
    );
  } catch {
    return true;
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isSupabase = url.hostname.includes("supabase.co");

  // Never cache auth endpoints
  if (
    (isSameOrigin && url.pathname.startsWith("/api/auth/")) ||
    (isSupabase && url.pathname.startsWith("/auth/"))
  ) {
    return;
  }

  // 1. Cache-First for immutable Next.js static assets, images, brand assets, and fonts
  const isStaticAsset =
    (isSameOrigin &&
      (url.pathname.startsWith("/_next/static/") ||
        url.pathname.startsWith("/_next/image") ||
        url.pathname.startsWith("/assets/") ||
        url.pathname.startsWith("/brand/") ||
        url.pathname.startsWith("/fonts/") ||
        url.pathname.startsWith("/icons/") ||
        url.pathname === "/icon.svg" ||
        url.pathname === "/manifest.json" ||
        url.pathname === "/offline.html")) ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com";

  if (isStaticAsset) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res.ok) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          return Response.error();
        }
      })
    );
    return;
  }

  // 2. Stale-While-Revalidate for OpenStreetMap tiles
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    event.respondWith(
      caches.open(TILES_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res.ok) {
              cache
                .put(req, res.clone())
                .then(() => trimCache(TILES_CACHE, MAX_TILE_ENTRIES))
                .catch(() => {});
            }
            return res;
          })
          .catch(() => null);

        if (cached) return cached;
        const networkRes = await networkPromise;
        return (
          networkRes ||
          new Response("", { status: 504, statusText: "Tile offline" })
        );
      })
    );
    return;
  }

  // 3. Network-First with cache fallback for safe read-only API & Supabase GET requests
  const isReadOnlyApi =
    (isSameOrigin && url.pathname.startsWith("/api/")) ||
    (isSupabase && url.pathname.startsWith("/rest/v1/"));

  if (isReadOnlyApi) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req);
          if (res.ok) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          const cached = await cache.match(req);
          if (cached) return cached;
          return new Response(
            JSON.stringify({
              ok: false,
              offline: true,
              error: "Offline and no cached data is available.",
            }),
            {
              status: 503,
              headers: { "Content-Type": "application/json" },
            }
          );
        }
      })
    );
    return;
  }

  // 4. Network-First with cache fallback for Next.js App Router RSC payloads
  const isRscRequest =
    isSameOrigin &&
    (req.headers.get("RSC") === "1" || url.searchParams.has("_rsc"));

  if (isRscRequest) {
    const isSegmentPrefetch = req.headers.has("Next-Router-Segment-Prefetch");
    const rscCacheReq = buildRscCacheRequest(url);
    event.respondWith(
      caches.open(PAGES_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req);
          const contentType = res.headers.get("content-type") || "";
          if (
            !isSegmentPrefetch &&
            res.ok &&
            !isAuthRedirect(url, res) &&
            !contentType.includes("text/html")
          ) {
            cache.put(rscCacheReq, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          if (!isSegmentPrefetch) {
            const cached = await cache.match(rscCacheReq);
            if (cached) return cached;
          }
          return Response.error();
        }
      })
    );
    return;
  }

  // 5. Network-First with offline fallback for page navigations
  if (req.mode === "navigate" && isSameOrigin) {
    event.respondWith(
      caches.open(PAGES_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req);
          if (res.ok && !isAuthRedirect(url, res)) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          const cached =
            (await cache.match(req)) || (await cache.match(url.pathname));
          if (cached) return cached;
          const offlineFallback = await caches.match("/offline.html");
          return (
            offlineFallback ||
            new Response("Offline", {
              status: 503,
              headers: { "Content-Type": "text/plain" },
            })
          );
        }
      })
    );
  }
});
