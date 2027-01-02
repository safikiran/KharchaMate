const CACHE = "kharchamate-v4";
const CORE_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./items-db.json",
  "./icon-192.png",
  "./icon-512.png"
];
const CDN_FILES = [
  "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"
];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.addAll(CORE_FILES);
      await Promise.allSettled(
        CDN_FILES.map((url) =>
          cache.add(new Request(url, { mode: "cors" })).catch(() => {})
        )
      );
    })
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;

  const url = new URL(e.request.url);
  const isHtml = e.request.mode === "navigate" || url.pathname.endsWith(".html");

  if (isHtml) {
    // Network-first for HTML so GitHub Pages updates arrive, falling back to cache offline
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(e.request).then((r) => r || caches.match("./index.html")))
    );
    return;
  }

  // Cache-first for static assets, items-db.json & QR library
  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((res) => {
        if (res && (res.status === 200 || res.type === "opaque")) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
