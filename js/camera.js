/* ==========================================================================
   camera.js  -  the camera engine. Opens the camera, loads the pose model, finds the body
   in every frame, draws the skeleton, and hands the 33 body points to whoever is listening.
   Used by the guided workout (runner.js) and the Coach screen (coach.js).
   Nothing is recorded or uploaded. Frames are analysed on the phone and thrown away.
   (Saying "yes" is different: Chrome's speech recognition sends that sound to Google.)
   ========================================================================== */
"use strict";

const POSE_LIB = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = name => `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${name}/float16/1/pose_landmarker_${name}.task`;
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];

const Pose = {
  model: null, video: null, canvas: null, handler: null, running: false, lastTime: -1, hint: null,
  raf: 0, watch: null, frameAt: 0, errors: 0, fixing: false, gen: 0,

  /* Load the pose model. "full" is more accurate, "lite" is faster. If the better one cannot load
     (or the phone is too slow for it) we fall back to lite, which always worked before.
     The first time needs internet; the service worker then keeps a copy. */
  async load(force) {
    const want = force || (G.get("engine", "best") === "lite" || Pose.slow ? "lite" : "full");
    if (Pose.model && Pose.kind === want) return;
    const m = await import(POSE_LIB + "/+esm");
    const files = await m.FilesetResolver.forVisionTasks(POSE_LIB + "/wasm");
    const make = (name, delegate) => m.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL(name), delegate }, runningMode: "VIDEO", numPoses: 1,
      minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 });
    const tries = want === "full" ? [["full", "GPU"], ["full", "CPU"], ["lite", "CPU"]] : [["lite", "CPU"]];
    let err;
    for (const [name, delegate] of tries) {
      try { const model = await make(name, delegate); Pose.model = model; Pose.kind = want; return; } catch (e) { err = e; }
    }
    throw err;
  },

  /* Start. handler(landmarks, timeMs) is called for every frame (landmarks is null when nobody is seen).
     Returns "ok", "camera" (camera blocked), "model" (model could not load)
     or "gone" (you stopped or restarted it while it was still loading). */
  async start(video, canvas, handler) {
    Pose.stop();
    Pose.video = video; Pose.canvas = canvas; Pose.handler = handler;
    const gen = Pose.gen;
    try { await Pose.open(); } catch (e) { if (gen !== Pose.gen) return "gone"; Pose.stop(); return "camera"; }
    if (gen !== Pose.gen) return "gone";
    try { await Pose.load(); } catch (e) { if (gen !== Pose.gen) return "gone"; Pose.stop(); return "model"; }
    if (gen !== Pose.gen) return "gone";
    Pose.running = true; Pose.lastTime = -1; Pose.smooth = []; Pose.shown = []; Pose.seenAt = 0; Pose.cost = []; Pose.frames = 0; Pose.errors = 0; Pose.frameAt = Date.now();
    Pose.raf = requestAnimationFrame(Pose.loop); Pose.watch = setInterval(Pose.check, 1500);
    return "ok";
  },

  /* Get the camera picture flowing into the video box. */
  async open() {
    const video = Pose.video, gen = Pose.gen;
    const stream = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: G.get("facing", "user") },
      matchMedia("(pointer: coarse)").matches ? { width: 640, height: 480 } : { width: { ideal: 1280 }, height: { ideal: 720 } }), audio: false });   /* laptops see wider in 16:9 */
    if (gen !== Pose.gen) return stream.getTracks().forEach(t => t.stop());   /* stopped while opening */
    video.srcObject = stream;
    await video.play();
    video.parentElement.style.aspectRatio = video.videoWidth + " / " + video.videoHeight;
    video.parentElement.style.setProperty("--ar", video.videoWidth / video.videoHeight);
  },

  /* The next frame is booked FIRST, so one error can never freeze the skeleton. */
  loop() {
    if (!Pose.running) return;
    Pose.raf = requestAnimationFrame(Pose.loop);
    const v = Pose.video;
    if (v.currentTime === Pose.lastTime || !v.videoWidth) return;
    Pose.lastTime = v.currentTime; Pose.frameAt = Date.now();
    try {
      let lm = null;
      const t0 = performance.now();
      try { const r = Pose.model.detectForVideo(v, t0); lm = r.landmarks && r.landmarks[0] || null; Pose.errors = 0; }
      catch (e) { if (++Pose.errors === 20) Pose.reload(); }
      Pose.watchSpeed(performance.now() - t0);
      lm = Pose.steady(lm, t0);
      Pose.draw(Pose.calm(lm, t0));
      Pose.feed(lm);
    } catch (e) { console.error(e); }
  },

  /* Watchdog: if the picture stops arriving (screen dimmed, another app took the camera), reopen it. */
  async check() {
    if (!Pose.running || Pose.fixing || document.hidden || Date.now() - Pose.frameAt < 4000) return;
    Pose.fixing = true;
    try {
      const old = Pose.video.srcObject; if (old) old.getTracks().forEach(t => t.stop());
      await Pose.open(); toast("Camera restarted.");
    } catch (e) { toast("The camera stopped. Refresh the page: your place is saved."); }
    Pose.frameAt = Date.now(); Pose.fixing = false;
  },

  /* The pose model itself broke (phone ran short of memory): start a fresh, lighter one. */
  async reload() {
    Pose.slow = true; const old = Pose.model;
    Pose.kind = null;
    try { await Pose.load("lite"); if (old) old.close(); } catch (e) { toast("The camera coach stopped. Refresh the page: your place is saved."); }
    Pose.errors = 0;
  },

  /* If frames take too long with the big model, change to the fast one. */
  watchSpeed(ms) {
    if (Pose.slow || Pose.kind !== "full" || ++Pose.frames < 10) return;       /* the first frames are always slow */
    Pose.cost.push(ms); if (Pose.cost.length < 30) return;
    const avg = Pose.cost.reduce((a, b) => a + b, 0) / Pose.cost.length; Pose.cost = [];
    if (avg > 120) { Pose.slow = true; Pose.load("lite").catch(() => {}); toast("Using the faster camera engine on this phone."); }
  },

  /* Stops the skeleton shaking: small jitters are smoothed hard, real movement passes straight through
     (a "one euro" filter). Steadier points mean steadier angles and fewer false or missed reps. */
  steady(lm, t) {
    if (!lm) { Pose.smooth = []; return lm; }
    const alpha = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
    return lm.map((p, i) => {
      const o = Pose.smooth[i];
      if (!o) { Pose.smooth[i] = { x: p.x, y: p.y, dx: 0, dy: 0, t }; return p; }
      const dt = Math.max(.001, (t - o.t) / 1000); o.t = t;
      ["x", "y"].forEach(k => {
        const d = "d" + k; o[d] += alpha(1, dt) * ((p[k] - o[k]) / dt - o[d]);
        o[k] += alpha(.8 + 7 * Math.abs(o[d]), dt) * (p[k] - o[k]);
      });
      return { x: o.x, y: o.y, visibility: p.visibility };
    });
  },

  /* A hint about where you are standing, or "" when the picture is good. */
  framing(lm) {
    const see = lm.filter(p => p.visibility > .6); if (see.length < 4) return "";
    const xs = see.map(p => p.x), ys = see.map(p => p.y), k = Pose.video && Pose.video.videoWidth ? Pose.video.videoWidth / Pose.video.videoHeight : 1;
    if (Math.max(...ys) > .99 || Math.min(...ys) < .01 || Math.max(...xs) / k > .99 || Math.min(...xs) / k < .01) return "Move back a little";
    if (Math.max(Math.max(...ys) - Math.min(...ys), (Math.max(...xs) - Math.min(...xs)) / k) < .35) return "Come a bit closer";
    return "";
  },

  /* Send one frame to the listener. Also used by the tests to feed made-up body positions. */
  /* x is stretched to the picture's shape first, otherwise angles are wrong on an upright phone. */
  feed(lm) {
    if (!Pose.handler) return;
    const v = Pose.video, k = v && v.videoWidth ? v.videoWidth / v.videoHeight : 1;
    Pose.handler(lm && lm.map(p => ({ x: p.x * k, y: p.y, visibility: p.visibility })), performance.now());
  },

  draw(lm) {
    const c = Pose.canvas, v = Pose.video; if (!c) return;
    if (c.width !== v.videoWidth || c.height !== v.videoHeight) { c.width = v.videoWidth; c.height = v.videoHeight; }
    const h = Pose.hint;                                   /* set by guard.js: the words and green / red */
    Pose.label(h);
    const x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height);
    if (!lm) return;
    x.strokeStyle = x.fillStyle = !h ? "#d4af37" : h.good ? "#35e06f" : "#ff4d3d"; x.lineWidth = c.width / 80; x.lineCap = "round";
    BONES.forEach(([i, j]) => { if (!lm[i].on || !lm[j].on) return; x.beginPath(); x.moveTo(lm[i].x * c.width, lm[i].y * c.height); x.lineTo(lm[j].x * c.width, lm[j].y * c.height); x.stroke(); });
    for (let i = 11; i <= 28; i++) if (lm[i].on) { x.beginPath(); x.arc(lm[i].x * c.width, lm[i].y * c.height, c.width / 90, 0, 7); x.fill(); }
  },

  /* What is DRAWN (counting is not affected): tiny shakes are ignored, a point does not blink on and off,
     and the figure stays for a moment if the model misses a frame or two. */
  calm(lm, t) {
    if (!lm) return t - Pose.seenAt < 500 && Pose.shown.length ? Pose.shown : null;
    Pose.seenAt = t;
    return Pose.shown = lm.map((p, i) => {
      const o = Pose.shown[i], on = p.visibility > (o && o.on ? .25 : .55);
      if (!o || !o.on) return { x: p.x, y: p.y, on };
      const d = Math.hypot(p.x - o.x, p.y - o.y), k = d < .006 ? 0 : d < .03 ? .4 : 1;
      return { x: o.x + (p.x - o.x) * k, y: o.y + (p.y - o.y) * k, on };
    });
  },

  /* The big words over the picture: "Go lower", "Stop", "Hold still"... */
  label(h) {
    const box = Pose.canvas && Pose.canvas.parentElement; if (!box) return;
    let el = box.querySelector(".plabel");
    if (!el) { el = document.createElement("div"); el.className = "plabel"; box.appendChild(el); }
    el.hidden = !h; if (!h) return;
    if (el.textContent !== h.text) el.textContent = h.text;
    el.classList.toggle("ok", h.good);
  },

  /* A small picture of the current frame, kept as proof. Returns a data URL or "". */
  snap(w) {
    try {
      const v = Pose.video, k = (w || 200) / v.videoWidth, c = document.createElement("canvas");
      c.width = v.videoWidth * k; c.height = v.videoHeight * k;
      const x = c.getContext("2d"); x.drawImage(v, 0, 0, c.width, c.height);
      if (Pose.canvas) x.drawImage(Pose.canvas, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", .55);
    } catch (e) { return ""; }
  },

  stop() {
    Pose.gen++; Pose.running = false; cancelAnimationFrame(Pose.raf); clearInterval(Pose.watch);
    const v = Pose.video;
    if (v && v.srcObject) v.srcObject.getTracks().forEach(t => t.stop());
    if (v) v.srcObject = null;
    Pose.handler = null; Pose.hint = null; Pose.label(null);
  }
};