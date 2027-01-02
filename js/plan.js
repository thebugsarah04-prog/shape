/* ==========================================================================
   plan.js  -  how hard, which days, and which exercises. Change your plan here.
   ========================================================================== */
"use strict";

/* A stage moves up only when BOTH are true: enough weeks passed AND enough workouts done.
   f = share of the listed reps/seconds. rest = seconds between sets. tempo = seconds per rep. */
const STAGES = [
  { n: "Start",       weeks: 3,  need: 12, sets: 2, f: .85,  rest: 50, tempo: 4 },
  { n: "Build",       weeks: 3,  need: 12, sets: 2, f: 1,    rest: 45, tempo: 4 },
  { n: "Shape",       weeks: 3,  need: 12, sets: 3, f: 1,    rest: 45, tempo: 3 },
  { n: "Burn",        weeks: 3,  need: 12, sets: 3, f: 1.1,  rest: 35, tempo: 3 },
  { n: "Strong",      weeks: 4,  need: 16, sets: 3, f: 1.1,  rest: 40, tempo: 3 },
  { n: "Sculpt",      weeks: 4,  need: 16, sets: 3, f: 1.2,  rest: 35, tempo: 3 },
  { n: "Power",       weeks: 4,  need: 16, sets: 4, f: 1.1,  rest: 35, tempo: 3 },
  { n: "Advanced",    weeks: 99, need: 999, sets: 4, f: 1.2, rest: 35, tempo: 3 }
];

/* Warm-up and cool-down are gentle and for the whole body; everything between is the day's own body part.
   5 workout days a week. Sunday and Friday are rest days, but any 5 days count for the streak.
   A / B / F = [muscle, how many] for each block. F = finisher (the full-body day has a cardio one). */
const DAY_PLANS = {
  1: { t: "Thighs and glutes",   time: "16:00", A: [["T",2],["G",2]], B: [["T",2],["G",2]], F: [["T",1],["G",1]] },
  2: { t: "Arms and upper body", time: "16:00", A: [["A",2],["U",2]], B: [["A",2],["U",2]], F: [["A",1],["U",1]] },
  3: { t: "Abs and waist",       time: "16:00", A: [["C",4]],         B: [["C",4]],         F: [["C",2]] },
  4: { t: "Full-body burn",      time: "16:00", A: [["T",1],["A",1],["G",1],["C",1]], B: [["K",2],["T",1],["U",1]] },
  6: { t: "Legs and core",       time: "16:00", A: [["G",2],["T",2]], B: [["C",4]],         F: [["G",1],["T",1]] }
};
const WEEK_TARGET = 5;
const AM_TIME = "07:00", PM_TIME = "21:00";

/* ---- which workout sits on which weekday. You can move them on the Today or Plan screen. ---- */
function planId(dow) { const w = S.get("week", {}); return w[dow] != null ? w[dow] : DAY_PLANS[dow] ? String(dow) : ""; }
const planTitle = id => GOALS[id] ? GOALS[id].t : DAY_PLANS[id] ? DAY_PLANS[id].t : "Rest";
const isTrainDay = dow => !!planId(dow);
/* Put a workout on a day. If another day had it, the two days trade places. */
function setDayPlan(dow, id) {
  const week = {}; [0,1,2,3,4,5,6].forEach(d => week[d] = planId(d));
  const other = [0,1,2,3,4,5,6].find(d => d !== dow && id && week[d] === id);
  if (other !== undefined) week[other] = week[dow];
  week[dow] = id; S.set("week", week);
}

/* ---- goals. One exercise can belong to several. ---- */
const GOALS = {
  sculpt: { t: "Sculpt and tone", m: ["A", "G", "U", "C"], extra: ["Arm Circles", "Arm Swings", "Shadow Boxing", "Arm Raise Hold", "Curtsy Lunge", "Squat to Calf Raise"] },
  burn:   { t: "Fat burn", m: ["K", "T"], extra: ["Mountain Climber", "Cross-body Mountain Climber", "Bicycle Crunch", "Standing Cross Crunch", "Backpack Swing"] },
  legs:   { t: "Strong legs and glutes", m: ["T", "G"], extra: [] },
  abs:    { t: "Abs and waist", m: ["C"], extra: ["Torso Twist"] },
  arms:   { t: "Arms and posture", m: ["A", "U"], extra: ["Arm Circles", "Arm Swings", "Wall Angel", "Shadow Boxing Punches"] },
  gentle: { t: "Gentle day", m: ["W", "S"], extra: ["Glute Bridge", "Dead Bug", "Wall Push-up", "Sit-to-Stand Squat", "Step Touch", "Calf Raise"] }
};
const inGoal = (e, id) => GOALS[id].m.includes(e.t) || GOALS[id].extra.includes(e.n);
function goalSession(id, stage) {
  const used = new Set(), turn = dayNo() % 5;
  const warm = pick("W", 3, stage, turn, used), cool = pick("S", 3, stage, turn, used);
  /* take from each muscle in turn, newest first */
  const lists = (id === "gentle" ? ["W", "S", "G", "C", "A", "T", "K"] : ["T", "G", "C", "A", "U", "K"]).map(m => Object.values(EX)
    .filter(e => e.t === m && inGoal(e, id) && e.u <= stage && ownsEq(e.eq) && !used.has(e.n) && !LEFT_OUT.includes(e.n)).sort((a, b) => b.u - a.u)).filter(l => l.length);
  const names = [];
  for (let r = 0; names.length < 8 && r < 40; r++) { const l = lists[(r + turn) % lists.length], e = l[(turn + Math.floor(r / lists.length)) % l.length]; if (!names.includes(e.n)) names.push(e.n); }
  return { t: GOALS[id].t, blocks: [
    { kind: "warm", h: "Warm-up", names: warm }, { kind: "block", h: "Block A", names: names.slice(0, 4) },
    { kind: "block", h: "Block B", names: names.slice(4) }, { kind: "cool", h: "Cool-down", names: cool } ] };
}

