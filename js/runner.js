/* ==========================================================================
   runner.js  -  the guided workout. Voice counts every rep, timers run the holds and rests.
   With "Camera check" on, the camera counts the reps itself, judges the form, and keeps proof.
   ========================================================================== */
"use strict";

const RUN = { steps: [], i: 0, ph: "", t: 0, rep: 0, sec: 0, side: 1, paused: false, timer: null, start: 0, wl: null, setsDone: 0,
  cam: false, trk: null, guard: null, rec: {}, thumbs: {}, ex: {}, sayT: 0, mode: "main", title: "", workT: 0, repT: 0 };

function buildSteps(session, adj) {
  const steps = [];
  session.blocks.forEach((bl, bi) => bl.names.forEach((n, ei) => {
    const r = rx(n, bl.kind, adj);
    for (let s = 1; s <= r.sets; s++) steps.push(Object.assign({}, r, { set: s, last: s === r.sets, key: bi + "|" + ei, bh: bl.h }));
  }));
  return steps;
}

/* ---- your place is saved every second, so a refresh or a crash never sends you back to the start ---- */
const KEEP = ["steps", "mode", "title", "i", "ph", "t", "rep", "side", "setsDone", "rec", "ex", "cam", "sensor"];
function savedRun(mode) { const x = S.get("run." + mode, null); return x && x.d === tdy() && x.steps && x.steps[x.i] ? x : null; }
function dropRun(mode) { LS.del("shape." + PID + ".run." + mode); }
function saveRun() {
  if (RUN.over || !cur() || !RUN.ph) return;
  const x = { d: tdy(), used: Date.now() - RUN.start };
  KEEP.forEach(k => x[k] = RUN[k]);
  S.set("run." + RUN.mode, x);
}
/* put the screen back exactly where the saved workout was */
function resumeAt(x) {
  if (x.ph === "rest" && x.steps[x.i + 1]) return beginStep(x.i + 1);       /* that set was already done */
  beginStep(x.i);
  RUN.side = x.ph === "switch" ? 2 : x.side;
  if (x.ph === "work") {
    const st = cur();
    RUN.keep = st.unit === "s" ? x.t : x.rep;                               /* used by startWork */
    if (RUN.keep) say("Carrying on. " + st.n + ", " + (st.unit === "s" ? RUN.keep + " seconds left." : RUN.keep + " reps done."), true);
  }
  paint();
}

/* mode: "main", "rescue" (both count for the streak), "am" or "pm". */
async function startRun(mode, how) {
  const session = sessionFor(mode, new Date().getDay()), adj = mode === "am" || mode === "pm" ? "n" : adjToday();
  Object.assign(RUN, { steps: buildSteps(session, adj), mode, title: session.t, i: 0, paused: false, setsDone: 0, start: Date.now(), cam: false, trk: null, guard: null, rec: {}, thumbs: {}, ex: {}, over: false, ph: "", keep: 0, carried: 0, peek: -1 });
  STANCE_OK.clear();
  const old = savedRun(mode);
  if (old) Object.assign(RUN, { steps: old.steps, title: old.title, setsDone: old.setsDone, rec: old.rec, ex: old.ex, start: Date.now() - old.used });
  if (!RUN.steps.length) return;
  how = how || (old && old.cam ? "cam" : old && old.sensor ? "sensor" : S.get("cam", false) ? "cam" : "guided");
  RUN.sensor = how === "sensor" && await motionPerm();
  if (how === "sensor" && !RUN.sensor) toast("Motion sensor is not available here, so reps are counted by voice instead.");
  clearInterval(RUN.timer); restoreRunBody();
  $("#run").hidden = false; document.body.classList.add("noscroll");
  const want = how === "cam";
  $("#rcamwrap").hidden = !want; cue(want ? "Starting the camera..." : "", false);
  if (want) {
    const r = await Pose.start($("#rv"), $("#rcv"), onPose);
    if (r === "gone") return;                                          /* Start was pressed again, or you left */
    if ($("#run").hidden) { Pose.stop(); return; }                     /* you left while the camera was loading */
    if (r === "ok") RUN.cam = true;
    else { $("#rcamwrap").hidden = true; toast(r === "camera" ? "Camera blocked. Workout continues without camera proof." : "The pose model could not load (it needs internet the first time). Workout continues without camera proof."); cue("", false); }
  }
  removeEventListener("devicemotion", runMotion); if (RUN.sensor) addEventListener("devicemotion", runMotion);
  lockScreen(); beep(660, 200);
  if (old) resumeAt(old); else { say("Let's go.", true); beginStep(0); }
  RUN.timer = setInterval(tick, 1000);
}
async function lockScreen() { try { if (G.get("wake", true) && navigator.wakeLock) RUN.wl = await navigator.wakeLock.request("screen"); } catch (e) {} }
function unlock() { try { if (RUN.wl) RUN.wl.release(); } catch (e) {} RUN.wl = null; }
const cur = () => RUN.steps[RUN.i];

