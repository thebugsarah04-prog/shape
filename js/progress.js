/* ==========================================================================
   progress.js  -  weeks, weight, measurements, photos, achievements, calendar, weekly report.
   ========================================================================== */
"use strict";

let CAL_OFF = 0;

/* ---------- badges ---------- */
const BADGES = [
  { n: "First workout",       d: "Finish your first workout.",            ok: () => done().length >= 1 },
  { n: "1 week down",         d: "5 workouts inside one week.",           ok: () => info().weeksWon >= 1 },
  { n: "1 month strong",      d: "4 winning weeks.",                      ok: () => info().weeksWon >= 4 },
  { n: "3 months: test drive", d: "12 winning weeks.",                    ok: () => info().weeksWon >= 12 },
  { n: "10 workouts",         d: "Complete 10 workouts.",                 ok: () => done().length >= 10 },
  { n: "25 workouts",         d: "Complete 25 workouts.",                 ok: () => done().length >= 25 },
  { n: "50 workouts",         d: "Complete 50 workouts.",                 ok: () => done().length >= 50 },
  { n: "100 workouts",        d: "Complete 100 workouts.",                ok: () => done().length >= 100 },
  { n: "10 in a row",         d: "Streak of 10.",                         ok: () => info().streak >= 10 },
  { n: "30 in a row",         d: "Streak of 30.",                         ok: () => info().streak >= 30 },
  { n: "Early bird",          d: "10 morning warm-ups.",                  ok: () => S.get("am", []).length >= 10 },
  { n: "Good night",          d: "10 bedtime sessions.",                  ok: () => S.get("pm", []).length >= 10 },
  { n: "Showed up anyway",    d: "Trained on a Light day.",               ok: () => S.get("logs", []).some(l => l.adj === "l") },
  { n: "Level up",            d: "Reach stage 2.",                        ok: () => stageState().i >= 2 },
  { n: "Water habit",         d: "Hit your water goal on 7 days.",        ok: () => Object.values(S.get("water", {})).filter(c => c >= waterGoal()).length >= 7 },
  { n: "Sugar control",       d: "Stay inside your limit for a week.",    ok: () => dayDiff(startDate(), tdy()) >= 7 && Object.keys(S.get("sugar", {})).length > 0 && sugarWeek(1) <= sugarLimit() },
  { n: "Picture proof",       d: "Add a progress photo.",                 ok: () => !!S.get("photoN", 0) },
  { n: "Honest logger",       d: "Log your weight 4 times.",              ok: () => S.get("w", []).length >= 4 },
  { n: "100 squats",          d: "100 squat reps, all sessions together.",  ok: () => repsOf(/Squat/) >= 100 },
  { n: "500 squats",          d: "500 squat reps.",                        ok: () => repsOf(/Squat/) >= 500 },
  { n: "1000 squats",         d: "1,000 squat reps.",                      ok: () => repsOf(/Squat/) >= 1000 },
  { n: "100 lunges",          d: "100 lunge reps.",                        ok: () => repsOf(/Lunge/) >= 100 },
  { n: "100 bridges",         d: "100 bridge or hip thrust reps.",         ok: () => repsOf(/Bridge|Thrust/) >= 100 },
  { n: "200 ab reps",         d: "200 reps of stomach exercises.",         ok: () => repsOf(null, "C") >= 200 },
  { n: "200 arm reps",        d: "200 reps of arm exercises.",             ok: () => repsOf(null, "A") >= 200 },
  { n: "Morning starter",     d: "Your first morning warm-up.",            ok: () => S.get("am", []).length >= 1 },
  { n: "First bedtime",       d: "Your first bedtime session.",            ok: () => S.get("pm", []).length >= 1 }
];

