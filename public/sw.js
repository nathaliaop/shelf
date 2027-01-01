// Keeps the app opening without a connection. The diary itself lives in the page's own storage.
const CACHE = "shelf-v3";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add("/")));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const keep = async (request, response) => {
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
  return response;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    // Newest page first, the saved one when offline.
    event.respondWith(fetch(request).then((r) => keep("/", r)).catch(async () => (await caches.match("/")) ?? Response.error()));
  } else if (url.pathname.startsWith("/_next/static/") || /\.woff2?$/.test(url.pathname)) {
    // Built files have their hash in the name, so a saved copy is always right.
    event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then((r) => keep(request, r))));
  } else if (/\.(png|svg|json)$/.test(url.pathname)) {
    // Icons and the manifest change without a new name, so check the network first.
    event.respondWith(fetch(request).then((r) => keep(request, r)).catch(async () => (await caches.match(request)) ?? Response.error()));
  }
});
