/* ==========================================================================
   workout.js  -  Today, Plan and Library screens.
   ========================================================================== */
"use strict";

/* ---------- one exercise row (used by Today, Plan and Library) ---------- */
function exRow(n, ctx) {
  ctx = ctx || {};
  const x = EX[n], o = ctx.orig || n;
  const right = ctx.kind ? rxText(rx(n, ctx.kind, ctx.adj)) : (x.unit === "s" ? fmtSecs(x.amt) : x.amt + " reps") + (x.each ? " each" : "");
  let swap = "";
  if (ctx.dow != null) {
    const alts = Object.keys(EX).filter(k => EX[k].t === EX[o].t && EX[k].u <= stageNo() && ownsEq(EX[k].eq) && !isHard(k));
    if (!alts.includes(o)) alts.unshift(o);
    swap = `<label>Swap this exercise<select data-act="swap" data-d="${planId(ctx.dow) || 4}" data-o="${esc(o)}">${alts.map(k => `<option ${k === n ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></label>`;
  }
  const wt = x.eq === "D" ? `<label>Weight used (kg)<input type="number" step="0.5" min="0" data-act="wt" data-n="${esc(n)}" value="${S.get("wts", {})[n] || ""}" placeholder="optional"></label>` : "";
  return `<li data-ex="${esc(n)}" data-kind="${ctx.kind || ""}" data-adj="${ctx.adj || ""}"><button class="ex" data-act="tog" aria-expanded="false"><b>${esc(n)}</b><span>${right}</span></button>
  <div class="tip" hidden><div class="demo"><canvas width="320" height="220" aria-label="Demonstration of ${esc(n)}"></canvas>${howTo(n) === x.tip ? "" : `<p>${esc(howTo(n))}</p>`}</div><p>${esc(x.tip)}</p><p class="mut">${isHard(n) ? "Saved for later (Advanced)" : LEVELS[levelOf(x.u)]} · ${TAGS[x.t]} · Needs: ${EQUIP[x.eq]} · ${formKind(n) === "reps" ? "📷 counts reps and checks depth" : formKind(n) === "move" ? "📷 counts your movement" : "📷 checks your position"}</p>
  <div class="row"><a class="lnk" href="${esc(ytLink(n))}" target="_blank" rel="noopener">▶ Watch on YouTube</a><button class="alt sm" data-act="coach" data-n="${esc(n)}">Open in Coach</button><button class="alt sm" data-act="hard" data-n="${esc(n)}">${isHard(n) ? "I can do this now" : "Too hard for me"}</button></div>${mineBox(n, ctx)}${wt}${swap}</div></li>`;
}
/* the Sets and Reps / Time boxes inside an exercise */
function mineBox(n, ctx) {
  const r = rx(n, ctx.kind || "block", ctx.adj), num = (part, label, v, max) => `<label class="grow">${label}<input type="number" inputmode="numeric" min="0" max="${max}" data-act="fix" data-p="${part}" value="${v}"></label>`;
  return `<p class="mine"><b>My numbers</b></p><div class="row">${num("sets", "Sets", r.sets, 10)}${r.unit === "s"
    ? num("min", "Minutes", Math.floor(r.amt / 60), 15) + num("sec", "Seconds", r.amt % 60, 59)
    : num("reps", r.each ? "Reps each side" : "Reps", r.amt, 200)}</div>
  <div class="row"><button class="alt sm" data-act="unfix">Use the plan's numbers</button><span class="mut">${S.get("fix", {})[n] ? "Saved: yours" : "Now: the plan's"}</span></div>`;
}
/* show new numbers on every row of that exercise, without closing what is open */
function paintRows(n) {
  $$("li[data-ex]").filter(li => li.dataset.ex === n).forEach(li => {
    const ctx = { kind: li.dataset.kind, adj: li.dataset.adj || undefined };
    if (ctx.kind) li.querySelector(".ex span").textContent = rxText(rx(n, ctx.kind, ctx.adj));
    const tip = li.querySelector(".tip"), r = rx(n, ctx.kind || "block", ctx.adj);
    const v = { sets: r.sets, reps: r.amt, min: Math.floor(r.amt / 60), sec: r.amt % 60 };
    tip.querySelectorAll("[data-p]").forEach(i => i.value = v[i.dataset.p]);
    tip.querySelector('[data-act="unfix"]').nextElementSibling.textContent = S.get("fix", {})[n] ? "Saved: yours" : "Now: the plan's";
  });
}
function blockCard(b, adj, dow) {
  return `<div class="card"><h3>${esc(b.h)}</h3><ul>${b.names.map((n, i) => exRow(n, { kind: b.kind, adj, dow, orig: b.orig && b.orig[i] })).join("")}</ul></div>`;
}

function planSelect(dow) {
  const id = planId(dow), opt = (v, t) => `<option value="${v}" ${v === id ? "selected" : ""}>${t}</option>`;
  return `<select data-act="daypick" data-d="${dow}"><optgroup label="Your weekly workouts">${Object.keys(DAY_PLANS).map(k => opt(k, DAY_PLANS[k].t)).join("")}</optgroup><optgroup label="Goals">${Object.keys(GOALS).map(k => opt(k, GOALS[k].t)).join("")}</optgroup>${opt("", "Rest")}</select>`;
}

/* ---------- search on the Today screen ---------- */
let TODAYQ = "";
function searchHits() {
  const words = TODAYQ.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return "";
  const found = Object.keys(EX).filter(n => words.every(w => (n + " " + TAGS[EX[n].t]).toLowerCase().includes(w)));
  if (!found.length) return '<p class="mut">No exercise by that name.</p>';
  return `<ul>${found.slice(0, 15).map(n => exRow(n, { kind: coachKind(n) })).join("")}</ul>${found.length > 15 ? `<p class="mut">${found.length - 15} more. Type more of the name.</p>` : ""}`;
}
document.addEventListener("input", e => { if (e.target.id !== "todayq") return; TODAYQ = e.target.value; DemoView.stop(); $("#todayhits").innerHTML = searchHits(); });

/* ---------- TODAY ---------- */
function weekDots(i) {
  return `<div class="dots" aria-label="${i.inWeek} of ${TARGET} workouts this week">${Array.from({ length: TARGET }, (_, k) => `<i class="${k < i.inWeek ? "on" : ""}">${k + 1}</i>`).join("")}</div>`;
}
function renderToday() {
  const dow = new Date().getDay(), planned = isTrainDay(dow), adj = adjToday(), done = isDone(tdy());
  const session = sessionFor("main", dow), i = info(), [face, msg] = mood(i);
  const am = S.get("am", []).includes(tdy()), pm = S.get("pm", []).includes(tdy());
  const tile = (mode, icon, name, sub, ok) => `<button class="tile ${ok ? "ok" : ""}" data-act="start" data-mode="${mode}"><span>${ok ? "✅" : icon}</span><b>${name}</b><small>${sub}</small></button>`;
  $("#today").innerHTML = `
  <div class="card hero"><div class="face">${face}</div><div><h2>🔥 ${i.streak} day${i.streak === 1 ? "" : "s"}</h2><p>${esc(msg)}</p></div></div>
  ${weekDots(i)}
  <div class="tiles">${tile("am", "🌤️", "Morning", "warm-up, " + fmtTime(AM_TIME), am)}${tile("main", "💪", "Workout", fmtTime(dayTime(dow)), done)}${tile("pm", "🌙", "Bedtime", "wind-down, " + fmtTime(PM_TIME), pm)}</div>
  <h2>${DAYS[dow]}: ${esc(planned ? session.t : "rest day")}</h2>
  <p class="mut">${planned ? "" : "Resting is fine. Missed a day this week? Train today and it counts: " + esc(session.t) + ". "}About ${estMin(session, adj)} min · Stage ${stageNo()} ${STAGES[stageNo() - 1].n}</p>
  <div class="card"><label>Switch today's workout${planSelect(dow)}</label><p class="mut">If another day already has the one you pick, the two days trade places.</p></div>
  <div class="card"><h3>How do you feel?</h3><div class="chips" id="adjc">${Object.keys(ADJ).map(k => `<button data-act="adj" data-k="${k}" class="${k === adj ? "on" : ""}">${ADJ[k].n}${k === "l" ? ": sore or tired" : k === "n" ? ": good" : ": strong"}</button>`).join("")}</div>
    <label class="rl"><input type="checkbox" data-act="cam" ${S.get("cam", false) ? "checked" : ""}> Camera counts my reps and checks my form</label>
    <p class="mut">${camNote()}</p></div>
  ${resumeCards()}
  <div class="row"><button class="b big" data-act="start" data-mode="main">▶ ${savedRun("main") ? "Continue workout" : "Start workout"}</button></div>
  <div class="row"><button class="alt big" data-act="start" data-mode="rescue">Low day? Do the short version (${estMin(sessionFor("rescue", dow), adj)} min)</button></div>
  ${videoCard()}
  <div class="card"><label>Search exercises<input type="search" id="todayq" value="${esc(TODAYQ)}" placeholder="Name or body part, e.g. squat or glutes" autocomplete="off"></label><div id="todayhits">${searchHits()}</div></div>
  ${session.blocks.map(b => blockCard(b, adj, dow)).join("")}
  ${passCard()}
  ${done ? '<div class="row"><button class="alt" data-act="undo">Done today. Undo</button></div>' : ""}`;
}
/* a workout you started today and did not finish */
function resumeCards() {
  const names = { main: "workout", rescue: "short version", am: "morning session", pm: "bedtime session" };
  return Object.keys(names).map(m => {
    const x = savedRun(m); if (!x) return "";
    return `<div class="card"><h3>Your ${names[m]} is waiting</h3><p>${esc(x.steps[x.i].n)}, set ${x.steps[x.i].set}. ${x.setsDone} of ${x.steps.length} sets done.</p>
      <div class="row"><button class="b" data-act="start" data-mode="${m}">▶ Carry on</button><button class="alt" data-act="restart" data-mode="${m}">Start over</button></div></div>`;
  }).join("");
}
function camNote() {
  return `The camera follows every exercise and only asks to see the body parts that move. It says when to face it or turn side-on. Prop the phone about 2 m away in good light. Nothing is uploaded.`;
}

/* ---------- PLAN ---------- */
function renderPlan() {
  const openD = $$("#plan details[open]").map(d => d.dataset.d), st = stageState(), s = STAGES[st.i - 1], n = stageNo();
  const weeks = Math.floor(dayDiff(st.since, tdy()) / 7), did = doneSince(st.since);
  const next = st.i < STAGES.length ? `Next stage when you have ${s.weeks} weeks (now ${weeks}) and ${s.need} workouts (now ${did}) in this one.` : "You are on the top stage.";
  $("#plan").innerHTML = `<h2>Your plan</h2>
  <div class="card"><h3>Stage ${n}: ${STAGES[n - 1].n}</h3><p>${STAGES[n - 1].sets} sets · ${STAGES[n - 1].tempo} s per rep · ${STAGES[n - 1].rest} s rest</p><p class="mut">${next} Sumo squats unlock at stage 8, about month 6.</p>
    <label>Stage<select data-act="stage"><option value="0">Automatic (recommended)</option>${STAGES.map((x, k) => `<option value="${k + 1}" ${+S.get("ph2", 0) === k + 1 ? "selected" : ""}>${k + 1}. ${x.n}</option>`).join("")}</select></label></div>
  <div class="card"><h3>Your own sets and reps</h3><p class="mut">When a muscle gets stronger, raise it here. It applies to every workout.</p>
    ${["T", "G", "C", "A", "U"].map(m => { const b = S.get("boost", {})[m] || { s: 0, r: 0 }; const sel = (k, list, lab) => `<label class="grow">${lab}<select data-act="boost" data-m="${m}" data-k="${k}">${list.map(v => `<option value="${v}" ${v === b[k] ? "selected" : ""}>${v === 0 ? "Normal" : (v > 0 ? "+" : "") + v + (k === "r" ? "%" : "")}</option>`).join("")}</select></label>`;
      return `<div class="row"><b class="mlab">${TAGS[m]}</b>${sel("s", [-1, 0, 1, 2], "Sets")}${sel("r", [-20, -10, 0, 10, 20, 30, 40], "Reps")}</div>`; }).join("")}</div>
  ${Object.keys(DAY_PLANS).length && [0,1,2,3,4,5,6].filter(isTrainDay).length < TARGET ? `<p><b>Your week has fewer than ${TARGET} workout days, so you would need to train on a rest day to keep your streak.</b></p>` : ""}
  <p class="mut">5 workouts make a week. Tap a day to change its workout or time, or to swap an exercise.</p>
  <div class="card">${WEEK_ORDER.map(d => {
    if (!isTrainDay(d)) return `<label>${DAYS[d]}: rest (spare day)${planSelect(d)}</label>`;
    const se = sessionFor("main", d);
    return `<details data-d="${d}" ${openD.includes(String(d)) ? "open" : ""}><summary>${DAYS[d]}: ${esc(se.t)} <span class="mut">${estMin(se)} min</span></summary>
      <label>Workout on ${DAYS[d]}${planSelect(d)}</label><label>Start time<input type="time" data-act="time" data-d="${d}" value="${dayTime(d)}"></label>${se.blocks.map(b => blockCard(b, "n", d)).join("")}</details>`;
  }).join("")}</div>
  <div class="card"><button class="alt" data-act="resetswaps">Reset days, swaps and times</button></div>`;
}

/* ---------- LIBRARY ---------- */
let LIBL = 1, LIBF = "all", LIBG = "", LIBQ = "";
function renderLib() {
  const ks = Object.keys(EX).filter(n => (!LIBL || (isHard(n) ? 3 : levelOf(EX[n].u)) === LIBL) && (!LIBG || inGoal(EX[n], LIBG)) && (LIBF === "all" || EX[n].t === LIBF) && n.toLowerCase().includes(LIBQ.toLowerCase())).sort((a, b) => EX[a].u - EX[b].u);
  const chip = (act, v, label, on) => `<button data-act="${act}" data-f="${v}" class="${on ? "on" : ""}">${label}</button>`;
  $("#lib").innerHTML = `<h2>${Object.keys(EX).length} exercises</h2>
  <div class="chips">${[0, 1, 2, 3].map(v => chip("libl", v, v ? LEVELS[v] : "All levels", v === LIBL)).join("")}</div>
  <div class="chips">${["all", ...Object.keys(TAGS)].map(k => chip("libf", k, k === "all" ? "All" : TAGS[k], k === LIBF)).join("")}</div>
  <div class="chips">${["", ...Object.keys(GOALS)].map(k => chip("libg", k, k ? GOALS[k].t : "Any goal", k === LIBG)).join("")}</div>
  <label>Search<input type="search" id="libq" value="${esc(LIBQ)}" placeholder="Type an exercise name"></label>
  <p class="mut">${ks.length} shown. You are on stage ${stageNo()}; harder ones join your plan as you move up.</p>
  <div class="card"><ul>${ks.map(n => exRow(n)).join("") || "<li class='mut'>No match.</li>"}</ul></div>`;
  const q = $("#libq"); q.oninput = () => { LIBQ = q.value; const pos = q.selectionStart; renderLib(); const q2 = $("#libq"); q2.focus(); q2.setSelectionRange(pos, pos); };
}

/* ---------- mark done ---------- */
function markDone(mode, minutes, sets, planned) {
  const key = mode === "am" || mode === "pm" ? mode : "done", list = S.get(key, []), first = !list.includes(tdy());
  if (first) { list.push(tdy()); S.set(key, list); }
  if (key !== "done") return;
  S.set("logs", S.get("logs", []).filter(l => l.d !== tdy()).concat({ d: tdy(), min: minutes, sets, planned, stage: stageNo(), adj: adjToday() }));
  const i = info();
  if (first && i.inWeek === TARGET) notify("🏆 1 week down!", `${TARGET} workouts done. That is ${i.weeksWon} winning week${i.weeksWon === 1 ? "" : "s"}.`);
  if (advanceStage()) notify("⬆️ New stage: " + STAGES[stageState().i - 1].n, "Your exercises just changed. Well earned.");
  checkBadges(true);
}
function unmarkDone() {
  dropProof(tdy());
  S.set("done", S.get("done", []).filter(d => d !== tdy()));
  S.set("logs", S.get("logs", []).filter(l => l.d !== tdy()));
}

/* ---------- delegated events for the three screens ---------- */
document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]"); if (!a) return;
  const act = a.dataset.act;
  if (act === "tog") {
    const d = a.nextElementSibling; d.hidden = !d.hidden; a.setAttribute("aria-expanded", String(!d.hidden));
    if (d.hidden) DemoView.stop(); else DemoView.show(d.querySelector(".demo canvas"), a.parentElement.dataset.ex);
  }
  else if (act === "unfix") { const n = a.closest("li").dataset.ex; setFix(n, null); paintRows(n); toast("Back to the plan's numbers"); }
  else if (act === "coach") { $("#cx").value = a.dataset.n; coachPick(); showTab("coach"); }
  else if (act === "adj") { const m = S.get("adj", {}); m[tdy()] = a.dataset.k; S.set("adj", m); renderToday(); appendTodayExtras(); }
  else if (act === "start") startRun(a.dataset.mode);
  else if (act === "restart") { if (confirm("Throw away your saved place and start again?")) { dropRun(a.dataset.mode); renderAll(); } }
  else if (act === "undo") { if (confirm("Remove today's workout?")) { unmarkDone(); renderAll(); syncWidget(); } }
  else if (act === "libg") { LIBG = a.dataset.f; renderLib(); }
  else if (act === "hard") { const n = a.dataset.n, on = !isHard(n); setHard(n, on); renderAll(); toast(on ? n + " saved for later. An easier one takes its place." : n + " is back in your plan."); }
  else if (act === "libf") { LIBF = a.dataset.f; renderLib(); }
  else if (act === "libl") { LIBL = +a.dataset.f; renderLib(); }
  else if (act === "resetswaps") { if (confirm("Reset days, swaps and start times?")) { S.set("swaps", {}); S.set("rt", {}); S.set("week", {}); renderAll(); } }
});
document.addEventListener("change", e => {
  const a = e.target.closest("[data-act]"); if (!a) return; const act = a.dataset.act;
  if (act === "daypick") { setDayPlan(+a.dataset.d, a.value); renderAll(); toast(DAYS[a.dataset.d] + ": " + planTitle(a.value)); }
  else if (act === "boost") { const b = S.get("boost", {}); b[a.dataset.m] = Object.assign({ s: 0, r: 0 }, b[a.dataset.m], { [a.dataset.k]: +a.value }); S.set("boost", b); renderAll(); }
  else if (act === "fix") {
    const li = a.closest("li"), n = li.dataset.ex, val = p => { const i = li.querySelector(`[data-p="${p}"]`); return i ? +i.value : 0; };
    setFix(n, val("sets"), EX[n].unit === "s" ? val("min") * 60 + val("sec") : val("reps")); paintRows(n); toast("Saved for " + n);
  }
  else if (act === "swap") { const sw = S.get("swaps", {}), k = a.dataset.d + "|" + a.dataset.o; if (a.value === a.dataset.o) delete sw[k]; else sw[k] = a.value; S.set("swaps", sw); renderAll(); }
  else if (act === "wt") { const w = S.get("wts", {}); w[a.dataset.n] = +a.value || ""; S.set("wts", w); toast("Weight saved"); }
  else if (act === "time") { const t = S.get("rt", {}); t[a.dataset.d] = a.value; S.set("rt", t); renderAll(); }
  else if (act === "stage") { S.set("ph2", +a.value); renderAll(); }
  else if (act === "cam") { S.set("cam", a.checked); renderToday(); appendTodayExtras(); }
});