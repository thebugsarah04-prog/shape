/* ==========================================================================
   coach.js  -  free rep counter: Guided (timed voice count), Camera (pose), Motion sensor.
   No animations. The camera itself is in camera.js and the rep judging is in form.js.
   ========================================================================== */
"use strict";

const CR = { reps: 0, set: 1, phase: 0, hit: 0, sm: null };
let camRun = 0, cg = null, cwarn = { t: "", n: 0 }, gt = null, mo = 0, MODE = "g", moH = null;

function coachSay(m, k) { const f = $("#fb"); f.textContent = m; f.className = k || ""; say(m); }
function coachUi() { $("#rc").textContent = CR.reps; $("#sc").textContent = CR.set; }
function coachRep() {
  CR.reps++; const goal = +$("#nR").value || 12, sets = +$("#nS").value || 3;
  if (CR.reps >= goal) {
    CR.reps = 0; CR.set++;
    if (CR.set > sets && nextToday()) return;
    coachSay(CR.set > sets ? "All sets done. Great work!" : "Set complete. Rest 45 seconds.", "g");
    if (cg) cg.state = "rest";                                   /* carry on reps to skip the rest */
  }
  else coachSay(String(CR.reps), "g");
  coachUi();
}
function coachPick() {
  const e = EX[$("#cx").value]; if (!e) return;
  const r = rx(e.n, coachKind(e.n), adjToday());
  $("#nS").value = r.sets; $("#nR").value = e.unit === "r" ? r.amt : 12;
  $("#ctip").textContent = e.tip + " " + (formKind(e.n) === "hold" ? "The camera times your position. " : "The camera counts this. ") + viewText(e.n); $("#cyt").href = ytLink(e.n);
}
/* the part of a workout this exercise belongs to */
const coachKind = n => (todayList().find(x => x.n === n) || {}).kind || { W: "warm", S: "cool" }[EX[n].t] || "block";
/* what you type in Sets / Reps is remembered and used in the full workout too */
function coachSave() {
  const n = $("#cx").value, e = EX[n]; if (!e) return;
  const r = rx(n, coachKind(n), adjToday()), sets = +$("#nS").value, reps = +$("#nR").value;
  addOwn(n, sets >= 1 ? sets - r.sets : 0, e.unit === "r" && reps >= 3 ? reps - r.amt : 0);
  renderAll();
}
$("#nS").addEventListener("change", coachSave); $("#nR").addEventListener("change", coachSave);
/* today's exercises, in order */
const todayList = () => sessionFor("main", new Date().getDay()).blocks.flatMap(b => b.names.map(n => ({ n, kind: b.kind })));
/* after the last set, move on to the next exercise of today's workout by itself */
function nextToday() {
  const list = todayList(), i = list.findIndex(x => x.n === $("#cx").value);
  if (i < 0 || !list[i + 1]) return false;
  $("#cx").value = list[i + 1].n; coachPick(); Object.assign(CR, { reps: 0, set: 1 }); coachUi();
  if (camRun) { cg.stop(); cg = new SetGuard(list[i + 1].n, coachHooks); }
  coachSay("Done. Next: " + list[i + 1].n + ". " + viewText(list[i + 1].n), "g");
  return true;
}
function coachLbl() { $("#st").textContent = camRun || gt || mo ? "Stop" : "Start"; }

/* ---- guided mode ---- */
function gStop() { if (gt) { clearInterval(gt); gt = null; coachLbl(); } }
function gStart() {
  const goal = +$("#nR").value || 12, sets = +$("#nS").value || 3, tp = +$("#tp").value || 3;
  Object.assign(CR, { reps: 0, set: 1 }); coachUi();
  let ph = "get", t = 5; $("#fb").textContent = "Get ready: 5";
  gt = setInterval(() => {
    t--;
    if (ph === "get") { if (t > 0) coachSay("Get ready: " + t); else { ph = "rep"; t = tp; coachSay("Go"); } }
    else if (ph === "rep") {
      if (t <= 0) {
        CR.reps++; coachUi(); t = tp;
        if (CR.reps >= goal) {
          CR.reps = 0; CR.set++;
          if (CR.set > sets) { coachSay("All sets done. Great work!", "g"); gStop(); return; }
          ph = "rest"; t = 45; coachSay("Set done. Rest 45 seconds.", "g"); return;
        }
        coachSay(String(CR.reps), "g");
      }
    } else if (t > 0) { if (t % 15 === 0) coachSay("Rest: " + t + " seconds left"); }
    else { ph = "get"; t = 3; coachSay("Next set in 3"); }
  }, 1000);
  coachLbl();
}