/* reps from your workout diary, by name or by muscle, optionally only the last few days */
function repsOf(name, muscle, days) {
  return history_().filter(h => !days || dayDiff(h.d, tdy()) < days).reduce((a, h) => a + h.ex.reduce((b, e) =>
    b + (e.unit !== "s" && (!name || name.test(e.n)) && (!muscle || (EX[e.n] && EX[e.n].t === muscle)) ? e.amt : 0), 0), 0);
}
function setsOf(muscles) {
  return history_().filter(h => dayDiff(h.d, tdy()) < 7).reduce((a, h) => a + h.ex.reduce((b, e) => b + (EX[e.n] && muscles.includes(EX[e.n].t) ? e.sets : 0), 0), 0);
}
const lastDays = key => S.get(key, []).filter(d => dayDiff(d, tdy()) < 7).length;
/* KEEP-IT achievements: counted over the last 7 days, so they are only yours while you keep going. [name, what, goal, how much you have] */
const LIVE = [
  ["Thigh power", "thigh sets", 6, () => setsOf(["T"])],
  ["Glute power", "glute sets", 6, () => setsOf(["G"])],
  ["Stomach of steel", "stomach sets", 6, () => setsOf(["C"])],
  ["Toned arms", "arm and upper-body sets", 6, () => setsOf(["A", "U"])],
  ["Squat queen", "squat reps", 60, () => repsOf(/Squat/, null, 7)],
  ["Morning glow", "morning warm-ups", 3, () => lastDays("am")],
  ["Sweet dreams", "bedtime sessions", 3, () => lastDays("pm")],
  ["Water keeper", "days at your water goal", 4, () => Object.entries(S.get("water", {})).filter(([d, c]) => dayDiff(d, tdy()) < 7 && c >= waterGoal()).length]
];
function liveCard() {
  return `<div class="card"><h3>Keep-it achievements</h3><p class="mut">Counted over the last 7 days. Stop doing it and you lose it.</p><div class="badges">${LIVE.map(([n, what, goal, have]) => {
    const h = have(), on = h >= goal;
    return `<div class="bd ${on ? "on" : ""}"><b>${on ? "🔥 " : ""}${n}</b><span>${Math.min(h, goal)} of ${goal} ${what}</span><span>${on ? "Yours. Keep it up." : "Not yours yet."}</span></div>`;
  }).join("")}</div></div>`;
}
const done = () => S.get("done", []);
/* A badge stays yours once earned. */
function checkBadges(announce) {
  const have = S.get("won", []), fresh = BADGES.filter(b => !have.includes(b.n) && b.ok()).map(b => b.n);
  if (fresh.length) { S.set("won", have.concat(fresh)); if (announce) toast("New achievement: " + fresh[0]); }
}
/* every finished week, newest first */
function weeksHtml() {
  const i = info(), rows = [];
  for (let w = i.week; w >= 0 && rows.length < 12; w--) {
    const n = i.counts[w] || 0;
    rows.push(`<tr><td>Week ${w + 1}</td><td>${n} of ${TARGET}</td><td>${n >= TARGET ? "🏆 won" : w === i.week ? "in progress" : "😞 missed"}</td></tr>`);
  }
  return `<table class="tbl">${rows.join("")}</table>`;
}

