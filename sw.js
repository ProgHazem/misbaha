// Bump VERSION whenever any file changes so installed apps pick up the update.
const VERSION = "misbaha-v20";
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "vendor/adhan.min.js",
  "vendor/capacitor.js",
  "quran/quran.json",
  "quran/player.js",
  "quran/timings-badr.json",
  "fonts/amiri-quran-arabic.woff2",
  "audio/azan-egypt.mp3",
  "audio/azan-makkah.mp3",
  "audio/azan-basit.mp3",
  "audio/azan-minshawi.mp3",
  "audio/azan-aaqib.mp3",
  "fonts/amiri-normal-arabic.woff2",
  "fonts/amiri-normal-latin.woff2",
  "fonts/jost-normal-latin.woff2",
  "fonts/jost-italic-latin.woff2",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-192.png",
  "icons/maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache first, fall back to network; navigations fall back to the cached app shell when offline.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => (req.mode === "navigate" ? caches.match("index.html") : Response.error()));
    })
  );
});

// An azkar reminder was tapped: bring Misbaha forward on that set, or open it.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const open = (event.notification.data && event.notification.data.open) || "";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const win = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (win) {
        win.postMessage({ open });
        return win.focus();
      }
      return self.clients.openWindow(open ? `./#${open}` : "./");
    })
  );
});
