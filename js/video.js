/* ==========================================================================
   video.js  -  "Follow a YouTube workout", one exercise at a time.
   Today's exercises are listed. Paste a YouTube link for one: it plays here on repeat,
   and the camera counts your reps or your moving time. The link is remembered.
   It cannot see inside the video, so it does not judge whether your moves match it.
   ========================================================================== */
"use strict";

const VID = { on: false };
const VREST = 15;                                  /* seconds of rest after each set */
const ytId = t => (String(t).match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/) || [])[1];

function videoCard() {
  return `<div class="card"><h3>Follow a YouTube workout</h3><p class="mut">Do today's exercises one at a time, each with your own YouTube video playing here. The camera counts your reps or time.</p>
    <div class="row"><button class="b" data-act="vopen">▶ Start with a video</button></div></div>`;
}

/* ---- today's exercises and what has been done ---- */
const vDow = () => new Date().getDay();
function vList() {
  return sessionFor("main", vDow()).blocks.flatMap(b => b.names.map((n, i) => ({ n, o: (b.orig && b.orig[i]) || n, r: rx(n, b.kind, adjToday()) })));
}
const vProg = () => { const p = S.get("vprog", {}); return p.d === tdy() ? p : { d: tdy(), done: {}, by: {}, start: Date.now() }; };
const vParts = x => x.r.sets * (x.r.each ? 2 : 1);                    /* each side is its own part */
const vDone = x => Math.min(vParts(x), vProg().done[x.n] || 0);
const vCur = () => { const l = vList(); return l.find(x => x.n === VID.name) || l.find(x => vDone(x) < vParts(x)) || l[0]; };