/* ---- the message line under the camera ---- */
function cue(text, warn) {
  const c = $("#rcue"); if (!c) return;
  c.textContent = text; c.className = "cue" + (warn ? " warn" : "");
}
function sayCool(m) { const n = Date.now(); if (n - RUN.sayT > 3500) { RUN.sayT = n; say(m); } }

/* kept = the guard from the rest period, when you skipped the rest by carrying on */
function beginStep(i, kept) {
  RUN.i = i; const st = cur(); if (!st) return finishRun();
  const prev = RUN.steps[i - 1], isNew = !prev || prev.key !== st.key;
  RUN.side = 1; RUN.rep = 0; RUN.sec = 0; RUN.keep = 0; RUN.carried = 0; RUN.wrong = false; cue("", false);
  if (RUN.guard && RUN.guard !== kept) RUN.guard.stop();
  RUN.ph = "get"; RUN.t = isNew ? 12 : 3;            /* a new exercise gives you time to look at the demo */
  RUN.guard = RUN.cam ? kept || new SetGuard(st.n, guardHooks) : null; RUN.trk = RUN.guard && RUN.guard.trk;
  if (kept) return;
  const intro = st.n + ". " + rxText(st) + ". " + (st.each ? "One side at a time: all the left side first, then the right. " : "") + howTo(st.n) + " " + (RUN.cam ? viewText(st.n) : "");
  if (i === 0 && RUN.cam) say("Place your phone about two meters away so your whole body is in the picture. First: " + intro);
  else if (isNew) say("Next: " + intro);
  paint();
}
function startWork() {
  const st = cur(), kept = RUN.keep; RUN.keep = 0; RUN.ph = "work"; RUN.sec = 0; RUN.workT = Date.now(); RUN.repT = 0;
  RUN.rep = st.unit === "s" ? 0 : kept; RUN.carried = RUN.rep; RUN.t = st.unit === "s" ? kept || st.amt : 0;
  if (!RUN.cam) { say("Go"); beep(880, 160); }
  paint();
}
/* what happens when the camera coach (guard.js) notices something */
const guardHooks = {
  say: m => say(m),
  count: () => { const p = RUN.steps[RUN.i - 1]; return RUN.side === 1 && p && cur() && p.key === cur().key ? 5 : 10; },   /* shorter for a repeat set */
  tag: () => { const st = cur(); return !st || RUN.ph !== "work" ? "" : st.unit === "s" ? RUN.t + " s" : camJudges(st) ? RUN.rep + "/" + st.amt : ""; },
  on(k, e) {
    const st = cur(); if (!st) return;
    if (k === "count") paint();
    else if (k === "live") { beep(880, 160); if (RUN.ph === "get") startWork(); }
    else if (k === "skiprest") { beginStep(RUN.i + 1, RUN.guard); startWork(); }
    else if (k === "break") { cue(e + " Break added.", true); beep(440, 250); paint(); }
    else if (k === "resume") { cue("Welcome back", false); beep(880, 160); paint(); }
    else if (k === "depth") beep(1100, 60);
    else if (k === "cue" || k === "partial") { if (st.unit === "s" && k === "partial") return; cue(e.text, true); sayCool(e.text); }
    else if (k === "rep" && camJudges(st) && RUN.ph === "work") {
      if (navigator.vibrate) navigator.vibrate(40);
      RUN.rep++; RUN.repT = Date.now(); say(String(RUN.rep)); beep(700, 70); cue("Rep " + RUN.rep, false);
      if (!RUN.thumbs[st.n]) RUN.thumbs[st.n] = Pose.snap(220);
      paintBig(); if (RUN.rep >= st.amt) sideDone();
    }
  }
};
const camJudges = st => RUN.cam && st.unit === "r" && ["reps", "move"].includes(formKind(st.n));   /* the camera counts these reps */