/* ---------- charts and numbers ---------- */
function weightChart(w, target) {
  if (w.length < 2) return `<p class="mut">Log at least two weigh-ins to see your chart.</p>`;
  const W = 320, H = 150, P = 28, pts = w.slice(-24), ys = pts.map(p => p.k).concat(target != null ? [target] : []);
  const lo = Math.min(...ys) - 1, hi = Math.max(...ys) + 1, X = i => P + i * (W - P * 1.5) / (pts.length - 1), Y = v => H - 20 - (v - lo) / (hi - lo) * (H - 40);
  const line = pts.map((p, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.k).toFixed(1)).join(" ");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Weight chart">
    ${target != null ? `<line x1="${P}" x2="${W - 8}" y1="${Y(target)}" y2="${Y(target)}" class="tgt"/><text x="${W - 8}" y="${Y(target) - 4}" text-anchor="end" class="ct">goal ${target}</text>` : ""}
    <path d="${line}" class="ln"/>${pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.k)}" r="3.5" class="pt"/>`).join("")}
    <text x="${P}" y="${H - 4}" class="ct">${pts[0].d.slice(5)}</text><text x="${W - 8}" y="${H - 4}" text-anchor="end" class="ct">${pts[pts.length - 1].d.slice(5)}</text>
    <text x="2" y="${Y(pts[0].k) - 6}" class="ct">${pts[0].k}</text><text x="${W - 8}" y="${Y(pts[pts.length - 1].k) - 8}" text-anchor="end" class="ct">${pts[pts.length - 1].k}</text></svg>`;
}
function etaText() {
  const w = S.get("w", []), g = goal(); if (w.length < 2 || g.target == null) return "";
  const last = w[w.length - 1], first = w.filter(x => (parseYmd(last.d) - parseYmd(x.d)) / 864e5 <= 28)[0];
  const days = (parseYmd(last.d) - parseYmd(first.d)) / 864e5; if (days < 7) return "Keep logging each week to see your pace.";
  const rate = (last.k - first.k) / days * 7, left = g.target - last.k;
  if (Math.abs(left) < .1) return "You are at your goal weight.";
  if (rate * left <= 0) return `Your pace is ${rate.toFixed(2)} kg a week. Stay patient: sleep, protein and steady portions move the scale.`;
  const wk = Math.ceil(left / rate);
  return `At ${Math.abs(rate).toFixed(2)} kg a week you reach ${g.target} kg in about ${wk} week${wk === 1 ? "" : "s"}.`;
}
function bmiNote() {
  const g = goal(); if (!g.height || g.target == null) return "";
  const h = g.height / 100, b = g.target / (h * h);
  return `<p class="mut">Goal weight ${g.target} kg at ${g.height} cm is a BMI of ${b.toFixed(1)}. ${b < 18.5 ? "That is under the healthy range, so please check this goal with a doctor or dietitian." : b > 25 ? "That is above the usual healthy range, a good first stop on the way." : "That sits inside the usual healthy range (18.5 to 25)."}</p>`;
}

/* ---------- calendar ---------- */
function calendarHtml() {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + CAL_OFF);
  const y = base.getFullYear(), m = base.getMonth(), first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), did = new Set(done()), sd = startDate();
  let cells = ["S", "M", "T", "W", "T", "F", "S"].map(c => `<div class="cl h">${c}</div>`).join("") + '<div class="cl"></div>'.repeat(first);
  for (let d = 1; d <= n; d++) {
    const dt = new Date(y, m, d), k = ymd(dt), cls = did.has(k) ? "dn" : isTrainDay(dt.getDay()) && k >= sd && k < tdy() ? "ms" : isTrainDay(dt.getDay()) && k >= tdy() ? "sc" : "";
    cells += `<div class="cl ${cls} ${k === tdy() ? "td" : ""}" title="${k}">${d}</div>`;
  }
  return `<div class="row between"><button class="alt sm" data-act="calprev" aria-label="Previous month">‹</button><b>${base.toLocaleString("en", { month: "long", year: "numeric" })}</b><button class="alt sm" data-act="calnext" aria-label="Next month">›</button></div>
  <div class="cal">${cells}</div><p class="mut">Filled = workout done. Outlined = planned. Dotted = missed.</p>`;
}

/* ---------- weekly report ---------- */
function weeklyReport() {
  const i = info(), first = parseYmd(sundayOf(tdy())), from = ymd(first), to = ymd(addDays(first, 6));
  const logs = S.get("logs", []).filter(l => l.d >= from && l.d <= to), min = logs.reduce((a, l) => a + (l.min || 0), 0);
  const count = key => S.get(key, []).filter(d => d >= from && d <= to).length;
  const wt = S.get("w", []).slice(-1)[0], inWeek = d => d >= from && d <= to;
  const sessions = allSessions().filter(h => inWeek(h.d)).reverse(), saved = history_().filter(h => inWeek(h.d));
  const total = {}; saved.forEach(h => h.ex.forEach(e => { if (e.unit !== "s") total[e.n] = (total[e.n] || 0) + e.amt; }));
  const top = Object.entries(total).sort((a, b) => b[1] - a[1]), reps = top.reduce((a, x) => a + x[1], 0);
  const muscles = ["T", "G", "C", "A", "U"].map(m => TAGS[m] + " " + saved.reduce((a, h) => a + h.ex.reduce((b, e) => b + (EX[e.n] && EX[e.n].t === m ? e.sets : 0), 0), 0));
  const cam = {}; saved.forEach(h => (h.cam || []).forEach(e => Object.keys(e.flags || {}).forEach(f => cam[f] = (cam[f] || 0) + e.flags[f])));
  const fix = Object.entries(cam).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const lastFrom = ymd(addDays(first, -7)), lastMin = S.get("logs", []).filter(l => l.d >= lastFrom && l.d < from).reduce((a, l) => a + (l.min || 0), 0);
  const lastWorkouts = done().filter(d => d >= lastFrom && d < from).length;
  const water = Object.entries(S.get("water", {})).filter(([d]) => inWeek(d)), allMin = sessions.reduce((a, h) => a + h.min, 0);
  return [`${NAME}'s week ${i.week + 1} (${from} to ${to})`, "",
    `Workouts: ${i.inWeek} of ${TARGET} (last week ${lastWorkouts})`, `Workout time: ${min} min (last week ${lastMin})`, `All sessions together: ${allMin} min`,
    `Sets finished: ${logs.reduce((a, l) => a + (l.sets || 0), 0)}`, `Reps done: ${reps}`, `Morning warm-ups: ${count("am")} · Bedtime: ${count("pm")}`, "",
    "Day by day:", ...(sessions.length ? sessions.map(h => `  ${DAYS[parseYmd(h.d).getDay()].slice(0, 3)}: ${SESSION_NAMES[h.mode]}, ${h.min} min, ${h.sets} of ${h.planned} sets`) : ["  nothing yet"]), "",
    "Sets by body part: " + muscles.join(", "), "Most done: " + (top.slice(0, 3).map(([n, v]) => n + " " + v).join(", ") || "nothing yet"),
    "To improve: " + (fix.map(([f, n]) => f + " (" + n + ")").join(", ") || "no camera notes yet"), "",
    `Water: ${water.reduce((a, [, c]) => a + c, 0)} cups`, `Sugar: ${sugarWeek(0)} of ${sugarLimit()}`, `Streak: ${i.streak}`, wt ? `Weight: ${wt.k} kg` : "Weight: not logged", `Stage: ${STAGES[stageNo() - 1].n}`].join("\n");
}

