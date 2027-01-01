// Bible Explorers service worker: cache the app shell so it installs
// and opens offline. Bump CACHE when you deploy new material in data.js.
const CACHE = "bible-explorers-v51";
const SHELL = [
  "./", "./index.html", "./styles.css?v=51", "./config.js?v=51", "./data.js?v=51",
  "./store.js?v=51", "./assets.js?v=51", "./assets-creation.js?v=51", "./app.js?v=51", "./manifest.webmanifest?v=51", "./icons/icon.svg?v=51"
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

// Web Push: real closed-app alerts. Sender = Supabase Edge Function
// supabase/functions/send-push (VAPID private key in Supabase secrets).
self.addEventListener("push", (event) => {
  let data = { title: "Bible Explorers", body: "New material is ready!", url: "./index.html#/topics" };
  try { if (event.data) data = Object.assign(data, event.data.json()); } catch (e) {
    try { if (event.data) data.body = event.data.text(); } catch (e2) {}
  }
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body, icon: "icons/icon-192.png", badge: "icons/icon-192.png",
    tag: data.tag || "bible-explorers", renotify: true, data: { url: data.url || "./index.html#/topics" }
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "./index.html#/topics";
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ("focus" in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return clients.openWindow(url);
  }));
});
