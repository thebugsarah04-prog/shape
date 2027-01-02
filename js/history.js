/* ==========================================================================
   history.js  -  "My workout diary": every session you finish, and your best numbers.
   Saved on this device only (it is included in your Backup).
   ========================================================================== */
"use strict";

const SESSION_NAMES = { main: "Workout", rescue: "Short workout", am: "Morning warm-up", pm: "Bedtime wind-down" };
const history_ = () => S.get("hist", []);

/* called once when a session ends */
function addHistory(entry) { S.set("hist", history_().concat(entry).slice(-500)); }

/* saved sessions, plus older workouts (and ones added by pass) that only have a short record */
function allSessions() {
  const list = history_(), known = new Set(list.filter(h => h.mode === "main" || h.mode === "rescue").map(h => h.d));
  const older = S.get("logs", []).filter(l => !known.has(l.d)).map(l => {
    const p = proofFor(l.d);
    return { d: l.d, mode: "main", title: p ? p.title : "Workout", min: l.min, sets: l.sets, planned: l.planned, counts: true, ex: [], cam: p ? p.ex : [] };
  });
  return list.concat(older).sort((a, b) => (b.d + (b.at || "")).localeCompare(a.d + (a.at || "")));
}

const amount = e => e.unit === "s" ? fmtSecs(e.amt) : e.amt + " reps";
/* total and best-in-one-session for each exercise */
function bests() {
  const all = {};
  history_().forEach(h => h.ex.forEach(e => {
    const b = all[e.n] || (all[e.n] = { n: e.n, unit: e.unit, total: 0, best: 0, times: 0 });
    b.total += e.amt; b.best = Math.max(b.best, e.amt); b.times++;
  }));
  return Object.values(all).sort((a, b) => b.times - a.times || b.total - a.total);
}

function sessionHtml(h, open) {
  const day = DAYS[parseYmd(h.d).getDay()], note = S.get("notes", {})[h.d], water = S.get("water", {})[h.d], sugar = (S.get("sugar", {})[h.d] || []).length;
  const fixes = {}; (h.cam || []).forEach(e => Object.keys(e.flags || {}).forEach(f => fixes[f] = (fixes[f] || 0) + e.flags[f]));
  const main = h.mode === "main" || h.mode === "rescue", age = dayDiff(h.d, tdy());
  return `<details data-h="${esc(h.d + (h.at || "") + h.mode)}" ${open ? "open" : ""}><summary>${day} ${h.d} · ${SESSION_NAMES[h.mode]}${h.counts ? " ✅" : " (not counted)"}</summary>
    <p><b>${esc(h.title)}</b><br><span class="mut">${h.at ? "Finished " + fmtTime(h.at) + " · " : ""}${h.min} min · ${h.video ? "moving for " + fmtSecs(h.video.moved) + " (video was " + h.video.target + " min)" : h.sets + " of " + h.planned + " sets"}</span></p>
    ${h.video ? "" : h.ex.length ? `<ul class="pl">${h.ex.map(e => `<li><b>${esc(e.n)}</b><span>${e.sets} ${e.sets == 1 ? "set" : "sets"} · ${amount(e)}${e.pace ? " · " + e.pace + " s a rep" : ""}</span></li>`).join("")}</ul>` : '<p class="mut">The list of exercises was not saved for this one.</p>'}
    ${h.cam && h.cam.length ? `<p><b>What the camera saw</b></p><ul class="pl">${proofLines(h.cam)}</ul>` : ""}
    ${Object.keys(fixes).length ? `<p><b>To improve:</b> ${Object.entries(fixes).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([f, n]) => esc(f) + " (" + n + ")").join(", ")}</p>` : ""}
    <p class="mut">That day: ${water || 0} cups of water · ${sugar} sugary item${sugar === 1 ? "" : "s"}${note ? " · Note: " + esc(note) : ""}</p>
    ${main && h.counts && age >= 0 && age <= 30 ? `<div class="row"><button class="alt sm" data-act="showpass" data-d="${h.d}">Show pass (QR and serial number)</button></div>` : ""}
  </details>`;
}

let HISTF = "all";
function renderHistory() {
  const openKeys = $$("#history details[open]").map(x => x.dataset.h);
  const list = allSessions().filter(h => HISTF === "all" || (HISTF === "main" ? h.mode === "main" || h.mode === "rescue" : h.mode === HISTF));
  const chip = (v, t) => `<button data-act="histf" data-f="${v}" class="${v === HISTF ? "on" : ""}">${t}</button>`, top = bests().slice(0, 12);
  $("#history").innerHTML = `<h2>My workout diary</h2>
  <div class="chips">${chip("all", "All")}${chip("main", "Workouts")}${chip("am", "Morning")}${chip("pm", "Bedtime")}</div>
  <div class="card">${list.map(h => sessionHtml(h, openKeys.includes(h.d + (h.at || "") + h.mode))).join("") || '<p class="mut">Nothing here yet. Finish a session and it appears.</p>'}</div>
  <div class="card"><h3>Your best exercises</h3>${top.length ? `<table class="tbl"><tr><td><b>Exercise</b></td><td><b>Best session</b></td><td><b>All together</b></td></tr>${top.map(b => `<tr><td>${esc(b.n)}</td><td>${amount({ unit: b.unit, amt: b.best })}</td><td>${amount({ unit: b.unit, amt: b.total })}</td></tr>`).join("")}</table>` : '<p class="mut">These fill up as you train.</p>'}</div>
  ${passCard()}`;
}
document.addEventListener("click", e => {
  const a = e.target.closest('[data-act="histf"]'); if (a) { HISTF = a.dataset.f; renderHistory(); }
});