/* Letterloom service worker — GPL-3.0-or-later
   Cache the app shell so the workshop keeps working offline. */
const VERSION = "letterloom-v1.0.1";
const CORE = [
  "./",
  "index.html",
  "pad.html",
  "css/style.css",
  "css/pad.css",
  "js/config.js",
  "js/i18n.js",
  "js/demo-glyphs.js",
  "js/fontbuild.js",
  "js/pair.js",
  "js/app.js",
  "js/pad.js",
  "js/vendor/peerjs.min.js",
  "js/vendor/qrcode.js",
  "assets/favicon.svg",
  "favicon.ico",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon-maskable-512.png",
  "assets/fonts/fraunces-latin.woff2",
  "assets/fonts/dm-sans-latin.woff2",
  "assets/fonts/fraunces-latin-ext.woff2",
  "assets/fonts/dm-sans-latin-ext.woff2",
  "manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match("index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
    })
  );
});
