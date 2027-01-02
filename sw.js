/* Offline copy, automatic updates, and phone notifications.
   Our own files: network first (so updates arrive on the next open), cache as the offline fallback.
   Camera model and fonts: cache first (big files, downloaded once).
   TO FORCE A FULL REFRESH after an upgrade, change the number in CACHE. */
importScripts("js/streak.js");
const CACHE = "shape-v15";
const FILES = ["./", "index.html", "css/styles.css", "js/exercises.js", "js/plan.js", "js/streak.js", "js/store.js", "js/notify.js", "js/workout.js", "js/camera.js", "js/form.js", "js/guard.js", "js/proof.js", "js/demo.js", "js/history.js", "js/video.js", "js/runner.js", "js/pass.js", "js/coach.js", "js/habits.js", "js/progress.js", "js/api.js", "js/app.js", "js/update.js", "manifest.json", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"];
const BIG = ["cdn.jsdelivr.net", "storage.googleapis.com", "fonts.googleapis.com", "fonts.gstatic.com"];
/* "reload" = straight from the website, never an old saved copy. All files or none. */
const download = c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })));
self.addEventListener("message", e => {
  if (e.data !== "refresh") return;
  e.waitUntil(caches.open(CACHE).then(download).then(() => e.ports[0].postMessage(true), () => e.ports[0].postMessage(false)));
});
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => download(c)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("shape-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.searchParams.has("fresh")) return;                         /* the update check always goes to the website */
  const keep = res => { if (res.ok || res.type === "opaque") { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; };
  if (BIG.includes(u.hostname)) e.respondWith(caches.match(r).then(m => m || fetch(r).then(keep)));
  else if (u.origin === location.origin) e.respondWith(fetch(r, { cache: "no-cache" }).then(keep).catch(() => caches.match(r, { ignoreSearch: true })));   /* shortcuts (?go=main) work offline too */
});

/* ---- notifications sent by GitHub: the words are chosen here, from your own streak ---- */
const readState = () => new Promise(res => {
  const q = indexedDB.open("shape-state", 1);
  q.onupgradeneeded = () => q.result.createObjectStore("kv");
  q.onsuccess = () => { const g = q.result.transaction("kv").objectStore("kv").get("state"); g.onsuccess = () => { res(g.result); q.result.close(); }; g.onerror = () => res(null); };
  q.onerror = () => res(null);
});
async function message() {
  const s = await readState(), d = new Date(), h = d.getHours(), pad = n => String(n).padStart(2, "0");
  const today = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  if (h >= 19) return ["🌙 Bedtime wind-down", "7 calm minutes before sleep."];
  if (!s) return ["💪 Time to move", "Open Shape."];
  const i = streakInfo(s.start, s.done, today), [face, text] = mood(i);
  if (h < 12) return ["🌤️ Good morning, Sarah", "A short warm-up to wake your body. 🔥 " + i.streak];
  return [face + (i.doneToday ? " Nice work" : " Workout time") + " · 🔥 " + i.streak, text];
}
self.addEventListener("push", e => e.waitUntil(message().then(([title, body]) => self.registration.showNotification(title, { body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "shape-reminder", renotify: true }))));
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(w => w.length ? w[0].focus() : self.clients.openWindow("./index.html")));
});