function tick() {
  if (RUN.paused || !cur()) return;
  const st = cur();
  const waiting = RUN.cam && RUN.guard && RUN.guard.state !== "live";   /* camera: nothing runs until you are ready, or during a break */
  if (RUN.ph === "get") {
    if (RUN.cam) return;
    RUN.t--;
    if (RUN.t > 0) { if (RUN.t <= 3) { say(String(RUN.t)); beep(520, 80); } paintBig(); } else startWork();
  } else if (RUN.ph === "work") {
    if (waiting) return;
    if (st.unit === "s" && RUN.cam && RUN.trk && RUN.trk.blocked) return;       /* wrong position or not moving: the clock waits */
    if (st.unit === "s") {
      RUN.t--;
      if (RUN.t > 0) { if (st.amt >= 20 && RUN.t === Math.floor(st.amt / 2)) say("Halfway"); else if (RUN.t <= 3) { say(String(RUN.t)); beep(520, 80); } paintBig(); }
      else sideDone();
    } else if (camJudges(st)) {
      /* onPose() counts these */
    } else if (sensorCounts(st)) {
      /* runMotion() counts these */
    } else {
      RUN.sec++;
      if (RUN.sec >= st.tempo) { RUN.sec = 0; RUN.rep++; say(String(RUN.rep)); beep(700, 70); paintBig(); if (RUN.rep >= st.amt) sideDone(); }
    }
  } else if (RUN.ph === "switch") {
    RUN.t--; if (RUN.t > 0) paintBig(); else {
      RUN.side = 2;
      if (RUN.cam) { RUN.ph = "get"; RUN.guard = new SetGuard(st.n, guardHooks); RUN.trk = RUN.guard.trk; RUN.rep = 0; RUN.carried = 0; paint(); }
      else startWork();
    }
  } else if (RUN.ph === "rest") {
    RUN.t--;
    if (RUN.t > 0) { if (RUN.t <= 3) { say(String(RUN.t)); beep(520, 80); } else if (RUN.t % 15 === 0) say(RUN.t + " seconds"); paintBig(); }
    else beginStep(RUN.i + 1);
  }
}

