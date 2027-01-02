/* ==========================================================================
   video.js  -  "Follow a YouTube workout". The video plays here (or wherever you like)
   while the camera adds up the time you are really moving. Enough moving = today counts.
   It cannot see inside the video, so it does not judge whether your moves match.
   ========================================================================== */
"use strict";

const VID = { on: false };
const NEED = .7;                                   /* move for 70% of the chosen minutes */
const ytId = t => (String(t).match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/) || [])[1];
const savedVideos = () => S.get("videos", []);

function videoCard() {
  return `<div class="card"><h3>Follow a YouTube workout</h3><p class="mut">Train with your own video. The camera records how long you really move, and it counts for your streak.</p>
    <div class="row"><button class="b" data-act="vopen">▶ Start with a video</button></div></div>`;
}
function openVideo() {
  let box = $("#vid");
  if (!box) { box = document.createElement("div"); box.id = "vid"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Follow a video"); document.body.appendChild(box); }
  const list = savedVideos();
  box.hidden = false; document.body.classList.add("noscroll");
  box.innerHTML = `<div class="rhead"><button class="alt sm" data-act="vclose">✕ Close</button></div>
  <div id="vsetup"><h2>Follow a video</h2>
    ${list.length ? `<label>Your saved videos<select id="vpick"><option value="">Choose one…</option>${list.map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join("")}</select></label>` : ""}
    <label>Or paste a YouTube link<input id="vlink" type="url" placeholder="https://www.youtube.com/watch?v=..."></label>
    <label>Name it, to save it (optional)<input id="vname" maxlength="60" placeholder="e.g. Arms and waist, 15 min"></label>
    <label>Minutes<select id="vmin">${[10, 15, 20, 30, 45, 60].map(m => `<option ${m === S.get("vmin", 15) ? "selected" : ""}>${m}</option>`).join("")}</select></label>
    <p class="mut">No link? Leave it empty, play the video yourself and keep this window visible beside it.</p>
    <div class="row"><button class="b big" data-act="vstart">Start</button></div></div>
  <div id="vlive" hidden><div class="vpair"><div id="vframe"></div><div class="cam mini"><video id="vv" playsinline muted></video><canvas id="vc"></canvas></div></div>
    <p id="vstat" class="cue">Starting the camera…</p><div class="bar"><i id="vbar" style="width:0"></i></div>
    <div class="row"><button class="b" data-act="vdone">Finish</button></div></div>`;
  const pick = $("#vpick"); if (pick) pick.onchange = () => { const v = list.find(x => x.id === pick.value); if (v) { $("#vlink").value = "https://youtu.be/" + v.id; $("#vname").value = v.name; } };
}
async function startVideo() {
  const link = $("#vlink").value.trim(), id = ytId(link), name = $("#vname").value.trim(), target = +$("#vmin").value;
  if (link && !id) return toast("That does not look like a YouTube video link.");
  if (id && name) S.set("videos", savedVideos().filter(v => v.id !== id).concat({ id, name }));
  S.set("vmin", target);
  $("#vsetup").hidden = true; $("#vlive").hidden = false;
  if (id) $("#vframe").innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0" title="Workout video" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    <p class="mut">Video not playing here? <a class="lnk" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${id}">Open it on YouTube</a> and keep this window visible.</p>`;
  Object.assign(VID, { on: true, name: name || "My video", target, moved: 0, seen: 0, last: null, lastT: 0, start: Date.now() });
  try { VID.wl = await navigator.wakeLock.request("screen"); } catch (e) {}
  const r = await Pose.start($("#vv"), $("#vc"), videoPose);
  if (r !== "ok" && r !== "gone" && VID.on) $("#vstat").textContent = r === "camera" ? "The camera is blocked, so nothing can be recorded. Allow it and start again." : "The camera model could not load. Check your internet and start again.";
}
/* every half second: has the body moved since the last look? */
function videoPose(lm, t) {
  if (!VID.on || t - VID.lastT < 500) return;
  const gap = Math.min(1, (t - VID.lastT) / 1000); VID.lastT = t;      /* time the window was hidden is never counted */
  const here = !!lm && [11, 12].some(i => lm[i].visibility > .5) && [23, 24].some(i => lm[i].visibility > .5);
  let moving = false;
  if (here) {
    const size = Math.max(.05, fDist(sh(lm), hp(lm))), pts = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
    const d = VID.last ? pts.filter(i => lm[i].visibility > .5 && VID.last[i].visibility > .5).map(i => fDist(lm[i], VID.last[i]) / size).sort((a, b) => b - a) : [];
    moving = d.length > 2 && (d[0] + d[1] + d[2]) / 3 > .12;            /* the three points that moved most */
    VID.seen += gap;
  }
  VID.last = here ? lm.map(p => ({ x: p.x, y: p.y, visibility: p.visibility })) : null;
  if (moving) VID.moved += gap;
  const need = VID.target * 60 * NEED;
  $("#vstat").textContent = (!here ? "Step into the picture" : moving ? "Moving, good" : "Not moving") + " · " + fmtSecs(Math.floor(VID.moved)) + " of " + fmtSecs(Math.round(need)) + " needed";
  $("#vbar").style.width = Math.min(100, VID.moved / need * 100) + "%";
  if (VID.moved >= need && !VID.told) { VID.told = true; say("You have done enough to count today. Finish when you are ready."); }
}
function finishVideo() {
  const need = VID.target * 60 * NEED, ok = VID.moved >= need, moved = Math.round(VID.moved / 60);
  if (!ok && !confirm("You have not moved long enough for it to count yet. Stop anyway?")) return;
  if (VID.moved >= 30) {
    const now = new Date(), min = Math.max(1, Math.round((Date.now() - VID.start) / 6e4)), sets = Math.max(1, moved), planned = ok ? sets : Math.round(VID.target * NEED);
    addHistory({ d: tdy(), at: pad(now.getHours()) + ":" + pad(now.getMinutes()), mode: "main", title: "Video: " + VID.name, min, sets, planned, counts: ok, cam: [], ex: [],
      video: { moved: Math.round(VID.moved), seen: Math.round(VID.seen), target: VID.target } });
    if (ok) { markDone("main", min, sets, planned); dropRun("main"); dropRun("rescue"); }
  }
  closeVideo(); toast(ok ? "Counted for today. It is in History." : "Not counted this time.");
}
function closeVideo() {
  if (VID.on) { Pose.stop(); try { VID.wl.release(); } catch (e) {} }
  Object.assign(VID, { on: false, told: false, wl: null });
  const box = $("#vid"); if (box) { box.hidden = true; box.innerHTML = ""; }
  document.body.classList.remove("noscroll"); renderAll(); syncWidget();
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]"); if (!a) return; const act = a.dataset.act;
  if (act === "vopen") openVideo();
  else if (act === "vstart") startVideo();
  else if (act === "vdone") finishVideo();
  else if (act === "vclose") { if (!VID.on || VID.moved < 30 || confirm("Close without saving this workout?")) closeVideo(); }
});