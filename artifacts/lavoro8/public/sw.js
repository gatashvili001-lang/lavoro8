// Safe Production Service Worker for lavoro8.com
// Caches ONLY versioned static shell assets (/assets/*, fonts, icons).
// NEVER caches /api/*, private dashboards, auth requests, or signed CV URLs.

const CACHE_NAME = "lavoro8-static-v1";
const NEVER_CACHE_PREFIXES = [
  "/api/",
  "/admin",
  "/employer",
  "/profilo",
  "/profile",
  "/my-applications",
  "/crea-cv",
  "/cv-builder",
  "/sign-in",
  "/sign-up",
];

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // NetworkOnly for all API, private, auth, and CV routes
  if (NEVER_CACHE_PREFIXES.some((p) => url.pathname.startsWith(p))) {
    return;
  }

  // CacheFirst only for hashed static bundle assets
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        });
      }),
    );
  }
});
