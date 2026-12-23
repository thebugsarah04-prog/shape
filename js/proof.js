/* ==========================================================================
   proof.js  -  the evidence. Keeps the result of each camera-checked workout and a few
   small snapshots, and shows them in Progress. Everything stays on this device.
   ========================================================================== */
"use strict";

/* ---- the results (small text, kept in localStorage and in the backup file) ---- */
const proofFor = date => S.get("proof", []).find(r => r.d === date);
function addProof(rec) { S.set("proof", S.get("proof", []).filter(r => r.d !== rec.d).concat(rec).slice(-90)); }
function dropProof(date) { S.set("proof", S.get("proof", []).filter(r => r.d !== date)); }

function buildProof(min) {
  const ex = Object.values(RUN.rec), sum = { repT: 0, repSeen: 0, hand: 0, clean: 0, holdT: 0, holdGood: 0 };
  ex.forEach(e => {
    if (e.mode === "reps") { sum.repT += e.target; sum.repSeen += e.counted; sum.hand += e.manual; sum.clean += e.clean; }
    else if (e.mode === "count") { sum.repT += e.target; sum.repSeen += e.counted; sum.hand += e.manual; }
    else if (e.mode === "hold" || e.mode === "active") { sum.holdT += e.target; sum.holdGood += e.goodSecs; }
  });
  const judged = ex.reduce((a, e) => a + (e.mode === "reps" ? e.counted : 0), 0);
  return { d: tdy(), title: RUN.title, min, ex, sum, formPct: judged ? Math.round(sum.clean / judged * 100) : null };
}
function proofSummary(r) {
  const s = r.sum, bits = [];
  if (s.repT) bits.push(`Camera saw ${s.repSeen} of ${s.repT} reps${s.hand ? ` (${s.hand} counted by hand)` : ""}`);
  if (r.formPct != null) bits.push(`${r.formPct}% clean form`);
  if (s.holdT) bits.push(`timed: ${Math.round(s.holdGood)} of ${Math.round(s.holdT)} sec moving or in position`);
  return bits.join(" · ") || "Camera confirmed you were in view.";
}
/* The form problem you hit most often in the last 14 days. */
function formTip() {
  const since = ymd(addDays(new Date(), -14)), count = {};
  S.get("proof", []).filter(r => r.d >= since).forEach(r => r.ex.forEach(e => Object.keys(e.flags || {}).forEach(f => count[f] = (count[f] || 0) + e.flags[f])));
  const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  return top ? `Your most common form fix lately: "${top[0]}" (${top[1]} times).` : "";
}

/* ---- the snapshots (IndexedDB, one small picture per exercise) ---- */
const PDB = new Promise((res, rej) => { try { const q = indexedDB.open("shape-proof", 1); q.onupgradeneeded = () => q.result.createObjectStore("t", { keyPath: "k" }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); } catch (e) { rej(e); } });
PDB.catch(() => {});
async function saveThumbs(date, map) {
  try {
    const db = await PDB, t = db.transaction("t", "readwrite"), st = t.objectStore("t");
    Object.keys(map).forEach(n => { if (map[n]) st.put({ k: PID + "|" + date + "|" + n, d: date, n, img: map[n] }); });
    await new Promise(r => { t.oncomplete = r; t.onerror = r; });
  } catch (e) {}
}
async function getThumbs(date) {
  try { const db = await PDB; return await new Promise(res => { const q = db.transaction("t").objectStore("t").getAll(); q.onsuccess = () => res(q.result.filter(x => x.k.startsWith(PID + "|" + date + "|"))); q.onerror = () => res([]); }); }
  catch (e) { return []; }
}

/* ---- the card in Progress ---- */
function renderProof() {
  const el = $("#proofc"); if (!el) return;
  const list = S.get("proof", []).slice(-7).reverse(), tip = formTip();
  el.innerHTML = `<h3>Workout proof</h3>${list.length ? list.map(r => `<details data-pd="${r.d}"><summary>${r.d} · ${esc(r.title)} · ${r.formPct != null ? r.formPct + "% clean" : "seen"}</summary>
    <p class="mut">${proofSummary(r)}</p><ul class="pl">${proofLines(r.ex)}</ul><div class="pg" data-pg="${r.d}"></div></details>`).join("") : `<p class="mut">No camera-checked workouts yet. Turn on Camera check on the Today screen before you start.</p>`}
    ${tip ? `<p><b>${esc(tip)}</b></p>` : ""}`;
  $$("[data-pd]", el).forEach(d => d.addEventListener("toggle", async () => {
    if (!d.open) return; const box = $("[data-pg]", d); if (box.dataset.done) return; box.dataset.done = 1;
    const th = await getThumbs(d.dataset.pd);
    box.innerHTML = th.length ? th.map(t => `<figure><img src="${t.img}" alt="${esc(t.n)} snapshot"><figcaption>${esc(t.n)}</figcaption></figure>`).join("") : `<p class="mut">No snapshots saved.</p>`;
  }));
}