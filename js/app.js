/* ==========================================================================
   app.js  -  navigation, More screen (settings, notifications, backup), start-up.  Loaded last.
   ========================================================================== */
"use strict";

const TABS = ["today", "plan", "coach", "habits", "lib", "progress", "more"];
let curTab = "today", installEvt = null, pushSecret = "";

function showTab(t) {
  curTab = t;
  TABS.forEach(x => $("#" + x).hidden = x !== t);
  $$("nav button").forEach(b => { b.classList.toggle("on", b.dataset.t === t); b.setAttribute("aria-current", b.dataset.t === t ? "page" : "false"); });
  if (t !== "coach") coachStopAll();
  window.scrollTo(0, 0);
}
function renderAll() {
  checkBadges(false); renderToday(); appendTodayExtras(); renderPlan(); renderCoach(); renderHabits(); renderLib(); renderProgress(); renderMore(); saveState();
}

/* ---------- More ---------- */
function renderMore() {
  const g = goal(), theme = G.get("theme", "dark"), eq = G.get("eq", { D: true, C: true, W: true, P: false });
  $("#more").innerHTML = `<h2>More</h2>
  <div class="card"><h3>Phone notifications</h3>
    <p class="mut">Morning, workout and bedtime reminders, even when the app is closed. Set this up on your phone, after the app is on GitHub (steps are in README.txt).</p>
    <div class="row"><button class="b" id="push">Set up phone alerts</button><button class="alt" id="test">Send a test now</button></div>
    <div ${pushSecret ? "" : "hidden"}><label>Your secret. In GitHub add it as SHAPE_PUSH. Do not share it.<textarea id="sec" rows="4" readonly>${esc(pushSecret)}</textarea></label><button class="alt sm" id="copysec">Copy secret</button></div>
    <div class="row"><button class="alt sm" id="ics">Backup plan: add workouts to phone calendar</button></div></div>
  <div class="card"><h3>Link my phone and laptop</h3><p class="mut">Type the same secret word on both. It signs your workout passes, so only real ones are accepted.</p>
    <label>Secret word<input type="text" id="pairw" autocomplete="off" value="${esc(G.get("pair", ""))}" placeholder="6 letters or more"></label></div>
  <div class="card"><h3>What you have at home</h3>${[["D", "Water bottles, backpack or dumbbells"], ["C", "Sturdy chair or step"], ["W", "Free wall"], ["P", "Pull-up bar"]].map(([k, n]) => `<label class="rl"><input type="checkbox" data-eq="${k}" ${eq[k] ? "checked" : ""}> ${n}</label>`).join("")}</div>
  <div class="card"><h3>Goals</h3>
    <div class="row"><label class="grow">Start weight (kg)<input type="number" step="0.1" data-g="gs" value="${g.start ?? ""}"></label><label class="grow">Goal weight (kg)<input type="number" step="0.1" data-g="gt" value="${g.target ?? ""}"></label><label class="grow">Height (cm)<input type="number" data-g="ht" value="${g.height ?? ""}"></label></div>
    <label>Programme start date (your week is 7 days from here)<input type="date" data-g="sd" value="${startDate()}"></label></div>
  <div class="card"><h3>Camera</h3><label>Camera engine<select data-s="engine"><option value="best" ${G.get("engine", "best") === "best" ? "selected" : ""}>Best accuracy</option><option value="lite" ${G.get("engine", "best") === "lite" ? "selected" : ""}>Same as before (faster)</option></select></label><p class="mut">If the camera feels slow or the skeleton jumps about, pick "Same as before".</p></div>
  <div class="card"><h3>Break time</h3><div class="row">${[["rest", "Between sets"], ["restEx", "Between exercises"]].map(([k, n]) => `<label class="grow">${n}<select data-s="${k}">${[0, 15, 30, 45, 60, 90, 120].map(v => `<option value="${v}" ${+G.get(k, 0) === v ? "selected" : ""}>${v ? v + " seconds" : "Automatic"}</option>`).join("")}</select></label>`).join("")}</div><p class="mut">During a break you can also tap +15 s or Skip rest.</p></div>
  <div class="card"><h3>Home screen widget</h3><label class="rl"><input type="checkbox" data-s="widget" ${G.get("widget", false) ? "checked" : ""}> I installed the Shape widget on this phone</label><div class="row"><button class="b" id="wsync">Update my widget now</button></div><p class="mut">The widget also updates when you close a finished workout.</p></div>
  <div class="card"><h3>Workout settings</h3>
    <label class="rl"><input type="checkbox" data-s="voice" ${G.get("voice", true) ? "checked" : ""}> Voice counting and prompts</label>
    <label class="rl"><input type="checkbox" data-s="beep" ${G.get("beep", true) ? "checked" : ""}> Beeps</label>
    <label class="rl"><input type="checkbox" data-s="wake" ${G.get("wake", true) ? "checked" : ""}> Keep the screen on during a workout</label>
    <div class="row"><label class="grow">Theme<select data-s="theme"><option value="dark" ${theme === "dark" ? "selected" : ""}>Dark</option><option value="light" ${theme === "light" ? "selected" : ""}>Light</option></select></label>
    <label class="grow">Text size<select data-s="fs">${[[.9, "Small"], [1, "Normal"], [1.15, "Large"], [1.3, "Extra large"]].map(([v, n]) => `<option value="${v}" ${+G.get("fs", 1) === v ? "selected" : ""}>${n}</option>`).join("")}</select></label></div></div>
  <div class="card"><h3>Backup</h3><p class="mut">Your data lives only on this device. Phone and laptop do not sync: to move it, back up on one and restore on the other.</p><div class="row"><button class="b sm" id="bk">Backup</button><label class="alt sm filebtn">Restore<input type="file" id="rs" accept=".json,application/json" hidden></label><button class="alt sm" id="csv">CSV for Excel</button></div></div>
  <div class="card"><h3>About</h3><p class="mut">Shape ${APP_VERSION}. Updates arrive by themselves when you open the app with internet.</p>
    <div class="row"><button class="alt sm" id="pasum">Copy summary for your PA</button><button class="alt sm" id="upd">Check for update</button></div></div>
  <div class="card" id="inst" ${installEvt ? "" : "hidden"}><h3>Install as an app</h3><button class="b" id="instb">Install Shape</button></div>
  <div class="card"><h3>Reset</h3><button class="alt" id="rst">Erase my data</button></div>`;
  bindMore();
}
function bindMore() {
  $$("[data-eq]").forEach(i => i.onchange = () => { const eq = G.get("eq", { D: true, C: true, W: true, P: false }); eq[i.dataset.eq] = i.checked; G.set("eq", eq); renderAll(); });
  $$("[data-g]").forEach(i => i.onchange = () => {
    const k = i.dataset.g;
    if (k === "needproof") S.set(k, i.checked);
    else if (k === "sd") { S.set("sd", i.value || tdy()); S.set("reviewed", -1); }
    else S.set(k, i.value === "" ? null : +i.value);
    renderAll();
  });
  $$("[data-s]").forEach(i => i.onchange = () => {
    const k = i.dataset.s, v = i.type === "checkbox" ? i.checked : ["fs", "rest", "restEx"].includes(k) ? +i.value : i.value;
    G.set(k, v); applyLook(); if (k === "rest") renderAll();
  });
  $("#pairw").onchange = e => { const v = e.target.value.trim(); if (v.length < 6) return toast("Use 6 letters or more."); G.set("pair", v); toast("Secret word saved"); };
  $("#wsync").onclick = () => { G.set("widget", true); syncWidget(); renderMore(); };
  $("#push").onclick = async () => { try { pushSecret = await setupPhoneAlerts(); renderMore(); toast("Now add the secret in GitHub."); } catch (e) { alert(e.message); } };
  $("#test").onclick = async () => { try { if (await Notification.requestPermission() !== "granted") return toast("Notifications are blocked."); const [f, m] = mood(info()); notify(f + " Shape test", m); } catch (e) { toast("Notifications are not available here."); } };
  const cs = $("#copysec"); if (cs) cs.onclick = () => { navigator.clipboard.writeText(pushSecret).then(() => toast("Copied")).catch(() => { $("#sec").select(); }); };
  $("#ics").onclick = () => { download("shape-week.ics", buildIcs(), "text/calendar"); toast("Calendar file downloaded"); };
  $("#pasum").onclick = () => { try { navigator.clipboard.writeText(JSON.stringify(ShapeAPI.snapshot(), null, 2)); toast("Summary copied"); } catch (e) { toast("Copy is not available here"); } };
  $("#upd").onclick = () => checkForUpdate();
  $("#bk").onclick = () => { G.set("lastbk", Date.now()); const o = {}; LS.keys().filter(k => k !== "shape.g.push").forEach(k => o[k] = localStorage.getItem(k)); download("shape-backup-" + tdy() + ".json", JSON.stringify(o), "application/json"); };
  $("#rs").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const o = JSON.parse(await f.text()); Object.keys(o).filter(k => k.startsWith("shape.") && !k.startsWith("shape.partner.") && k !== "shape.g.push").forEach(k => localStorage.setItem(k, o[k])); applyLook(); renderAll(); toast("Backup restored"); }
    catch (x) { alert("That file is not a Shape backup."); }
  };
  $("#csv").onclick = () => download("shape-progress.csv", buildCsv(), "text/csv");
  $("#rst").onclick = () => { if (confirm("Erase all your saved data on this device? This cannot be undone.")) { LS.keys().filter(k => k.startsWith("shape." + PID + ".")).forEach(k => LS.del(k)); renderAll(); } };
  const ib = $("#instb"); if (ib) ib.onclick = async () => { installEvt.prompt(); installEvt = null; $("#inst").hidden = true; };
}

