/* ==========================================================================
   pass.js  -  the "workout pass". A finished workout gives a QR code and a serial number.
   Screenshot it and add it on your other device: that day then counts there too.
   Both devices use the same built-in key below, so there is nothing to set up. The signature
   catches typing mistakes and edited numbers. (The key is in public code, so it is not a secret.)
   ========================================================================== */
"use strict";

const QR_MAKE = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
const QR_READ = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
const loadScript = src => new Promise((ok, fail) => {
  if ($(`script[src="${src}"]`)) return ok();
  const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); fail(new Error("no internet")); };
  document.head.appendChild(s);
});

const PASS_KEY = "shape-sarah-link-2026";       /* the same on every device. Do not change it */
async function sign(text) {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey("raw", enc.encode(PASS_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text)))).slice(0, 5).map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}
const short = d => d.replace(/-/g, ""), long = d => d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6);
/* SHAPE-day-sets-planned-minutes-programmeStart-signature */
async function makePass(log) {
  const body = ["SHAPE", short(log.d), log.sets, log.planned, log.min, short(startDate())].join("-");
  return body + "-" + await sign(body);
}
/* the newest finished workout from the last 31 days that has real sets */
const lastLog = () => S.get("logs", []).filter(l => l.sets > 0 && dayDiff(l.d, tdy()) < 31).sort((a, b) => a.d < b.d ? 1 : -1)[0];

/* check a pass and count it. Returns the message to show. */
async function usePass(text) {
  /* forgive what phones do when you type: spaces, long dashes, the letter O for zero */
  const typed = String(text).toUpperCase().replace(/\s+/g, "").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/SHAPE-.*/, x => "SHAPE-" + x.slice(6).replace(/O/g, "0"));
  const m = typed.match(/SHAPE-(\d{8})-(\d+)-(\d+)-(\d+)-(\d{8})-([0-9A-F]{10})/);
  if (!m) return "That is not a workout pass.";
  const [all, day, sets, planned, min, start, sig] = m;
  if (await sign(all.slice(0, -11)) !== sig) return "That number does not match. Check it against the other screen. If it was made before today's update, press Show my pass there again.";
  const d = long(day), age = dayDiff(d, tdy());
  if (age < 0 || age > 30) return "Rejected. That pass is from " + d + ". Passes work for 31 days.";
  if (isDone(d)) return "Already counted: " + d + " is done on this device.";
  if (long(start) < startDate()) S.set("sd", long(start));            /* so both devices count the same weeks */
  S.set("done", S.get("done", []).concat(d));
  S.set("logs", S.get("logs", []).filter(l => l.d !== d).concat({ d, min: +min, sets: +sets, planned: +planned, stage: stageNo(), adj: "n" }));
  dropRun("main"); dropRun("rescue");
  checkBadges(true); renderAll();
  return "Accepted ✓ Your workout of " + d + " now counts here (" + sets + " of " + planned + " sets).";
}

/* read the QR code out of a screenshot */
async function readShot(file) {
  await loadScript(QR_READ);
  const img = await createImageBitmap(file);
  for (const size of [1600, 1000, 2400]) {                            /* big screenshots read better at some sizes */
    const k = Math.min(1, size / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = img.width * k; c.height = img.height * k;
    const x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height);
    const found = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (found) return found.data;
  }
  return "";
}

/* live scanner: point this device's camera at the QR code on the other screen */
async function scanPass() {
  passWindow(`<h3>Scan a pass</h3><video class="scan" playsinline muted></video><p class="mut scanmsg">Starting the camera…</p>`);
  const video = $("#pass video"), note = $("#pass .scanmsg"), canvas = document.createElement("canvas");
  const open = () => video.isConnected && !$("#pass").hidden;          /* false once Done is pressed */
  let stream;
  try {
    await loadScript(QR_READ);
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } } });
    video.srcObject = stream; await video.play();
    note.textContent = "Hold the QR code on your other screen in front of this camera.";
    while (open()) {
      if (video.videoWidth) {
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        const x = canvas.getContext("2d", { willReadFrequently: true }); x.drawImage(video, 0, 0);
        const found = jsQR(x.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        if (found && /SHAPE-/i.test(found.data)) {
          const msg = await usePass(found.data);
          if (open()) passWindow("<p>" + esc(msg) + "</p>");
          break;
        }
      }
      await new Promise(r => setTimeout(r, 200));
    }
  } catch (e) {
    if (open()) note.textContent = e.name === "NotAllowedError" ? "The camera is blocked. Allow the camera for this site, then try again."
      : "Could not start the scanner. Check your camera and internet, or type the serial number instead.";
  } finally { if (stream) stream.getTracks().forEach(t => t.stop()); }   /* camera light off */
}

/* ---- the window ---- */
function passWindow(html) {
  let el = $("#pass");
  if (!el) { el = document.createElement("div"); el.id = "pass"; el.setAttribute("role", "dialog"); document.body.appendChild(el); }
  el.innerHTML = `<div class="card">${html}<div class="row"><button class="b" id="pclose">Done</button></div></div>`;
  el.hidden = false;
  $("#pclose").onclick = () => { el.hidden = true; syncWidget(); };      /* a tap, so Android lets the widget update */
}
async function showPass(date) {                                     /* no date = your newest workout */
  const log = date ? S.get("logs", []).find(l => l.d === date) : lastLog();
  if (!log) return toast("Finish a workout first.");
  const code = await makePass(log);
  let qr = "";
  try { await loadScript(QR_MAKE); const q = qrcode(0, "M"); q.addData(code, "Alphanumeric"); q.make(); qr = q.createDataURL(8, 32); } catch (e) {}
  passWindow(`<h3>Workout pass · ${log.d}</h3><p>${log.sets} of ${log.planned} sets, ${log.min} min</p>
    ${qr ? `<img src="${qr}" alt="QR code">` : "<p class='mut'>The QR picture needs internet the first time. The serial number works without it.</p>"}
    <p class="serial">${code}</p><p class="mut">On your other device, press Scan QR code and point it here.</p>`);
}
function passCard() {
  return `<div class="card"><h3>Workout pass</h3>
    ${lastLog() ? '<div class="row"><button class="b sm" data-act="showpass">Show my pass</button></div>' : ""}
    <p class="mut">Trained on your other device? Add its pass here.</p>
    <div class="row"><button class="b sm" data-act="scanpass">Scan QR code</button><label class="alt sm filebtn">Choose screenshot<input type="file" accept="image/*" class="pshot" hidden></label></div>
    <div class="row"><input class="fld pcode" placeholder="or type the serial number" aria-label="Serial number"><button class="alt sm" data-act="usepass">Add</button></div></div>`;
}
document.addEventListener("click", async e => {
  const a = e.target.closest("[data-act]"); if (!a) return;
  if (a.dataset.act === "showpass") showPass(a.dataset.d);
  else if (a.dataset.act === "scanpass") scanPass();
  else if (a.dataset.act === "usepass") passWindow("<p>" + esc(await usePass($(".pcode", a.parentElement).value)) + "</p>");
});
document.addEventListener("change", async e => {
  if (!e.target.classList.contains("pshot") || !e.target.files[0]) return;
  let msg;
  try { const code = await readShot(e.target.files[0]); msg = code ? await usePass(code) : "I could not find a QR code in that picture. Type the serial number instead."; }
  catch (x) { msg = "Could not read the picture. It needs internet the first time. You can type the serial number instead."; }
  e.target.value = "";
  passWindow("<p>" + esc(msg) + "</p>");
});