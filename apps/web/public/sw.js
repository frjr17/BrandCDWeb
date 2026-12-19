// Minimal service worker (D23): precaches nothing, caches GET navigations and static assets after first use,
// and falls back to the cached shell when offline. Approval (/a/) and record (/r/) pages are cached the same way.
const CACHE = "bcd-v1";
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok && (req.mode === "navigate" || /\.(js|css|woff2?|svg|png|json|webmanifest)$/.test(new URL(req.url).pathname) || new URL(req.url).pathname.startsWith("/_next/"))) {
        const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match("/es")))
  );
});
