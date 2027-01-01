// Bible Explorers service worker: cache the app shell so it installs
// and opens offline. Bump CACHE when you deploy new material in data.js.
const CACHE = "bible-explorers-v45";
const SHELL = [
  "./", "./index.html", "./styles.css?v=45", "./config.js?v=45", "./data.js?v=45",
  "./store.js?v=45", "./assets.js?v=45", "./assets-creation.js?v=45", "./app.js?v=45", "./manifest.webmanifest?v=45", "./icons/icon.svg?v=45"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Never cache Supabase API/Realtime or auth traffic.
  if (url.hostname.endsWith("supabase.co")) return;
  if (url.hostname === "bible-api.com") return; // Bible text: live, cached in localStorage by app
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request, url.origin === self.location.origin ? { cache: "no-cache" } : undefined)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match("./index.html")))
  );
});

// Web Push (true background push when the app is closed) needs a VAPID
// key pair + a sender (e.g. a Supabase Edge Function). This handler is
// ready for that; see README "Notifications" — it is not faked on.
self.addEventListener("push", (event) => {
  let data = { title: "Bible Explorers", body: "New material is ready!" };
  try { if (event.data) data = Object.assign(data, event.data.json()); } catch (e) {}
  event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: "icons/icon-192.png" }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow("./index.html#/topics"));
});