/* ---------- photos (IndexedDB, on this device only) ---------- */
const AREAS = ["Stomach", "Arms", "Glutes", "Thighs", "Chest", "Back", "Full body"];
const DB = new Promise((res, rej) => { try { const q = indexedDB.open("shape", 1); q.onupgradeneeded = () => q.result.createObjectStore("p", { keyPath: "id", autoIncrement: true }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); } catch (e) { rej(e); } });
DB.catch(() => {});
const tx = async (m, f) => { const d = await DB; return new Promise((res, rej) => { const t = d.transaction("p", m), r = f(t.objectStore("p")); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); };
const shrink = f => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => { const i = new Image(); i.onload = () => { const k = Math.min(1, 900 / Math.max(i.width, i.height)), c = document.createElement("canvas"); c.width = i.width * k; c.height = i.height * k; c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", .75)); }; i.onerror = rej; i.src = fr.result; }; fr.onerror = rej; fr.readAsDataURL(f); });
async function renderPhotos() {
  let all = [], ok = 1; try { all = await tx("readonly", s => s.getAll()); } catch (e) { ok = 0; }
  const a = S.get("pa", "Stomach"), L = all.filter(p => (p.pid || PID) === PID && p.area === a).sort((x, y) => x.at - y.at), f = L[0], l = L[L.length - 1], d = p => ymd(new Date(p.at));
  const o = $("#pho"); if (o) o.remove();
  const el = document.createElement("div"); el.id = "pho"; el.className = "card";
  el.innerHTML = `<h3>Progress photos</h3><p class="mut">Photos stay on this device, inside your browser. They are never uploaded. Clearing your browser data deletes them.</p>${ok ? "" : '<p class="mut">Photo storage is not available in this view. Open the page as a file in Chrome.</p>'}
  <div class="chips">${AREAS.map(x => `<button data-a="${x}" class="${x === a ? "on" : ""}">${x}</button>`).join("")}</div>
  <div class="row"><button class="b" id="pb">Add ${a.toLowerCase()} photo</button><input id="pf" type="file" accept="image/*" hidden></div>
  ${L.length > 1 ? `<h3>First vs latest</h3><div class="cmp"><figure><img src="${f.data}" alt="First ${a} photo"><figcaption>${d(f)}</figcaption></figure><figure><img src="${l.data}" alt="Latest ${a} photo"><figcaption>${d(l)}</figcaption></figure></div>` : ""}
  <div class="pg" style="margin-top:12px">${L.map(p => `<figure><img src="${p.data}" alt="${a} photo ${d(p)}"><figcaption>${d(p)}</figcaption><button data-x="${p.id}" aria-label="Delete photo">×</button></figure>`).join("") || '<p class="mut">No photos yet. Take one every 2 weeks, same spot, same light, same pose.</p>'}</div>`;
  $("#progress").appendChild(el);
  el.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { S.set("pa", b.dataset.a); renderPhotos(); });
  $("#pb").onclick = () => $("#pf").click();
  $("#pf").onchange = async e => { const fl = e.target.files[0]; if (!fl) return; try { const data = await shrink(fl); await tx("readwrite", s => s.add({ pid: PID, area: a, at: Date.now(), data })); S.set("photoN", (S.get("photoN", 0)) + 1); checkBadges(true); renderPhotos(); } catch (x) { alert("Could not save that photo."); } };
  el.querySelectorAll("[data-x]").forEach(b => b.onclick = async () => { if (confirm("Delete this photo?")) { await tx("readwrite", s => s.delete(+b.dataset.x)); renderPhotos(); } });
}

/* ---------- the Progress screen ---------- */
const MEAS = [["waist", "Waist"], ["hips", "Hips"], ["chest", "Chest"], ["arm", "Arm"], ["thigh", "Thigh"]];
function renderProgress() {
  const w = S.get("w", []), { cur, pct, g } = weightProgress(), meas = S.get("meas", []), earned = S.get("won", []), i = info();
  const mFirst = meas[0], mLast = meas[meas.length - 1];
  $("#sub").textContent = `${i.inWeek} of ${TARGET} this week · streak ${i.streak}`;
  $("#progress").innerHTML = `<h2>Progress</h2>
  <div class="stats"><div><big>${i.streak}</big>streak</div><div><big>${done().length}</big>workouts</div><div><big>${i.weeksWon}</big>weeks won</div></div>
  <div class="card"><h3>Weeks</h3>${weeksHtml()}</div>
  <div class="card"><h3>Weight</h3><p><b>${cur} kg</b> now, goal ${g.target} kg (started ${g.start})</p>
    ${pct != null ? `<div class="bar"><i style="width:${pct * 100}%"></i></div>` : ""}${weightChart(w, g.target)}
    <div class="row"><input id="wk" type="number" step="0.1" placeholder="Today’s weight (kg)" aria-label="Weight in kg" class="fld"><button class="b" id="ws">Log</button></div>
    <p class="mut">${etaText()}</p>${bmiNote()}
    <p class="mut">Weigh once a week, in the morning before food. Toning can change your shape before the scale moves.</p></div>
  <div class="card"><h3>Measurements (cm)</h3>
    <div class="row">${MEAS.map(([k, n]) => `<label class="grow">${n}<input type="number" step="0.1" id="m_${k}" value="${mLast && mLast[k] ? mLast[k] : ""}"></label>`).join("")}</div>
    <div class="row"><button class="b" id="msave">Save today’s measurements</button></div>
    ${mFirst && meas.length > 1 ? `<table class="tbl">${MEAS.filter(([k]) => mFirst[k] && mLast[k]).map(([k, n]) => { const df = mLast[k] - mFirst[k]; return `<tr><td>${n}</td><td>${mFirst[k]} → ${mLast[k]}</td><td>${df > 0 ? "+" : ""}${df.toFixed(1)} cm</td></tr>`; }).join("")}</table>` : '<p class="mut">Use a tape every 2 to 4 weeks, same time of day. This is far more accurate than any camera estimate.</p>'}</div>
  ${liveCard()}
  <div class="card"><h3>Achievements (${earned.length} of ${BADGES.length})</h3><div class="badges">${BADGES.map(b => `<div class="bd ${earned.includes(b.n) ? "on" : ""}"><b>${earned.includes(b.n) ? "🏅 " : ""}${esc(b.n)}</b><span>${esc(b.d)}</span></div>`).join("")}</div></div>
  <div class="card" id="proofc"></div>
  <div class="card"><h3>Calendar</h3>${calendarHtml()}</div>
  <div class="card"><h3>Weekly report</h3><pre class="rep" id="rep">${esc(weeklyReport())}</pre><div class="row"><button class="alt sm" data-act="repcopy">Copy</button><button class="alt sm" data-act="repshare">Share</button></div></div>`;
  $("#ws").onclick = () => { const k = parseFloat($("#wk").value); if (!k) return; const a = S.get("w", []).filter(x => x.d !== tdy()); a.push({ d: tdy(), k }); S.set("w", a); checkBadges(true); renderProgress(); };
  $("#msave").onclick = () => { const row = { d: tdy() }; MEAS.forEach(([k]) => { const v = parseFloat($("#m_" + k).value); if (v) row[k] = v; }); if (Object.keys(row).length < 2) return; S.set("meas", meas.filter(x => x.d !== tdy()).concat(row)); toast("Measurements saved"); renderProgress(); };
  renderProof(); renderPhotos();
}

document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]"); if (!a) return;
  if (a.dataset.act === "calprev") { CAL_OFF--; renderProgress(); }
  else if (a.dataset.act === "calnext") { CAL_OFF++; renderProgress(); }
  else if (a.dataset.act === "repcopy") { try { navigator.clipboard.writeText($("#rep").textContent); toast("Report copied"); } catch (x) { toast("Copy is not available here"); } }
  else if (a.dataset.act === "repshare") { try { navigator.share({ text: $("#rep").textContent }); } catch (x) { toast("Sharing is not available here. Use Copy."); } }
});