/* ---- "too hard for me": saved for later, an easier one takes its place ---- */
const hardList = () => S.get("hard", []);
const isHard = n => hardList().includes(n) && (stageNo() < STAGES.length || S.get("hardTop", []).includes(n));   /* they come back at the Advanced stage */
function setHard(n, on) {
  const l = hardList().filter(x => x !== n), top = S.get("hardTop", []).filter(x => x !== n);
  if (on) { l.push(n); if (stageNo() >= STAGES.length) top.push(n); }     /* still too hard when already advanced: keep it out */
  S.set("hard", l); S.set("hardTop", top);
}
function easierThan(n, used) {
  const e = EX[n];
  const pool = Object.values(EX).filter(x => x.t === e.t && x.n !== n && !LEFT_OUT.includes(x.n) && x.u <= Math.min(e.u, stageNo()) && ownsEq(x.eq) && !isHard(x.n) && !used.includes(x.n) && (e.unit === x.unit || e.t === "W" || e.t === "S"));
  const same = pool.filter(x => x.c && x.c === e.c);
  const list = (same.length ? same : pool).sort((a, b) => b.u - a.u);
  return list.length ? list[0].n : n;
}

/* ---- choosing exercises ---- */
const ownsEq = eq => eq === "B" || G.get("eq", { D: true, C: true, W: true, P: false })[eq];

/* never put into a workout for you (they are still in the Library) */
const LEFT_OUT = ["Wrist Circles", "Ankle Circles", "Shoulder Rolls", "Hip Circles"];

/* The newest unlocked exercises of one muscle, rotated by "turn" so days differ. */
function pick(muscle, count, stage, turn, used) {
  const pool = Object.values(EX).filter(e => e.t === muscle && e.u <= stage && ownsEq(e.eq) && !used.has(e.n) && !LEFT_OUT.includes(e.n))
    .sort((a, b) => b.u - a.u);
  const fresh = pool.slice(0, Math.max(count * 4, 8)), out = [];
  for (let i = 0; i < fresh.length && out.length < count; i++) {
    const e = fresh[(turn * count + i) % fresh.length];
    if (!used.has(e.n)) { out.push(e.n); used.add(e.n); }
  }
  return out;
}

/* ---- the three sessions. Each returns { t, blocks: [{kind, h, names}] } ---- */
const dayNo = () => Math.floor(parseYmd(tdy()).getTime() / 864e5);

function mainSession(dow, stage) {
  const id = planId(dow) || "4";
  if (GOALS[id]) return goalSession(id, stage);
  const d = DAY_PLANS[id], used = new Set(), turn = Object.keys(DAY_PLANS).indexOf(id) + 1;
  const list = spec => spec.flatMap(([m, c]) => pick(m, c, stage, turn, used));
  return { t: d.t, blocks: [
    { kind: "warm",   h: "Warm-up",           names: pick("W", 3, stage, turn, used) },
    { kind: "block",  h: "Block A",           names: list(d.A) },
    { kind: "block",  h: "Block B",           names: list(d.B) },
    d.F ? { kind: "block", h: "Finisher", names: list(d.F) } : { kind: "cardio", h: "Fat-burn finisher", names: pick("K", 2, stage, turn, used) },
    { kind: "cool",   h: "Cool-down",         names: pick("S", 3, stage, turn, used) }
  ] };
}
/* About 12 minutes, for a low day. It still counts. */
function rescueSession(dow, stage) {
  const m = mainSession(dow, stage);
  return { t: "Short version: " + m.t, blocks: [m.blocks[0], m.blocks[1], m.blocks[3]] };
}
const morningSession = stage => ({ t: "Morning warm-up", blocks: [{ kind: "warm", h: "Wake up", names: pick("W", 7, stage, dayNo(), new Set()) }] });
const eveningSession = () => ({ t: "Bedtime wind-down", blocks: [{ kind: "cool", h: "Calm down", names: pick("S", 7, 8, dayNo(), new Set()) }] });