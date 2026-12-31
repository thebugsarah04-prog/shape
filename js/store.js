/* ==========================================================================
   store.js  -  saving, dates, stages and the prescription maths. No screens in here.
   ========================================================================== */
"use strict";

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---- storage (localStorage, never throws) ---- */
const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k)    { try { localStorage.removeItem(k); } catch (e) {} },
  keys()    { try { return Object.keys(localStorage).filter(k => k.startsWith("shape.")); } catch (e) { return []; } }
};
/* G = settings.  S = your data (same names as version 2, so nothing you saved is lost). */
const PID = "sarah", NAME = "Sarah";
const G = { get: (k, d) => LS.get("shape.g." + k, d), set: (k, v) => LS.set("shape.g." + k, v) };
const S = { get: (k, d) => LS.get("shape." + PID + "." + k, d), set: (k, v) => LS.set("shape." + PID + "." + k, v) };

/* ---- dates (local time, so midnight works properly) ---- */
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const tdy = () => ymd(new Date());
const parseYmd = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const WEEK_ORDER = [0,1,2,3,4,5,6];      /* Sunday to Saturday */
const fmtSecs = s => s >= 60 ? Math.floor(s / 60) + " min" + (s % 60 ? " " + (s % 60) + " s" : "") : s + " sec";
const fmtTime = t => { const [h, m] = t.split(":").map(Number); return (h % 12 || 12) + ":" + pad(m) + (h < 12 ? " am" : " pm"); };

/* ---- start date, goals, streak ---- */
function startDate() {
  let sd = S.get("sd", null);
  if (!sd) { sd = tdy(); S.set("sd", sd); }
  return sd;
}
const goal = () => ({ start: S.get("gs", 72), target: S.get("gt", 60), height: S.get("ht", null) });
const info = () => streakInfo(startDate(), S.get("done", []), tdy());
const isDone = date => S.get("done", []).includes(date);

/* ---- stages: they move up by themselves ---- */
function stageState() {
  let st = S.get("stage", null);
  if (!st) { st = { i: 1, since: tdy() }; S.set("stage", st); }
  return st;
}
const doneSince = d => S.get("done", []).filter(x => x >= d).length;
/* Call on start and after each workout. Returns true when you moved up. */
function advanceStage() {
  const st = stageState(), s = STAGES[st.i - 1];
  if (st.i >= STAGES.length || dayDiff(st.since, tdy()) < s.weeks * 7 || doneSince(st.since) < s.need) return false;
  S.set("stage", { i: st.i + 1, since: tdy() });
  return true;
}
const stageNo = () => +S.get("ph2", 0) || stageState().i;          /* ph2 = a stage you picked by hand */

/* ---- your "too easy / too hard" answers nudge the amounts ---- */
const factor = () => S.get("factor", 1);
const setFactor = step => S.set("factor", Math.round(Math.max(.75, Math.min(1.25, factor() + step)) * 100) / 100);

/* ---- prescription: how many sets, reps or seconds right now ---- */
const ADJ = { l: { n: "Light", m: .75, ds: 1 }, n: { n: "Normal", m: 1, ds: 0 }, h: { n: "Push", m: 1.1, ds: 0 } };
const adjToday = () => S.get("adj", {})[tdy()] || "n";
function rx(name, kind, adjKey) {
  const e = EX[name], ph = STAGES[stageNo() - 1], a = ADJ[adjKey || "n"], light = kind === "warm" || kind === "cool";
  const mine = (S.get("boost", {})[e.t]) || { s: 0, r: 0 };            /* your own extra sets and reps for this muscle */
  const own = S.get("own", {})[name] || { s: 0, a: 0 };                /* your own change for this one exercise */
  const fix = S.get("fix", {})[name];                                 /* numbers you typed yourself: used exactly, until you change them */
  const sets = fix ? fix.s : Math.max(1, (light ? 1 : Math.max(1, (kind === "cardio" ? 2 : ph.sets) + mine.s - a.ds)) + own.s);
  const f = light ? 1 : ph.f * factor() * a.m * (1 + mine.r / 100);
  const amt = fix ? fix.a : Math.max(e.unit === "s" ? 5 : 3, Math.round(e.amt * f) + own.a);
  const rest = kind === "block" ? +G.get("rest", 0) || ph.rest : kind === "cardio" ? +G.get("rest", 0) || 25 : 10;
  return Object.assign({}, e, { sets, amt, rest, tempo: ph.tempo, kind });
}
/* add (or take away) sets and reps/seconds for one exercise; it is remembered */
function addOwn(name, s, a) {
  const fixed = S.get("fix", {});
  if (fixed[name]) { setFix(name, fixed[name].s + s, fixed[name].a + a); return; }
  const all = S.get("own", {}), o = all[name] || { s: 0, a: 0 };
  all[name] = { s: o.s + s, a: o.a + a }; S.set("own", all);
}
/* your own numbers for one exercise (null = back to the plan's numbers) */
function setFix(name, sets, amt) {
  const all = S.get("fix", {}), own = S.get("own", {}), secs = EX[name].unit === "s";
  if (sets == null) { delete all[name]; delete own[name]; S.set("own", own); }
  else all[name] = { s: Math.min(10, Math.max(1, Math.round(sets) || 1)), a: Math.min(secs ? 900 : 200, Math.max(secs ? 5 : 1, Math.round(amt) || 0)) };
  S.set("fix", all);
}
const rxText = r => r.sets + " × " + (r.unit === "s" ? fmtSecs(r.amt) : r.amt + " reps") + (r.each ? " each side" : "");