/* ---- the screen ---- */
function openVideo() {
  let box = $("#vid");
  if (!box) { box = document.createElement("div"); box.id = "vid"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Follow a video"); document.body.appendChild(box); }
  box.hidden = false; document.body.classList.add("noscroll");
  box.innerHTML = `<div class="rhead"><button class="alt sm" data-act="vclose">✕ Close</button></div>
  <div class="vwide"><h2 id="vtitle"></h2>
    <details class="card" ${Object.keys(S.get("exlinks", {})).length ? "" : "open"}><summary><b>How to use this</b></summary><ol class="mut"><li>Pick an exercise below.</li><li>Press <b>Find on YouTube</b>, copy the link of a video, and paste it in the box.</li><li>Press <b>Start</b>. Step back: after it sees you, you get 10 seconds.</li><li>Do it with the video. The camera counts, and rests you between sets.</li></ol></details>
    <label>YouTube link for this exercise<input id="vlink" type="url" placeholder="Paste the link here"></label>
    <div class="row"><a id="vfind" class="lnk" target="_blank" rel="noopener">🔎 Find on YouTube</a></div>
    <div class="vpair"><div id="vframe"></div><div id="vcam" class="cam mini" hidden><video id="vv" playsinline muted></video><canvas id="vc"></canvas></div></div>
    <p id="vstat" class="cue" aria-live="polite"></p><div class="bar"><i id="vbar" style="width:0"></i></div>
    <div class="row"><button class="b big" data-act="vgo" id="vgo"></button><button class="alt" data-act="vset" id="vset" hidden>Set done</button></div>
    <div class="card" id="vcard"></div><div class="card" id="vrows"></div></div>`;
  $("#vlink").oninput = e => {
    const t = e.target.value.trim(), id = ytId(t), all = S.get("exlinks", {});
    if (t && !id) { $("#vstat").textContent = "That is not a YouTube video link yet."; return; }
    if (id) all[VID.name] = id; else delete all[VID.name];
    S.set("exlinks", all); showFrame(); paintStat();
  };
  Object.assign(VID, { on: true, state: "idle", name: "", shown: "", moved: 0, set: 0, last: null, lastT: 0, seen: 0, trk: null });
  pickExercise(vCur().n);
}
function showFrame() {
  const id = S.get("exlinks", {})[VID.name] || "";
  if (id === VID.shown) return;                                        /* do not restart a video that is already there */
  VID.shown = id;
  $("#vframe").innerHTML = id ? `<iframe id="vyt" src="https://www.youtube.com/embed/${id}?enablejsapi=1&origin=${encodeURIComponent(location.origin)}&playsinline=1&rel=0&autoplay=1&mute=1&loop=1&playlist=${id}" title="Workout video" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    <div class="row"><button class="b sm" data-act="vplay">▶ Play with sound</button><button class="alt sm" data-act="vpause">⏸ Pause video</button><button class="alt sm" data-act="vagain">↺ Start over</button></div>
    <p id="verr" class="cue warn"></p><p class="mut">It starts without sound and repeats by itself. Still not playing? <a class="lnk" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${id}">Open it on YouTube</a>, and keep this window visible.</p>` : "";
  const f = $("#vyt");
  if (f) f.onload = () => { yt({ event: "listening", id: "vyt" }); yt({ event: "command", func: "addEventListener", args: ["onError"] }); };
}
/* talking to the YouTube player inside the frame */
const yt = msg => { const f = $("#vyt"); if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify(msg), "https://www.youtube.com"); };
const ytDo = (func, ...args) => yt({ event: "command", func, args });
/* if YouTube refuses a video, say why */
addEventListener("message", e => {
  if (e.origin !== "https://www.youtube.com" || !$("#verr")) return;
  let d; try { d = JSON.parse(e.data); } catch (x) { return; }
  if (d.event !== "onError") return;
  $("#verr").textContent = d.info === 101 || d.info === 150 ? "The owner of this video does not allow it to play inside other apps. Pick another video."
    : d.info === 100 ? "This video was removed or is private. Pick another one." : "YouTube could not play this here (error " + d.info + "). Tell me this number.";
});
function pickExercise(name) {
  Object.assign(VID, { name, state: "idle", moved: 0, set: 0, trk: null });
  const id = S.get("exlinks", {})[name];
  $("#vlink").value = id ? "https://youtu.be/" + id : "";
  $("#vfind").href = ytLink(name);
  showFrame(); paintVideo();
}
function paintVideo() {
  const list = vList(), x = vCur(), r = x.r, secs = r.unit === "s";
  VID.name = x.n;
  $("#vtitle").textContent = "Today: " + sessionFor("main", vDow()).t;
  const num = (p, label, v, max) => `<label class="grow">${label}<input type="number" inputmode="numeric" min="0" max="${max}" data-vfix="${p}" value="${v}"></label>`;
  const alts = Object.keys(EX).filter(k => EX[k].t === EX[x.o].t && EX[k].u <= stageNo() && ownsEq(EX[k].eq) && !isHard(k));
  [x.o, x.n].forEach(k => { if (!alts.includes(k)) alts.unshift(k); });
  $("#vcard").innerHTML = `<h3>${esc(x.n)}</h3><p class="mut">${rxText(r)}</p>
    <div class="row">${num("sets", "Sets", r.sets, 10)}${secs ? num("min", "Minutes", Math.floor(r.amt / 60), 15) + num("sec", "Seconds", r.amt % 60, 59) : num("reps", r.each ? "Reps each side" : "Reps", r.amt, 200)}</div>
    <label>Do a different exercise instead<select id="vswap">${alts.map(k => `<option ${k === x.n ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></label>`;
  $("#vrows").innerHTML = `<h3>Today's exercises</h3><ul class="pl">${list.map(e => `<li><button class="ex" data-act="vpick" data-n="${esc(e.n)}" aria-current="${e.n === x.n}"><b>${vDone(e) >= vParts(e) ? "✅ " : e.n === x.n ? "▶ " : ""}${esc(e.n)}</b><span>${vDone(e)}/${vParts(e)} · ${rxText(e.r)}</span></button></li>`).join("")}</ul>`;
  $("#vswap").onchange = ev => {
    const sw = S.get("swaps", {}), k = (planId(vDow()) || 4) + "|" + x.o;
    if (ev.target.value === x.o) delete sw[k]; else sw[k] = ev.target.value;
    S.set("swaps", sw); pickExercise(ev.target.value);
  };
  $$("[data-vfix]").forEach(i => i.onchange = () => {
    const val = p => { const el = $(`[data-vfix="${p}"]`); return el ? +el.value : 0; };
    setFix(x.n, val("sets"), secs ? val("min") * 60 + val("sec") : val("reps")); toast("Saved for " + x.n); paintVideo();
  });
  paintStat();
}
/* the line under the picture, the bar and the buttons */
function paintStat() {
  const x = vCur(), r = x.r, done = vDone(x), parts = vParts(x);
  const side = r.each ? (done % 2 ? " · right side" : " · left side") : "";
  const label = `Set ${Math.min(r.sets, Math.floor(done / (r.each ? 2 : 1)) + 1)} of ${r.sets}${side}`;
  const have = r.unit === "s" ? fmtSecs(Math.floor(VID.moved)) + " of " + fmtSecs(r.amt) : VID.set + " of " + r.amt + " reps";
  $("#vstat").textContent = done >= parts ? "✅ This exercise is done. Pick the next one." :
    VID.state === "idle" ? label + " · press Start when you are ready" :
    VID.state === "wait" ? "Step back until I can see you" :
    VID.state === "count" ? "Get ready: " + Math.ceil(VID.left) :
    VID.state === "rest" ? "Rest " + Math.ceil(VID.left) + " s. Next: " + label :
    `${label} · ${have}${VID.here ? "" : " · step into the picture"}`;
  $("#vbar").style.width = (done >= parts ? 100 : VID.state === "go" ? Math.min(100, (r.unit === "s" ? VID.moved : VID.set) / r.amt * 100) : 0) + "%";
  $("#vgo").textContent = VID.state === "idle" ? "Start" : "Pause";
  $("#vgo").hidden = done >= parts;
  $("#vset").hidden = !(VID.state === "go" && r.unit !== "s");
}
async function videoGo() {
  if (VID.state !== "idle") { VID.state = "idle"; return paintStat(); }
  VID.state = "wait"; VID.lastT = 0; VID.last = null; $("#vcam").hidden = false; paintStat();
  try { if (!VID.wl) VID.wl = await navigator.wakeLock.request("screen"); } catch (e) {}
  if (Pose.running && Pose.handler === videoPose) return;
  const res = await Pose.start($("#vv"), $("#vc"), videoPose);
  if (res !== "ok" && res !== "gone" && VID.on) {
    VID.state = "idle"; paintStat();
    $("#vstat").textContent = res === "camera" ? "The camera is blocked. Allow it for this site, then press Start." : "The camera model could not load. Check your internet, then press Start.";
  }
}
const countsReps = n => ["reps", "move"].includes(formKind(n));

/* every camera frame (looked at 10 times a second) */
function videoPose(lm, t) {
  if (!VID.on || VID.state === "idle" || t - VID.lastT < 100) return;
  const gap = VID.lastT ? Math.min(.5, (t - VID.lastT) / 1000) : 0; VID.lastT = t;     /* time the window was hidden is never counted */
  const here = VID.here = !!lm && [11, 12].some(i => lm[i].visibility > .5) && [23, 24].some(i => lm[i].visibility > .5);
  const x = vCur(), r = x.r;
  if (VID.state === "wait") { if (here) { VID.state = "count"; VID.left = 10; say("I can see you. 10 seconds to get ready."); } }
  else if (VID.state === "count" || VID.state === "rest") {
    if (here || VID.state === "rest") VID.left -= gap;
    if (VID.left <= 0) { Object.assign(VID, { state: "go", moved: 0, set: 0, last: null, trk: new FormTracker(x.n) }); say("Go"); beep(880, 160); }
  } else if (VID.state === "go") {
    /* moving? compare with half a second ago: the three points that moved most, measured in body lengths */
    if (here && (!VID.last || t - VID.last.t >= 500)) {
      const size = Math.max(.05, fDist(sh(lm), hp(lm))), old = VID.last;
      const d = old ? [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].filter(i => lm[i].visibility > .5 && old.p[i].visibility > .5).map(i => fDist(lm[i], old.p[i]) / size).sort((a, b) => b - a) : [];
      VID.moving = d.length > 2 && (d[0] + d[1] + d[2]) / 3 > .12;
      VID.last = { t, p: lm.map(p => ({ x: p.x, y: p.y, visibility: p.visibility })) };
    }
    if (here && (formKind(x.n) === "hold" || VID.moving)) VID.moved += gap;            /* a hold is meant to be still */
    if (r.unit !== "s" && countsReps(x.n) && lm) VID.trk.frame(lm, t).forEach(e => { if (e.k === "rep") { VID.set++; say(String(VID.set)); beep(700, 70); } });
    if (r.unit === "s" ? VID.moved >= r.amt : VID.set >= r.amt) return setDone(false);
  }
  paintStat();
}
/* one set (or one side of it) is finished. byHand = you pressed Set done */
function setDone(byHand) {
  const x = vCur(), r = x.r;
  if (byHand && VID.moved < Math.max(5, r.amt)) return toast("Keep going: the camera has not seen you moving long enough for " + r.amt + " reps.");
  const p = vProg(); p.done[x.n] = (p.done[x.n] || 0) + 1; if (byHand) p.by[x.n] = 1; S.set("vprog", p);
  saveVideoDay();
  Object.assign(VID, { moved: 0, set: 0, last: null });
  if (vDone(x) >= vParts(x)) { VID.state = "idle"; say("Exercise done. Well done."); beep(990, 300); paintVideo(); return; }
  VID.state = "rest"; VID.left = VREST; say("Set done. Rest."); beep(440, 250); paintVideo();
}
/* keep History up to date, and count the day once 60% of the sets are done (same rule as a normal workout) */
function saveVideoDay() {
  const list = vList(), p = vProg(), full = x => Math.floor(vDone(x) / (x.r.each ? 2 : 1));
  const sets = list.reduce((a, x) => a + full(x), 0), planned = list.reduce((a, x) => a + x.r.sets, 0), counts = sets >= Math.ceil(planned * .6);
  const ex = list.filter(x => full(x)).map(x => ({ n: x.n, unit: x.r.unit, sets: full(x), amt: full(x) * x.r.amt, pace: 0 }));
  if (!ex.length) return;
  const now = new Date(), min = Math.max(1, Math.round((Date.now() - p.start) / 6e4));
  S.set("hist", history_().filter(h => !(h.d === tdy() && h.yt)).concat({ d: tdy(), at: pad(now.getHours()) + ":" + pad(now.getMinutes()), mode: "main", yt: true,
    title: "YouTube: " + sessionFor("main", vDow()).t, min, sets, planned, counts, cam: [], ex }).slice(-500));
  if (counts) {
    const first = !isDone(tdy());
    markDone("main", min, sets, planned); dropRun("main"); dropRun("rescue");
    if (first) toast("Today now counts for your streak.");
  }
}
function closeVideo() {
  if (VID.on) { Pose.stop(); try { VID.wl.release(); } catch (e) {} }
  Object.assign(VID, { on: false, state: "idle", wl: null });
  const box = $("#vid"); if (box) { box.hidden = true; box.innerHTML = ""; }
  document.body.classList.remove("noscroll"); renderAll(); syncWidget();
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]"); if (!a) return; const act = a.dataset.act;
  if (act === "vopen") openVideo();
  else if (act === "vgo") videoGo();
  else if (act === "vplay") { ytDo("unMute"); ytDo("playVideo"); }
  else if (act === "vpause") ytDo("pauseVideo");
  else if (act === "vagain") { ytDo("seekTo", 0, true); ytDo("playVideo"); }
  else if (act === "vset") setDone(true);
  else if (act === "vpick") { pickExercise(a.dataset.n); $("#vid").scrollTop = 0; }
  else if (act === "vclose") closeVideo();
});