/* motion sensor: hold the phone to your chest, each bounce is a rep */
const sensorCounts = st => RUN.sensor && st.unit === "r";
let bounce = null;
function runMotion(e) {
  bounce = bounce || peak(1.2, 900, () => {
    const st = cur(); if (!st || RUN.paused || RUN.ph !== "work" || !sensorCounts(st)) return;
    RUN.rep++; say(String(RUN.rep)); beep(700, 70); paintBig(); if (RUN.rep >= st.amt) sideDone();
  });
  bounce(e);
}
/* ---- the depth meter under the camera ---- */
function meter(k) {
  const m = $("#rdepth"); if (!m) return;
  m.hidden = !(k && k.cfg && k.cfg.kind === "reps" && RUN.ph === "work");
  if (!m.hidden) { const p = Math.max(0, Math.min(1, k.p || 0)); m.firstElementChild.style.width = p * 100 + "%"; m.classList.toggle("full", p >= 1); }
}
/* ---- every camera frame arrives here ---- */
function onPose(lm, t) {
  if (!cur() || RUN.over || !RUN.cam || RUN.paused || !RUN.guard || RUN.ph === "switch") return;
  RUN.guard.frame(lm, t);
  /* out of position for a moment: bring the demo back so you can copy it */
  const g = RUN.guard, lost = !!(g && g.state === "live" && g.trk.postBad > 2);
  if (lost !== !!RUN.wrong) { RUN.wrong = lost; paint(); }
  meter(RUN.guard && RUN.guard.state === "live" ? RUN.guard.trk : null);   /* the set may have just ended */
}

/* ---- keep the result of one set (or one side of a set) as proof ---- */
function recordSet(st, byHand, skipped) {
  if (!RUN.cam || !RUN.trk) return;
  const s = RUN.trk.summary();
  if (st.unit === "r") { s.counted += RUN.carried; s.clean += RUN.carried; }    /* reps counted before a refresh */
  if (st.unit === "s" && s.mode !== "hold") s.mode = "active";        /* timed moves: seconds you were really moving */
  else if (s.mode === "move") s.mode = "count";                      /* movements counted, depth not judged */
  const e = RUN.rec[st.n] || (RUN.rec[st.n] = { n: st.n, mode: s.mode, unit: st.unit, target: 0, counted: 0, clean: 0, manual: 0, goodSecs: 0, totSecs: 0, seenPct: 0, seenN: 0, flags: {}, sets: 0, skipped: 0 });
  const sides = 1, want = st.amt * sides;
  e.sets++; e.target += want; if (skipped) e.skipped++;
  if (s.mode === "reps" || s.mode === "count") { e.counted += s.counted; e.clean += s.clean; e.manual += byHand ? Math.max(0, want - s.counted) : 0; }
  else if (s.mode === "hold" || s.mode === "active") { e.goodSecs += s.mode === "hold" ? s.goodSecs : s.activeSecs; e.totSecs += Math.min(s.totSecs, want); }
  else { e.seenPct += s.seenPct; e.seenN++; }
  Object.keys(s.flags).forEach(f => e.flags[f] = (e.flags[f] || 0) + s.flags[f]);
  if (!RUN.thumbs[st.n] && s.seenPct > 50) RUN.thumbs[st.n] = Pose.snap(220);
}

