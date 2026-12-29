/* ==========================================================================
   notify.js  -  notifications.
   1. notify(): a message while the app is open.
   2. Phone alerts when the app is closed: this makes a key, subscribes this phone, and gives
      you ONE secret to paste into GitHub. GitHub then sends the reminders (see push/send.mjs).
   3. saveState(): a small copy of your streak that sw.js can read while the app is closed.
   ========================================================================== */
"use strict";

async function notify(title, body) {
  toast(title + " " + body);
  try {
    if (Notification.permission !== "granted") return;
    const r = await navigator.serviceWorker.getRegistration();
    if (r) r.showNotification(title, { body, icon: "icons/icon-192.png", badge: "icons/icon-192.png" });
  } catch (e) {}
}

function saveState() {
  try {
    const q = indexedDB.open("shape-state", 1);
    q.onupgradeneeded = () => q.result.createObjectStore("kv");
    q.onsuccess = () => { const db = q.result, t = db.transaction("kv", "readwrite"); t.objectStore("kv").put({ start: startDate(), done: S.get("done", []) }, "state"); t.oncomplete = () => db.close(); };
  } catch (e) {}
}

/* Hand your streak to the Android widget app. Android only allows this straight after a tap. */
function syncWidget() {
  if (!G.get("widget", false) || !/Android/i.test(navigator.userAgent)) return;
  const q = new URLSearchParams({ start: sundayOf(startDate()), done: S.get("done", []).join(","), url: location.href.split("?")[0] });
  location.href = "shapewidget://sync?" + q;
}

const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/* Returns the secret text for GitHub, or throws with a message you can read. */
async function setupPhoneAlerts() {
  if (!("serviceWorker" in navigator) || !window.PushManager) throw new Error("Open the app from its https web link in Chrome first.");
  if (await Notification.requestPermission() !== "granted") throw new Error("Notifications are blocked. Allow them in Chrome's site settings.");
  const reg = await navigator.serviceWorker.ready;
  let keys = G.get("push", null);
  if (!keys) {
    const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
    keys = { publicKey: b64url(await crypto.subtle.exportKey("raw", k.publicKey)), jwk: await crypto.subtle.exportKey("jwk", k.privateKey) };
    const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe();
    G.set("push", keys);
  }
  const raw = Uint8Array.from(atob(keys.publicKey.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  return JSON.stringify({ sub: sub.toJSON(), publicKey: keys.publicKey, jwk: keys.jwk });
}

/* Once, when the app opens: tell her how the last finished week went. */
function reviewLastWeek() {
  const i = info(), last = i.week - 1;
  if (last < 0 || S.get("reviewed", -1) >= last) return;
  S.set("reviewed", last);
  const n = i.counts[last] || 0;
  if (n >= TARGET) notify("🏆 Week " + (last + 1) + " won", `${n} workouts. Your streak is safe.`);
  else notify("😞 Week " + (last + 1) + " not finished", `${n} of ${TARGET} workouts, so the streak restarted. New week, start today.`);
}