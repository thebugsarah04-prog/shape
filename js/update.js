/* ==========================================================================
   update.js  -  the "Check for updates" button.
   Asks the website which version is newest, downloads it, restarts the app, then confirms.
   IMPORTANT when you change the app: raise APP_VERSION in js/api.js, or nothing is detected.
   ========================================================================== */
"use strict";

const Update = { busy: false };

/* the version that is on the website right now (never from the saved offline copy) */
async function newestVersion() {
  const r = await fetch("js/api.js?fresh=" + Date.now(), { cache: "no-store" });
  if (!r.ok) throw new Error("website answered " + r.status);
  return (await r.text()).match(/APP_VERSION = "([^"]+)"/)[1];
}
/* ask sw.js to download every app file again */
function downloadAll(worker) {
  return new Promise((ok, fail) => {
    const ch = new MessageChannel(), timer = setTimeout(() => fail(new Error("too slow")), 90000);
    ch.port1.onmessage = e => { clearTimeout(timer); e.data ? ok() : fail(new Error("download failed")); };
    worker.postMessage("refresh", [ch.port2]);
  });
}
async function checkForUpdate() {
  if (Update.busy) return;
  Update.busy = true;
  try {
    toast("Checking for updates...");
    let latest;
    try { latest = await newestVersion(); }
    catch (e) { return alert("Could not check. Make sure you have internet, then try again."); }
    if (latest === APP_VERSION) return alert("No updates available. You have the newest version (" + APP_VERSION + ").");
    alert("Update available: " + latest + ". Press OK to install it now.");
    toast("Installing " + latest + "... keep the app open.");
    Update.installing = true;                              /* stops app.js reloading half way */
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.update();
      const coming = reg.installing || reg.waiting;
      if (coming) await new Promise(done => { const look = () => ["activated", "redundant"].includes(coming.state) && done(); coming.addEventListener("statechange", look); look(); });
      await downloadAll((await navigator.serviceWorker.ready).active);
    }
    G.set("updatingTo", latest);
    location.reload();
  } catch (e) {
    Update.installing = false;
    alert("The update did not finish. Your old version still works. Check your internet and try again.");
  } finally { Update.busy = false; }
}
/* after the restart: say whether it really worked */
(function () {
  const to = G.get("updatingTo", "");
  if (!to) return;
  G.set("updatingTo", "");
  setTimeout(() => alert(to === APP_VERSION ? "Installed ✓ You are now on version " + to + "." : "The update to " + to + " is not complete yet. Wait a few minutes and check again."), 300);
})();
$("#updbtn").onclick = checkForUpdate;