/* what you actually did, for the feedback at the end */
function logSet(st) {
  const e = RUN.ex[st.n] || (RUN.ex[st.n] = { n: st.n, unit: st.unit, sets: 0, amt: 0, pace: [] });
  e.sets++; e.amt += st.amt;
  if (camJudges(st) && RUN.rep >= 3 && RUN.repT) e.pace.push((RUN.repT - RUN.workT) / 1000 / RUN.rep);
}
function sideDone(byHand) {
  if (RUN.over) return;                                              /* a double tap at the very end */
  const st = cur(); recordSet(st, byHand);
  if (RUN.guard) RUN.guard.stop();
  if (st.each && RUN.side === 1) { RUN.ph = "switch"; RUN.t = 4; say("Switch. Now the right side."); beep(440, 200); paint(); return; }
  RUN.setsDone++; logSet(st);
  const nxt = RUN.steps[RUN.i + 1]; if (!nxt) return finishRun();
  RUN.ph = "rest";
  RUN.t = st.last ? (st.kind === "block" ? +G.get("restEx", 0) || 20 : 8) : st.rest;
  /* same exercise next: watch during the rest, a proper rep skips it */
  RUN.guard = RUN.cam && nxt.key === st.key ? new SetGuard(nxt.n, guardHooks, "rest") : null;
  say(st.last ? "Exercise done. Rest." : "Set " + st.set + " done. Rest " + RUN.t + " seconds.");
  beep(440, 250); cue("", false); paint();
}
/* Swap the exercise you are on for an easier one, right now, and remember it. */
function tooHard() {
  const st = cur(); if (!st) return;
  const easy = easierThan(st.n, RUN.steps.map(s => s.n));
  if (easy === st.n) { toast("There is no easier one of this kind. Use Skip, or do fewer reps."); return; }
  setHard(st.n, true);
  const r = rx(easy, st.kind, RUN.mode === "am" || RUN.mode === "pm" ? "n" : adjToday());
  RUN.steps.forEach((s, j) => { if (j >= RUN.i && s.key === st.key) RUN.steps[j] = Object.assign({}, s, r, { sets: s.sets, set: s.set, last: s.last }); });
  toast(st.n + " saved for later. Now: " + easy);
  beginStep(RUN.i);
  say("Easier one. " + easy, true);
}
/* More or fewer sets and reps for the exercise you are on, applied straight away. */
function changeRx(ds, da) {
  const st = cur(); if (!st) return;
  if (ds < 0 && st.sets <= st.set) { toast("You are already on set " + st.set + "."); return; }
  const adj = RUN.mode === "am" || RUN.mode === "pm" ? "n" : adjToday(), old = rx(st.n, st.kind, adj);
  if (da < 0 && old.amt + da < (st.unit === "s" ? 5 : 3)) return;
  addOwn(st.n, ds, da);
  const r = rx(st.n, st.kind, adj), first = RUN.steps.findIndex(s => s.key === st.key), count = RUN.steps.filter(s => s.key === st.key).length;
  const sets = Math.max(1, st.sets + r.sets - old.sets), amt = st.amt + r.amt - old.amt;
  const list = [];
  for (let n = 1; n <= sets; n++) list.push(Object.assign({}, st, { amt, sets, set: n, last: n === sets }));
  RUN.steps.splice(first, count, ...list);
  if (RUN.ph === "work" && st.unit === "s") RUN.t = Math.max(1, RUN.t + amt - st.amt);
  toast(st.n + ": " + rxText(cur()));
  paint();
}
function skipStep() {
  const st = cur(); if (!st || RUN.over) return;
  if (RUN.ph === "rest") { beginStep(RUN.i + 1); return; }
  if (RUN.ph === "work") recordSet(st, false, true);
  let j = RUN.i + 1; while (RUN.steps[j] && RUN.steps[j].key === st.key) j++;
  if (!RUN.steps[j]) return finishRun();
  beginStep(j);
}