/* ---------- calendar file (.ics): weekly events with an alarm ---------- */
function buildIcs() {
  const by = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"], stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Shape//Workout plan//EN", "CALSCALE:GREGORIAN"];
  [0, 1, 2, 3, 4, 5, 6].filter(isTrainDay).forEach(dow => {
    let d = new Date(); while (d.getDay() !== dow) d = addDays(d, 1);
    L.push("BEGIN:VEVENT", "UID:shape-" + dow + "@shape.local", "DTSTAMP:" + stamp, "DTSTART:" + ymd(d).replace(/-/g, "") + "T" + dayTime(dow).replace(":", "") + "00", "DURATION:PT35M", "RRULE:FREQ=WEEKLY;BYDAY=" + by[dow],
      "SUMMARY:Workout: " + planTitle(planId(dow)).replace(/[,;]/g, " "), "BEGIN:VALARM", "TRIGGER:-PT10M", "ACTION:DISPLAY", "DESCRIPTION:Workout time", "END:VALARM", "END:VEVENT");
  });
  L.push("END:VCALENDAR"); return L.join("\r\n");
}

function buildCsv() {
  const w = S.get("w", []), me = S.get("meas", []), dn = new Set(S.get("done", [])), wa = S.get("water", {}), su = S.get("sugar", {}), sp = S.get("sp", {}), sl = S.get("sleep", {}), nt = S.get("notes", {});
  const dates = new Set([...w.map(x => x.d), ...me.map(x => x.d), ...dn, ...Object.keys(wa), ...Object.keys(su), ...Object.keys(sp), ...Object.keys(sl), ...Object.keys(nt)]);
  const q = v => v == null ? "" : '"' + String(v).replace(/"/g, '""') + '"';
  const rows = ["date,weight_kg,waist_cm,hips_cm,chest_cm,arm_cm,thigh_cm,workout_done,water_cups,sugar_items,steps,sleep_h,notes"];
  [...dates].sort().forEach(d => {
    const ww = w.find(x => x.d === d), m = me.find(x => x.d === d) || {};
    rows.push([d, ww ? ww.k : "", m.waist || "", m.hips || "", m.chest || "", m.arm || "", m.thigh || "", dn.has(d) ? "yes" : "", wa[d] ?? "", su[d] ? su[d].length : "", sp[d] ?? "", sl[d] ? sl[d].h : "", nt[d] || ""].map(q).join(","));
  });
  return rows.join("\n");
}

/* ---------- look and start-up ---------- */
function applyLook() {
  document.documentElement.dataset.theme = G.get("theme", "dark");
  document.documentElement.style.setProperty("--fs", G.get("fs", 1));
}
document.addEventListener("click", e => { const t = e.target.closest("nav [data-t]"); if (t) showTab(t.dataset.t); });
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; const c = $("#inst"); if (c) c.hidden = false; });
/* Coming back to the app on a new day redraws it. */
let shownDay = tdy();
document.addEventListener("visibilitychange", () => { if (!document.hidden && tdy() !== shownDay && $("#run").hidden) { shownDay = tdy(); advanceStage(); renderAll(); reviewLastWeek(); } });

applyLook(); startDate(); stageState(); advanceStage(); renderCoach(); setMode("g"); renderAll(); showTab("today"); reviewLastWeek();
/* Shortcuts from a long press on the app icon */
const go = new URLSearchParams(location.search).get("go");
if (["main", "am", "pm"].includes(go)) { history.replaceState(null, "", location.pathname); startRun(go); }   /* a refresh must not start it twice */
/* Offline copy and automatic updates. A new version reloads the page, but never in the middle of a workout. */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  let hadWorker = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then(r => r.update().catch(() => {})).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!hadWorker) { hadWorker = true; return; } if (typeof Update !== "undefined" && Update.installing) return; if ($("#run").hidden) location.reload(); else window.RELOAD_LATER = true; });
}