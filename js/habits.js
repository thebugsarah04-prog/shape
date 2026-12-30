/* ==========================================================================
   habits.js  -  sugar (your one food goal), water, sleep, energy, steps, notes.
   ========================================================================== */
"use strict";

const SUGARS = ["Soft drink", "Malt drink", "Sweet tea or coffee", "Juice", "Sweets", "Pastry or cake"];
/* the built-in choices plus your own */
const sugarList = () => SUGARS.concat(S.get("sugars", []));
const sugarLimit = () => +S.get("sl", 7);
/* sugar over the 7 days that end "back" weeks ago (weeks run Sunday to Saturday) */
function sugarWeek(back) {
  const log = S.get("sugar", {}), first = addDays(parseYmd(sundayOf(tdy())), -7 * back);
  let n = 0; for (let i = 0; i < 7; i++) n += (log[ymd(addDays(first, i))] || []).length;
  return n;
}
function sugarCard() {
  const today = S.get("sugar", {})[tdy()] || [], n = sugarWeek(0), lim = sugarLimit();
  return `<div class="card"><h3>Sugar this week</h3><p><b>${n}</b> of ${lim} allowed. Last week: ${sugarWeek(1)}.</p><div class="bar ${n > lim ? "over" : ""}"><i style="width:${Math.min(100, lim ? n / lim * 100 : n ? 100 : 0)}%"></i></div>
    <p class="mut">Tap each time you have one.${today.length ? " Today: " + esc(today.join(", ")) + "." : " Nothing today."}</p>
    <div class="chips wrap">${sugarList().map(s => `<button data-act="sugar" data-s="${esc(s)}">+ ${esc(s)}</button>`).join("")}</div>
    <div class="row"><input type="text" class="fld grow newsugar" maxlength="30" placeholder="Add your own, e.g. Tea" aria-label="New sugar item"><button class="alt sm" data-act="addsugar">Add</button></div>
    ${S.get("sugars", []).length ? `<details><summary>My own items (${S.get("sugars", []).length})</summary><ul class="pl">${S.get("sugars", []).map(s => `<li><b>${esc(s)}</b><button class="alt sm" data-act="delsugar" data-s="${esc(s)}">Delete</button></li>`).join("")}</ul></details>` : ""}
    ${today.length ? '<button class="alt sm" data-act="unsugar">Undo last</button>' : ""}</div>`;
}

/* ---- water ---- */
const waterGoal = () => +S.get("wg", 8) || 8;
const waterToday = () => (S.get("water", {})[tdy()] || 0);
function waterCard() {
  const c = waterToday(), g = waterGoal();
  return `<div class="card"><h3>Water</h3><p><b>${c}</b> of ${g} cups today (${(c * .25).toFixed(2)} L)</p><div class="bar"><i style="width:${Math.min(100, c / g * 100)}%"></i></div>
  <div class="row"><button class="b sm" data-act="water" data-n="1">+1 cup</button><button class="alt sm" data-act="water" data-n="-1">-1</button></div></div>`;
}
function appendTodayExtras() { $("#today").insertAdjacentHTML("beforeend", sugarCard() + waterCard()); }

function renderHabits() {
  const sl = S.get("sleep", {})[tdy()] || {}, mo = S.get("mood", {})[tdy()] || 0, note = S.get("notes", {})[tdy()] || "", steps = S.get("sp", {})[tdy()] || "";
  $("#habits").innerHTML = `<h2>Habits</h2>${sugarCard()}
  <div class="card"><label>Weekly sugar limit<input id="slim" type="number" min="0" max="50" value="${sugarLimit()}"></label><p class="mut">Start where you are, then lower it by 1 every two weeks. Face fat cannot be targeted: it goes down with overall fat, which is why less sugar and more movement is the right plan.</p></div>
  ${waterCard()}
  <div class="card"><h3>Sleep, energy and notes</h3>
    <label>Hours slept last night<input id="slh" type="number" step="0.5" min="0" max="16" value="${sl.h || ""}"></label>
    <p class="mut">Energy today (1 drained, 5 full)</p><div class="chips">${[1, 2, 3, 4, 5].map(i => `<button data-mood="${i}" class="${i === mo ? "on" : ""}">${i}</button>`).join("")}</div>
    <label>Steps today (copy from your phone's health app)<input id="stp" type="number" min="0" value="${steps}"></label>
    <label>Notes<textarea id="nt" rows="3" placeholder="How did the workout feel? Anything sore?">${esc(note)}</textarea></label></div>
  <div class="card"><h3>Eat enough</h3><p class="mut">You said you do not eat much. To tone, your muscles need food: try to have protein (fish, eggs, beans, chicken, groundnuts) at two or three meals. If you feel dizzy or weak while training, stop, sit down and eat something.</p></div>`;
  const put = (key, v) => { const o = S.get(key, {}); o[tdy()] = v; S.set(key, o); };
  $("#slim").onchange = e => { S.set("sl", Math.max(0, +e.target.value)); renderAll(); };
  $("#slh").onchange = e => put("sleep", { h: +e.target.value || 0 });
  $("#stp").onchange = e => put("sp", +e.target.value || 0);
  $("#nt").onchange = e => { put("notes", e.target.value); toast("Note saved"); };
  $$("[data-mood]").forEach(b => b.onclick = () => { put("mood", +b.dataset.mood); renderHabits(); });
}

document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]"); if (!a) return;
  const act = a.dataset.act;
  if (act === "addsugar" || act === "delsugar") {                     /* your own list; adding one does not count it */
    const name = act === "addsugar" ? $(".newsugar", a.parentElement).value.trim() : a.dataset.s; if (!name) return toast("Type a name first.");
    if (act === "delsugar" && !confirm("Delete " + name + " from your list?")) return;
    const own = S.get("sugars", []).filter(s => s !== name);
    if (act === "addsugar" && !SUGARS.includes(name)) own.push(name);
    S.set("sugars", own); renderHabits(); renderToday(); appendTodayExtras(); return;
  }
  if (!["water", "sugar", "unsugar"].includes(act)) return;
  const key = act === "water" ? "water" : "sugar", o = S.get(key, {});
  if (act === "water") o[tdy()] = Math.max(0, (o[tdy()] || 0) + +a.dataset.n);
  else o[tdy()] = act === "sugar" ? (o[tdy()] || []).concat(a.dataset.s) : (o[tdy()] || []).slice(0, -1);
  S.set(key, o); renderHabits(); renderToday(); appendTodayExtras();
});