/* ---- the end: show the result and save the proof ---- */
function proofLines(ex) {
  return ex.map(e => {
    let r;
    if (e.mode === "count") r = `${e.counted} of ${e.target} movements counted${e.manual ? `, ${e.manual} by hand` : ""}`;
    else if (e.mode === "active") r = `moving for ${Math.round(e.goodSecs)} of ${Math.round(e.target)} sec`;
    else if (e.mode === "reps") r = `${e.counted} of ${e.target} reps seen${e.manual ? `, ${e.manual} by hand` : ""}${e.counted ? `, ${e.clean} clean` : ""}`;
    else if (e.mode === "hold") r = `${Math.round(e.goodSecs)} of ${Math.round(e.target)} sec in a good position`;
    else r = `in view ${e.seenN ? Math.round(e.seenPct / e.seenN) : 0}% of the time`;
    return `<li><b>${esc(e.n)}</b><span>${r}</span></li>`;
  }).join("");
}
/* Sets planned per step list, and how many were really finished. */
async function finishRun() {
  clearInterval(RUN.timer); unlock(); RUN.over = true; dropRun(RUN.mode);
  const min = Math.max(1, Math.round((Date.now() - RUN.start) / 6e4)), planned = RUN.steps.length;
  const counts = RUN.setsDone >= Math.ceil(planned * .6), main = RUN.mode === "main" || RUN.mode === "rescue";
  let proofHtml = "";
  if (RUN.cam) {
    const rec = buildProof(min);
    if (rec.ex.length) { addProof(rec); await saveThumbs(rec.d, RUN.thumbs); proofHtml = `<div class="card tl"><h3>What the camera saw</h3><p>${proofSummary(rec)}</p><ul class="pl">${proofLines(rec.ex)}</ul></div>`; }
  }
  if (RUN.guard) RUN.guard.stop(); RUN.guard = null;
  Pose.stop(); $("#rcamwrap").hidden = true; cue("", false);
  const lines = Object.values(RUN.ex).map(e => {
    let extra = "";
    if (e.pace.length) {
      const now = e.pace.reduce((a, b) => a + b, 0) / e.pace.length, all = S.get("pace", {}), h = all[e.n] || [], last = h[h.length - 1];
      extra = ` · ${now.toFixed(1)} s per rep${last ? ` (last time ${last.s} s)` : ""}`;
      all[e.n] = h.filter(x => x.d !== tdy()).concat({ d: tdy(), s: +now.toFixed(1) }).slice(-20); S.set("pace", all);
    }
    return `<li><b>${esc(e.n)}</b><span>${e.sets} sets · ${e.unit === "s" ? fmtSecs(e.amt) : e.amt + " reps"}${extra}</span></li>`;
  }).join("");
  /* the diary keeps everything, counted or not */
  const now = new Date(), cam = RUN.cam ? Object.values(RUN.rec) : [];
  if (Object.keys(RUN.ex).length) addHistory({ d: tdy(), at: pad(now.getHours()) + ":" + pad(now.getMinutes()), mode: RUN.mode, title: RUN.title, min, sets: RUN.setsDone, planned, counts, cam,
    ex: Object.values(RUN.ex).map(e => ({ n: e.n, unit: e.unit, sets: e.sets, amt: e.amt, pace: e.pace.length ? +(e.pace.reduce((a, b) => a + b, 0) / e.pace.length).toFixed(1) : 0 })) });
  if (counts) markDone(RUN.mode, min, RUN.setsDone, planned);
  if (counts && main) { dropRun("main"); dropRun("rescue"); }        /* today is done, nothing left waiting */
  say(counts ? "Workout complete. Great work!" : "Session ended.", true); beep(990, 400);
  const i = info(), [face, msg] = mood(i), tip = formTip();
  $("#rbody").innerHTML = `<div class="face">${face}</div><h2>${counts ? "Session complete" : "Not counted this time"}</h2><p class="big">${min} min · ${RUN.setsDone} of ${planned} sets</p>
    <p>${counts ? msg : "Finish at least 60% of the sets for it to count. The short version is there for low days."}</p>
    <div class="card tl"><h3>Your sets and reps</h3><ul class="pl">${lines || "<li>No finished sets.</li>"}</ul></div>${proofHtml}${tip && RUN.cam ? `<p><b>${esc(tip)}</b></p>` : ""}
    ${main && counts ? `<div class="card"><h3>How was it?</h3><div class="row"><button class="alt" data-feel="0.05">Too easy</button><button class="alt" data-feel="0">Just right</button><button class="alt" data-feel="-0.05">Too hard</button></div></div>` : ""}
    ${main && counts ? '<div class="row"><button class="alt" data-act="showpass">Show workout pass</button></div>' : ""}
    <p class="mut">Streak: ${i.streak} · This week: ${i.inWeek} of ${TARGET}</p><div class="row"><button class="b" id="rclose">Close</button></div>`;
  $$("[data-feel]").forEach(b => b.onclick = () => { setFactor(+b.dataset.feel); toast("Noted. Your next workout uses this."); $$("[data-feel]").forEach(x => x.disabled = true); });
  $("#rclose").onclick = () => { closeRun(); syncWidget(); }; renderAll();
  window.scrollTo(0, 0);
}
function closeRun() {
  RUN.over = true; DemoView.stop();
  removeEventListener("devicemotion", runMotion); clearInterval(RUN.timer); unlock(); if (RUN.guard) RUN.guard.stop(); RUN.guard = null; Pose.stop(); try { speechSynthesis.cancel(); } catch (e) {}
  $("#run").hidden = true; $("#rcamwrap").hidden = true; document.body.classList.remove("noscroll"); restoreRunBody();
  if (window.RELOAD_LATER) location.reload(); else renderAll();
}
function restoreRunBody() {
  $("#rbody").innerHTML = `<div id="rstage" class="mut"></div><h2 id="rname"></h2>
  <div id="rdemo" class="demo"><canvas id="rdc" width="320" height="220" aria-label="Demonstration"></canvas><p id="rhow"></p></div>
  <div id="rbig" aria-live="polite"></div><div id="rsub"></div><p id="rtip" class="mut"></p>
  <div class="row"><a id="ryt" class="lnk" target="_blank" rel="noopener">▶ Watch on YouTube</a></div>
  <div class="row"><button class="alt" id="rpause">Pause</button><button class="alt" id="rman" hidden>Finish set by hand</button><button class="alt" id="rmore" hidden>+15 s rest</button><button class="b" id="rskip">Skip</button></div><p id="rnext" class="mut"></p>
  <div class="row"><button class="alt sm" id="rsm">− Set</button><button class="alt sm" id="rsp">+ Set</button><button class="alt sm" id="ram">− Reps</button><button class="alt sm" id="rap">+ Reps</button></div>
  <div class="row"><button class="alt sm" id="rshow">Show me how</button><button class="alt sm" id="rhard">Too hard for me</button><button class="alt sm" id="rflip" hidden>Flip camera</button></div>`;
  bindRun();
}