/* ---- camera mode: camera.js finds the body, form.js judges it ---- */
function coachCool(m, k) { const n = Date.now(); $("#fb").textContent = m; $("#fb").className = k || ""; if (m !== cwarn.t || n - cwarn.n > 4000) { cwarn = { t: m, n }; say(m); } }
const coachHooks = {
  say: m => { if ($("#vo").checked) say(m); },
  tag: () => cg && cg.state === "live" && cg.trk.cfg && cg.trk.cfg.kind !== "hold" ? CR.reps + "/" + (+$("#nR").value || 12) : "",
  on(k, e) {
    const f = $("#fb");
    if (k === "count") { f.textContent = "Get ready. Starting in " + cg.secs + ". Tap the picture to start now."; f.className = "g"; }
    else if (k === "live" || k === "resume" || k === "skiprest") { f.textContent = "Go"; f.className = "g"; beep(880, 160); }
    else if (k === "break") { f.textContent = e + " Break added."; f.className = "w"; }
    else if (k === "cue" || k === "partial") coachCool(e.text, "w");
    else if (k === "depth") beep(1100, 60);
    else if (k === "rep") coachRep();
  }
};
function coachFrame(lm, t) {
  if (!cg) return;
  cg.frame(lm, t); if (!cg) return;
  const k = cg.trk, d = $("#cdepth");
  d.hidden = !(k.cfg && k.cfg.kind === "reps"); d.firstElementChild.style.width = Math.max(0, Math.min(1, k.p || 0)) * 100 + "%"; d.classList.toggle("full", k.p >= 1);
  if (k.cfg && k.cfg.kind === "hold") $("#rc").textContent = Math.floor(k.goodSecs) + " s";
  if (k.angle != null) $("#an").textContent = Math.round(k.angle) + "°";
}
async function camStart() {
  const f = $("#fb");
    f.textContent = "Starting the camera. The first time it also loads the pose model..."; f.className = "";
  cg = new SetGuard($("#cx").value, coachHooks); Object.assign(CR, { reps: 0, set: 1 }); coachUi();
  camRun = 1; coachLbl();                                   /* so leaving this tab while it loads also switches the camera off */
  const r = await Pose.start($("#v"), $("#cv"), coachFrame);
  if (r === "gone") return;
  if (r !== "ok") { cg = null; camRun = 0; coachLbl(); f.textContent = r === "camera" ? "Camera is blocked. Allow camera access in your browser, or count by hand with the +1 button." : "The pose model could not load. Check your internet (it is needed the first time), or count by hand with +1."; f.className = "w"; return; }
  $("#cflip").hidden = false; f.textContent = "Get into the start position and hold still."; f.className = "";
}
function camStop() { $("#cflip").hidden = $("#cdepth").hidden = true; camRun = 0; if (cg) cg.stop(); cg = null; Pose.stop(); coachLbl(); }

/* ---- motion sensor mode ---- */
const peak = (th, gap, cb) => { let f = 0, pv = 0, l = 0; return e => { const a = e.accelerationIncludingGravity; if (!a) return; f = f * .7 + (Math.hypot(a.x, a.y, a.z) - 9.8) * .3; const n = Date.now(); if (f > th && pv <= th && n - l > gap) { l = n; cb(); } pv = f; }; };
async function motionPerm() {
  try { if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) return await DeviceMotionEvent.requestPermission() === "granted"; return !!window.DeviceMotionEvent; } catch (e) { return false; }
}
async function moStart() {
  if (!await motionPerm()) { $("#fb").textContent = "Motion sensors are not available here. Use Guided mode."; $("#fb").className = "w"; return; }
  Object.assign(CR, { reps: 0, set: 1 }); coachUi(); mo = 1; moH = peak(1.2, 900, coachRep); addEventListener("devicemotion", moH); coachLbl();
  $("#fb").textContent = "Counting. Hold the phone to your chest and move at a steady pace."; $("#fb").className = "";
}
function moStop() { if (mo) { removeEventListener("devicemotion", moH); mo = 0; coachLbl(); } }

/* ---- mode switch and start button ---- */
function coachStopAll() { if (camRun) camStop(); gStop(); moStop(); }
function setMode(m) {
  coachStopAll(); MODE = m;
  $$("#md button").forEach(b => b.classList.toggle("on", b.dataset.m === m));
  $("#cm").hidden = $("#cmh").hidden = m !== "c"; coachLbl(); coachHint(); $("#fb").className = "";
  $("#fb").textContent = { g: "Guided mode counts every rep for you. Press Start and move at the pace you set.", c: "Camera mode. Press Start and allow camera access.", s: "Motion mode (beta). Press Start, then hold your phone to your chest." }[m];
}
function renderCoach() {
  const sel = $("#cx"), keep = sel.value, dow = new Date().getDay(), today = todayList().map(x => x.n);
  const opt = n => `<option>${esc(n)}</option>`;
  sel.innerHTML = `<optgroup label="Today's workout">${today.map(opt).join("")}</optgroup><optgroup label="All exercises">${Object.keys(EX).filter(n => !today.includes(n)).sort().map(opt).join("")}</optgroup>`;
  sel.value = keep && EX[keep] ? keep : today[0]; coachPick();
  $("#ctoday").textContent = "Today: " + (isTrainDay(dow) ? planTitle(planId(dow)) : "rest day (training still counts)");
  coachHint();
}
function coachHint() { $("#cgoh").textContent = { c: "Starts the whole workout with the camera counting. Nothing to choose.", g: "Starts the whole workout with the voice counting.", s: "Starts the whole workout. Hold the phone to your chest to count reps." }[MODE]; }
$("#cgo").onclick = () => { coachStopAll(); startRun("main", { c: "cam", g: "guided", s: "sensor" }[MODE]); };
$("#cflip").onclick = async () => { G.set("facing", G.get("facing", "user") === "user" ? "environment" : "user"); await Pose.start($("#v"), $("#cv"), coachFrame); };
$("#cx").onchange = () => { coachPick(); if (cg) { cg.stop(); cg = new SetGuard($("#cx").value, coachHooks); Object.assign(CR, { reps: 0, set: 1 }); coachUi(); } };
$("#cm").onclick = () => { if (cg) cg.yes(); };
$("#md").onclick = e => { const b = e.target.closest("[data-m]"); if (b) setMode(b.dataset.m); };
$("#st").onclick = () => { if (MODE === "c") camRun ? camStop() : camStart(); else if (MODE === "s") mo ? moStop() : moStart(); else gt ? gStop() : gStart(); };
$("#mn").onclick = coachRep;
$("#vo").onchange = e => G.set("voice", e.target.checked);