/* ---- one session by name, with your swaps applied ---- */
const dayTime = dow => S.get("rt", {})[dow] || (DAY_PLANS[dow] || DAY_PLANS[1]).time;
function sessionFor(mode, dow) {
  const stage = stageNo();
  if (mode === "am" || mode === "pm") {
    const m = mode === "am" ? morningSession(stage) : eveningSession(), all = m.blocks.flatMap(b => b.names);
    m.blocks.forEach(b => b.names = b.names.map(n => isHard(n) ? easierThan(n, all) : n));
    return m;
  }
  const s = mode === "rescue" ? rescueSession(dow, stage) : mainSession(dow, stage), sw = S.get("swaps", {});
  const id = planId(dow) || "4", all = s.blocks.flatMap(b => b.names);
  s.blocks = s.blocks.map(b => Object.assign({}, b, { orig: b.names, names: b.names.map(n => {
    let x = EX[sw[id + "|" + n]] ? sw[id + "|" + n] : n;
    if (isHard(x)) { x = easierThan(x, all); all.push(x); }
    return x;
  }) }));
  return s;
}
function estMin(session, adjKey) {
  let sec = 0;
  session.blocks.forEach(b => b.names.forEach(n => {
    const r = rx(n, b.kind, adjKey || "n");
    const work = (r.unit === "s" ? r.amt : r.amt * r.tempo) * (r.each ? 2 : 1) + (r.each ? 4 : 0);
    sec += r.sets * work + (r.sets - 1) * r.rest + 8;
  }));
  return Math.round(sec / 60);
}

/* ---- weight ---- */
function weightProgress() {
  const w = S.get("w", []), g = goal();
  const cur = w.length ? w[w.length - 1].k : g.start;
  let pct = null;
  if (g.start != null && g.target != null && g.start !== g.target) pct = Math.max(0, Math.min(1, (g.start - cur) / (g.start - g.target)));
  return { cur, pct, g };
}

/* ---- YouTube: your own link if you saved one, otherwise a YouTube search ---- */
/* some names here are our own, so YouTube is searched with the usual name instead */
const YT_NAMES = {
  "Chair Squat to Tap": "box squat with chair", "Supported Squat": "assisted squat holding a chair", "Jump-free Squat Reach": "squat to overhead reach",
  "Half Squat Reach": "squat with overhead reach", "Pillow Squeeze Bridge": "glute bridge with pillow squeeze", "Side-lying Inner Thigh Lift": "side lying inner thigh raise",
  "Staggered Good Morning": "staggered stance good morning", "Curtsy to Side Kick": "curtsy lunge side kick", "Squat and Side Kick": "squat side kick",
  "Lunge with Knee Drive": "reverse lunge knee drive", "1.5 Rep Squat": "one and a half squats", "Heel Touch": "heel touches abs",
  "Bent-knee Leg Lower": "bent knee leg lowers", "Toe Reach Crunch": "toe touch crunch", "Standing Cross Crunch": "standing cross body crunch",
  "Tucked Hollow Hold": "tuck hollow body hold", "Plank Reach": "plank arm reach", "Arm Raise Hold": "lateral raise hold",
  "Floor Triceps Press-up": "side lying tricep push up", "Toe Touch Reach": "standing toe touches", "Knee Hugs": "standing knee hugs",
  "Hip Opener March": "standing hip openers", "Bottle Floor Fly": "dumbbell floor fly"
};
function ytLink(name) {
  const q = YT_NAMES[name] || name.replace(/^Bottle /, "dumbbell ").replace(/Backpack/, "dumbbell").replace("(knees)", "on knees");
  return G.get("yt", {})[name] || "https://www.youtube.com/results?search_query=" + encodeURIComponent("how to do " + q);
}

/* ---- small UI helpers ---- */
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 3500);
}
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function say(m, force) {
  if (!G.get("voice", true) && !force) return;
  try { if (window.speechSynthesis) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(m)); } } catch (e) {}
}
let _ac;
function beep(f, ms) {
  if (!G.get("beep", true)) return;
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = _ac.createOscillator(), g = _ac.createGain();
    o.frequency.value = f || 880; g.gain.value = .08; o.connect(g); g.connect(_ac.destination);
    o.start(); o.stop(_ac.currentTime + (ms || 120) / 1000);
  } catch (e) {}
}