/* ---- drawing the screen ---- */
function paintBig() {
  const st = cur(); if (!st) return; const b = $("#rbig"); if (!b) return;
  saveRun();
  b.textContent = RUN.ph === "work" && st.unit !== "s" ? RUN.rep : RUN.ph === "get" && RUN.cam ? (RUN.guard && RUN.guard.state === "count" ? RUN.guard.secs : "…") : RUN.t;
}
function paint() {
  const st = cur(); if (!st || !$("#rname")) return;
  const labels = { get: "GET READY", work: !st.each ? "GO" : RUN.side === 2 ? "GO · RIGHT SIDE" : "GO · LEFT SIDE", switch: "SWITCH TO THE RIGHT SIDE", rest: "REST" };
  $("#rstage").textContent = st.bh.toUpperCase() + " · " + labels[RUN.ph];
  $("#rname").textContent = st.n;
  $("#rsub").textContent = `Set ${st.set} of ${st.sets} · ${st.unit === "s" ? fmtSecs(st.amt) : st.amt + " reps"}${st.each ? " each side · one side at a time, left first" : ""}`;
  $("#rtip").textContent = st.tip; $("#ryt").href = ytLink(st.n);
  /* the demo stays on screen all the time, unless you hide it */
  const showN = RUN.ph === "rest" && RUN.steps[RUN.i + 1] ? RUN.steps[RUN.i + 1].n : st.n, demo = RUN.ph !== "work" || !RUN.hideDemo || RUN.wrong;
  if ($("#rdemo")) {
    $("#rdemo").hidden = !demo;
    if (demo) { $("#rhow").textContent = (showN !== st.n ? "Coming next, " + showN + ": " : "") + howTo(showN); DemoView.show($("#rdc"), showN); } else DemoView.stop();
    $("#rshow").hidden = RUN.ph !== "work"; $("#rshow").textContent = demo && RUN.ph === "work" ? "Hide demo" : "Show me how";
  }
  const nx = RUN.steps[RUN.i + (RUN.ph === "rest" ? 1 : 0)], upcoming = RUN.steps.slice(RUN.i + 1).find(s => s.key !== st.key);
  $("#rnext").textContent = RUN.ph === "rest" && nx ? "Next: " + nx.n + " (set " + nx.set + (nx.each ? ", left side then right" : "") + ")" : upcoming ? "Then: " + upcoming.n : "This is the last exercise";
  $("#rskip").textContent = RUN.ph === "rest" ? "Skip rest" : RUN.ph === "get" ? ("Start now") : "Skip exercise";
  $("#rman").hidden = !(RUN.ph === "work" && (camJudges(st) || sensorCounts(st)));
  if ($("#rhard")) $("#rhard").hidden = st.kind === "warm" && RUN.ph === "rest";
  if ($("#rflip")) $("#rflip").hidden = !RUN.cam;
  if ($("#rap")) { const u = st.unit === "s" ? " Secs" : " Reps"; $("#ram").textContent = "−" + u; $("#rap").textContent = "+" + u; }
  if (RUN.ph !== "work") meter(null);
  $("#rbar").style.width = Math.round(RUN.i / RUN.steps.length * 100) + "%";
  $("#rcount").textContent = (RUN.i + 1) + " / " + RUN.steps.length;
  $("#rpause").textContent = RUN.paused ? "Resume" : "Pause";
  if ($("#rmore")) $("#rmore").hidden = RUN.ph !== "rest";
  paintBig();
}
function bindRun() {
  $("#rpause").onclick = () => { RUN.paused = !RUN.paused; if (RUN.paused) { try { speechSynthesis.cancel(); } catch (e) {} if (RUN.guard) { RUN.guard.stop(); Pose.label(null); } }
    else if (RUN.guard && RUN.ph !== "rest") RUN.guard.toSetup();          /* after Pause, check you are ready again */
    paint(); };
  $("#rskip").onclick = () => {
    if (RUN.ph !== "get") return skipStep();
    if (!RUN.guard) return startWork();
    if (RUN.paused) return;
    RUN.guard.yes();
  };
  $("#rman").onclick = () => sideDone(true);
  if ($("#rshow")) $("#rshow").onclick = () => { RUN.hideDemo = !RUN.hideDemo; paint(); };
  if ($("#rhard")) $("#rhard").onclick = tooHard;
  if ($("#rsp")) {
    const step = () => cur().unit === "s" ? 5 : 2;                     /* 2 reps or 5 seconds a tap */
    $("#rsm").onclick = () => changeRx(-1, 0); $("#rsp").onclick = () => changeRx(1, 0);
    $("#ram").onclick = () => changeRx(0, -step()); $("#rap").onclick = () => changeRx(0, step());
  }
  if ($("#rflip")) $("#rflip").onclick = async () => { G.set("facing", G.get("facing", "user") === "user" ? "environment" : "user"); const r = await Pose.start($("#rv"), $("#rcv"), onPose); if (r === "camera" || r === "model") toast("That camera did not start. Tap Flip camera again."); };
  if ($("#rmore")) $("#rmore").onclick = () => { RUN.t += 15; paintBig(); };
}
$("#rexit").onclick = () => {
  if ($("#rclose")) return $("#rclose").click();          /* same as Close, so the widget updates too */
  saveRun();
  if (RUN.setsDone >= Math.ceil(RUN.steps.length * .6) && confirm("Finish now and count it? Cancel keeps your place for later.")) return finishRun();
  closeRun(); toast("Your place is saved. Press Start to carry on.");
};
/* save once more at the moment you refresh or leave, and keep the screen on when you come back */
addEventListener("pagehide", () => { if (!$("#run").hidden) saveRun(); });
document.addEventListener("visibilitychange", () => {
  if ($("#run").hidden || RUN.over) return;
  if (document.hidden) saveRun(); else { lockScreen(); Pose.frameAt = Date.now(); }
});
bindRun();