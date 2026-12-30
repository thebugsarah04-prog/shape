/* ==========================================================================
   form.js  -  the "judge". Takes the body points from camera.js and decides:
     1. was it a PROPER rep (start position, full depth, not too deep,
        good form, not too fast, not just walking about)?   -> only then it counts
     2. what should you change right now?                   -> this.hint (green / red)
     3. for holds (plank, wall sit): how long was the position good?
   No camera code here, only maths, so it can be tested on its own.
   TUNING: every number you may want to change is in FORM_TYPES and FORM_MAP below.
   ========================================================================== */
"use strict";

/* Body point numbers from the pose model:
   11/12 shoulders, 13/14 elbows, 15/16 wrists, 23/24 hips, 25/26 knees, 27/28 ankles (left/right) */
const SIDES = { L: { s: 11, e: 13, w: 15, h: 23, k: 25, a: 27 }, R: { s: 12, e: 14, w: 16, h: 24, k: 26, a: 28 } };

const fAngle = (a, b, c) => { const d = Math.abs((Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)) * 180 / Math.PI); return d > 180 ? 360 - d : d; };
const fDist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* Which side of the body to read. "best" = the side the camera sees clearly. "min" = both sides, take the smaller angle. */
function pickSides(lm, need, mode) {
  const ok = ["L", "R"].map(k => ({ k, p: SIDES[k], v: Math.min(...need.map(n => lm[SIDES[k][n]].visibility)) })).filter(o => o.v > .5).sort((a, b) => b.v - a.v);
  if (!ok.length) return null;
  return mode === "min" ? ok : [ok[0]];
}
/* Leaning angle of the upper body from straight up (0 = upright). */
function leanOf(lm, p) {
  if (lm[p.s].visibility < .5 || lm[p.h].visibility < .5) return 0;
  return Math.atan2(Math.abs(lm[p.s].x - lm[p.h].x), Math.abs(lm[p.s].y - lm[p.h].y)) * 180 / Math.PI;
}

/* The smaller or bigger angle of the two sides (only the sides the camera can see). */
function ends(lm, need, choose) {
  const c = pickSides(lm, need, "min"); if (!c) return null;
  return { a: choose(...c.map(o => fAngle(lm[o.p[need[0]]], lm[o.p[need[1]]], lm[o.p[need[2]]]))), flags: [] };
}
/* The difference between left and right: for moves that switch legs (marching, bicycle, climbers). */
function gap(lm, need) {
  const v = ["L", "R"].map(k => need.every(n => lm[SIDES[k][n]].visibility > .3) ? fAngle(lm[SIDES[k][need[0]]], lm[SIDES[k][need[1]]], lm[SIDES[k][need[2]]]) : null);
  return v.includes(null) ? null : { a: Math.abs(v[0] - v[1]), flags: [] };
}

/* ---- the movement types ----
   s = the angle at the start (top), t = the angle you must reach (the depth). Bigger gap = harder.
   measure() returns { a: the angle, flags: [form problems], good: (holds only) } or null if the joints are hidden. */
const FORM_TYPES = {
  squat: { kind: "reps", s: 165, t: 110, low: "Go lower",
    measure(lm) { const c = pickSides(lm, ["h", "k", "a"], "min"); if (!c) return null;
      const a = Math.min(...c.map(o => fAngle(lm[o.p.h], lm[o.p.k], lm[o.p.a])));
      return { a, flags: leanOf(lm, c[0].p) > 65 ? ["Chest up"] : [] }; } },
  lunge: { kind: "reps", s: 165, t: 110, low: "Lower your back knee",
    measure(lm) { const c = pickSides(lm, ["h", "k", "a"], "min"); if (!c) return null;
      const a = Math.min(...c.map(o => fAngle(lm[o.p.h], lm[o.p.k], lm[o.p.a])));
      const flags = leanOf(lm, c[0].p) > 40 ? ["Stay tall, chest up"] : [], p = c[0].p;
      if (a < 130 && lm[27].visibility > .5 && lm[28].visibility > .5 && Math.abs(lm[27].x - lm[28].x) < .45 * (fDist(lm[p.h], lm[p.k]) + fDist(lm[p.k], lm[p.a]))) flags.push("Take a longer step");
      return { a, flags }; } },
  pushup: { kind: "reps", s: 160, t: 100, low: "Chest lower",
    measure(lm) { const c = pickSides(lm, ["s", "e", "w"], "best"); if (!c) return null; const p = c[0].p;
      const a = fAngle(lm[p.s], lm[p.e], lm[p.w]), flags = [];
      const far = lm[p.a].visibility > .5 ? p.a : lm[p.k].visibility > .5 ? p.k : null;
      if (far != null && lm[p.h].visibility > .5 && fAngle(lm[p.s], lm[p.h], lm[far]) < 140) flags.push("Keep your body in one line");
      return { a, flags }; } },
  bridge: { kind: "reps", s: 125, t: 160, low: "Lift your hips higher",
    measure(lm) { const c = pickSides(lm, ["s", "h", "k"], "best"); if (!c) return null; const p = c[0].p;
      return { a: fAngle(lm[p.s], lm[p.h], lm[p.k]), flags: [] }; } },
  hinge: { kind: "reps", s: 165, t: 120, low: "Hinge a little deeper",
    measure(lm) { const c = pickSides(lm, ["s", "h", "k"], "best"); if (!c) return null; const p = c[0].p;
      const kneeA = lm[p.a].visibility > .5 ? fAngle(lm[p.h], lm[p.k], lm[p.a]) : 180;
      return { a: fAngle(lm[p.s], lm[p.h], lm[p.k]), flags: kneeA < 125 ? ["Push your hips back, do not squat"] : [] }; } },
  curl: { kind: "reps", s: 150, t: 55, low: "Curl all the way up",
    measure(lm) { const c = pickSides(lm, ["s", "e", "w"], "best"); if (!c) return null; const p = c[0].p;
      const torso = lm[p.h].visibility > .5 ? fDist(lm[p.s], lm[p.h]) || 1 : 99;
      return { a: fAngle(lm[p.s], lm[p.e], lm[p.w]), flags: Math.abs(lm[p.e].x - lm[p.s].x) / torso > .3 ? ["Pin your elbows to your sides"] : [] }; } },
  press: { kind: "reps", s: 80, t: 160, low: "Press all the way up",
    measure(lm) { const c = pickSides(lm, ["s", "e", "w"], "best"); if (!c) return null; const p = c[0].p;
      return { a: fAngle(lm[p.s], lm[p.e], lm[p.w]), flags: leanOf(lm, p) > 32 ? ["Do not lean back"] : [] }; } },


  /* ---- added types ---- */
  sidelunge: { kind: "reps", s: 170, t: 125, view: "front", low: "Sit lower over that leg", measure: lm => ends(lm, ["h", "k", "a"], Math.min) },
  pulse: { kind: "reps", s: 125, t: 110, fast: true, low: "Stay low and pulse a bit deeper", measure: lm => ends(lm, ["h", "k", "a"], Math.min) },
  kneeext: { kind: "reps", s: 95, t: 150, low: "Straighten your knee more", measure: lm => ends(lm, ["h", "k", "a"], Math.max) },
  kneeup: { kind: "reps", s: 8, t: 45, fast: true, low: "Bring your knee higher", measure: lm => gap(lm, ["s", "h", "k"]) },
  kick: { kind: "reps", s: 10, t: 70, fast: true, low: "Heel closer to your seat", measure: lm => gap(lm, ["h", "k", "a"]) },
  floorkick: { kind: "reps", s: 100, t: 145, low: "Lift your leg higher", measure: lm => ends(lm, ["s", "h", "k"], Math.max) },
  deadbug: { kind: "reps", s: 95, t: 145, low: "Reach your leg out further", measure: lm => ends(lm, ["h", "k", "a"], Math.max) },
  legapart: { kind: "reps", need: [23, 24, 27, 28], s: 6, t: 26, low: "Lift your leg a little further", measure(lm) {
    if ([23, 24, 27, 28].some(i => lm[i].visibility < .25)) return null;
    const mid = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
    return { a: fAngle(lm[27], mid, lm[28]), flags: [] }; } },
  crunch: { kind: "reps", s: 128, t: 108, low: "Lift your shoulders higher", measure: lm => ends(lm, ["s", "h", "k"], Math.min) },
  situp: { kind: "reps", s: 125, t: 80, low: "Sit up a little further", measure: lm => ends(lm, ["s", "h", "k"], Math.min) },
  legraise: { kind: "reps", s: 165, t: 115, low: "Bring your legs higher", measure: lm => ends(lm, ["s", "h", "k"], Math.min) },
  dip: { kind: "reps", s: 155, t: 105, low: "Bend your elbows more", measure: lm => ends(lm, ["s", "e", "w"], Math.min) },
  row: { kind: "reps", s: 155, t: 95, low: "Pull your elbows further back", measure: lm => ends(lm, ["s", "e", "w"], Math.min) },
  extend: { kind: "reps", s: 75, t: 145, fast: true, low: "Straighten your arm fully", measure: lm => ends(lm, ["s", "e", "w"], Math.max) },
  raise: { kind: "reps", s: 25, t: 75, view: "front", low: "Lift to shoulder height", measure: lm => ends(lm, ["h", "s", "w"], Math.max) },
  jacks: { kind: "reps", s: 40, t: 135, view: "front", fast: true, low: "Reach your arms higher", measure: lm => ends(lm, ["h", "s", "w"], Math.max) },

  /* holds: good = true while the position is right, the tracker adds up the good seconds */
  plank: { kind: "hold",
    measure(lm) { const c = pickSides(lm, ["s", "h", "a"], "best"); if (!c) return null; const p = c[0].p, s = lm[p.s], h = lm[p.h], a = lm[p.a];
      if (Math.abs(a.x - s.x) < Math.abs(a.y - s.y)) return null;          /* body not lying flat in the picture */
      const line = fAngle(s, h, a), yLine = s.y + (h.x - s.x) / (a.x - s.x) * (a.y - s.y);
      const good = line >= (h.y > yLine ? 155 : 143);                       /* a fuller bottom sits higher than the line: allow for it */
      return { a: line, good, flags: good ? [] : [h.y > yLine ? "Hips are sagging" : "Hips too high"] }; } },
  wallsit: { kind: "hold",
    measure(lm) { const c = pickSides(lm, ["h", "k", "a"], "best"); if (!c) return null; const p = c[0].p, a = fAngle(lm[p.h], lm[p.k], lm[p.a]);
      return { a, good: a >= 70 && a <= 115, flags: a > 115 ? ["Slide down a little more"] : a < 70 ? ["Come up a little"] : [] }; } },
  sqhold: { kind: "hold",
    measure(lm) { const c = pickSides(lm, ["h", "k", "a"], "best"); if (!c) return null; const p = c[0].p, a = fAngle(lm[p.h], lm[p.k], lm[p.a]);
      return { a, good: a >= 90 && a <= 135, flags: a > 135 ? ["Lower into the squat"] : a < 90 ? ["Come up a little"] : [] }; } },
  bridgehold: { kind: "hold",
    measure(lm) { const c = pickSides(lm, ["s", "h", "k"], "best"); if (!c) return null; const p = c[0].p, a = fAngle(lm[p.s], lm[p.h], lm[p.k]);
      return { a, good: a >= 145, flags: a >= 145 ? [] : ["Lift your hips"] }; } }
};

/* ---- MOVEMENT and POSITION rules, for every exercise the angle types above cannot judge ----
   A "signal" is one number taken from your body (in shoulder widths, so distance from the camera
   does not matter). Each time it swings back and forth by at least "amp", that is one movement. */
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const unitOf = lm => Math.max(.05, fDist(lm[11], lm[12]), lm[23].visibility > .3 || lm[24].visibility > .3 ? fDist(mid(lm[11], lm[12]), mid(lm[23], lm[24])) * .6 : 0);
const sh = lm => mid(lm[11], lm[12]), hp = lm => mid(lm[23], lm[24]), wr = lm => mid(lm[15], lm[16]), kn = lm => mid(lm[25], lm[26]);
const UP = [11, 12, 15, 16], ARMS = [11, 12, 13, 14, 15, 16], HEAD = [0, 11, 12], HIPS = [11, 12, 23, 24], LEGS = [23, 24, 25, 26, 27, 28], ALL = [11, 12, 23, 24, 27, 28];

const SIGNALS = {
  wristUp:   { need: UP,   f: (l, u) => (wr(l).y - sh(l).y) / u },
  wristSide: { need: UP,   f: (l, u) => (wr(l).x - sh(l).x) / u },
  wristsGap: { need: UP,   f: (l, u) => fDist(l[15], l[16]) / u },
  wristDiff: { need: UP,   f: (l, u) => (l[15].y - l[16].y) / u },
  tap:       { need: UP,   f: (l, u) => (fDist(l[15], l[12]) - fDist(l[16], l[11])) / u },
  elbowUp:   { need: ARMS, f: (l, u) => (mid(l[13], l[14]).y - sh(l).y) / u },
  shoulderY: { need: [11, 12], f: (l, u) => sh(l).y / u },
  shrug:     { need: HEAD, f: (l, u) => (sh(l).y - l[0].y) / u },
  head:      { need: HEAD, f: (l, u) => (l[0].x - sh(l).x) / u },
  nod:       { need: HEAD, f: (l, u) => (l[0].y - sh(l).y) / u },
  hipY:      { need: HIPS, f: (l, u) => hp(l).y / u },
  bend:      { need: HIPS, f: (l, u) => (sh(l).x - hp(l).x) / u },
  hipSide:   { need: ALL,  f: (l, u) => (hp(l).x - mid(l[27], l[28]).x) / u },
  travel:    { need: [23, 24], f: (l, u) => hp(l).x / u },
  dance:     { need: HIPS, f: (l, u) => (hp(l).x + wr(l).y) / u },
  handFoot:  { need: [15, 16, 25, 26, 27, 28], f: (l, u) => (fDist(l[15], l[27]) - fDist(l[16], l[28])) / u },
  toeReach:  { need: [15, 16, 27, 28], f: (l, u) => fDist(wr(l), mid(l[27], l[28])) / u },
  elbowKnee: { need: [13, 14, 25, 26], f: (l, u) => (fDist(l[13], l[25]) - fDist(l[14], l[26])) / u },
  kneesGap:  { need: [25, 26], f: (l, u) => fDist(l[25], l[26]) / u },
  kneeDiff:  { need: [25, 26], f: (l, u) => (l[25].y - l[26].y) / u },
  kneesUp:   { need: [23, 24, 25, 26], f: (l, u) => (kn(l).y - hp(l).y) / u },
  ankleDiff: { need: [27, 28], f: (l, u) => (l[27].y - l[28].y) / u },
  ankleGap:  { need: [27, 28], f: (l, u) => fDist(l[27], l[28]) / u },
  legs:      { need: [23, 24, 27, 28], f: l => fAngle(l[27], hp(l), l[28]) / 40 },
  kneeBend:  { need: LEGS, f: l => Math.min(fAngle(l[23], l[25], l[27]), fAngle(l[24], l[26], l[28])) / 100 },
  hipBend:   { need: [11, 12, 23, 24, 25, 26], f: l => Math.min(fAngle(l[11], l[23], l[25]), fAngle(l[12], l[24], l[26])) / 100 },
  foot:      { need: [27, 28, 31, 32], f: (l, u) => (l[31].x - l[27].x + l[32].x - l[28].x) / u },
  hand:      { need: [15, 16, 19, 20], f: (l, u) => (l[19].x - l[15].x + l[20].y - l[16].y) / u }
};

/* name: [signal, smallest swing that counts, swings per rep (2 = there and back), camera view] */
const MOVES = {
  "Calf Raise": ["shoulderY", .08], "Single-leg Calf Raise": ["shoulderY", .08], "Side-lying Inner Thigh Lift": ["legs", .25, 2, "front"],
  "Fire Hydrant": ["kneesGap", .25, 2, "front"], "Fire Hydrant Pulse": ["kneesGap", .12, 2, "front"], "Clamshell": ["kneesGap", .2, 2, "front"], "Side Plank Clamshell": ["kneesGap", .2, 2, "front"],
  "Glute Bridge March": ["ankleDiff", .2], "Marching Hip Thrust": ["ankleDiff", .2], "Glute Bridge Pulse": ["hipY", .08], "Bent-knee Kickback Pulse": ["kneeDiff", .1], "Donkey Kick Pulse": ["kneeDiff", .1],
  "Standing Leg Circle": ["ankleGap", .12, 2, "front"], "Bridge Walkout": ["kneeBend", .3], "Towel Hamstring Curl": ["kneeBend", .35],
  "Bird-Dog": ["wristDiff", .35], "Plank Reach": ["wristDiff", .3], "Plank Shoulder Tap": ["wristDiff", .25, 2, "front"], "Wall Shoulder Tap": ["tap", .3, 2, "front"], "Incline Shoulder Tap": ["tap", .3, 2, "front"],
  "Heel Touch": ["handFoot", .15, 1, "front"], "Standing Oblique Crunch": ["elbowKnee", .35, 2, "front"], "Lying Side Crunch": ["hipBend", .12], "Bent-knee Leg Lower": ["kneesUp", .2],
  "Reverse Crunch": ["kneesUp", .18], "Toe Tap": ["ankleDiff", .2], "Toe Reach Crunch": ["toeReach", .2], "Russian Twist": ["wristSide", .4, 1, "front"], "Weighted Russian Twist": ["wristSide", .4, 1, "front"],
  "Superman Hold": ["wristUp", .2], "Plank Hip Dip": ["hipY", .12, 2, "front"], "Plank Jack Step": ["ankleGap", .3, 2, "front"], "Floor Triceps Press-up": ["shoulderY", .1],
  "Prone Y Raise": ["wristUp", .2], "Reverse Snow Angel": ["wristsGap", .4, 2, "front"], "Bottle Reverse Fly": ["wristsGap", .6, 2, "front"], "Bottle Floor Fly": ["wristsGap", .6, 2, "front"], "Bottle Upright Row": ["elbowUp", .3, 2, "front"],
  "Flutter Kick": ["ankleDiff", .12], "Scissor Kick": ["ankleDiff", .2], "Arm Pulses": ["wristUp", .08, 2, "front"], "Arm Circles": ["wristUp", .12, 2, "front"],
  "Step Touch": ["ankleGap", .25, 2, "front"], "Skater Step": ["travel", .4, 1, "front"], "Skater Hop": ["travel", .4, 1, "front"], "Fast Feet": ["ankleDiff", .08], "Invisible Jump Rope": ["shoulderY", .07], "Dance Cardio": ["dance", .25, 2, "front"],
  "Cat-Cow": ["nod", .15], "Shoulder Rolls": ["shrug", .06, 2, "front"], "Hip Circles": ["hipSide", .15, 2, "front"], "Torso Twist": ["wristSide", .4, 2, "front"], "Ankle Circles": ["foot", .08, 2, "front"],
  "Side Bend Reach": ["bend", .15, 2, "front"], "Neck Rolls": ["head", .12, 2, "front"], "Wrist Circles": ["hand", .06, 2, "front"], "Heel Digs": ["ankleGap", .2], "Arm Swings": ["wristsGap", .8, 2, "front"],
  "World's Greatest Stretch": ["wristDiff", .5], "Lateral Squat Walk": ["travel", .3, 1, "front"]
};

/* Positions to hold. ok(body) is true when you are roughly in the shape of the stretch or hold. */
const lean = l => Math.atan2(Math.abs(sh(l).x - hp(l).x), Math.abs(sh(l).y - hp(l).y)) * 180 / Math.PI;   /* 0 upright, 90 lying */
const both = (l, a, b, c) => [fAngle(l[a], l[b], l[c]), fAngle(l[a + 1], l[b + 1], l[c + 1])];
const knees = l => both(l, 23, 25, 27), hips = l => both(l, 11, 23, 25), body = l => both(l, 11, 23, 27), elbows = l => both(l, 11, 13, 15);
const low = a => Math.min(...a), high = a => Math.max(...a);
const BENT = [11, 12, 23, 24, 25, 26], FOLD = [11, 12, 23, 24, 25, 26, 27, 28];
const POSES = {
  "Child's Pose": [BENT, l => low(hips(l)) < 80, "Sit back toward your heels"],
  "Hamstring Stretch": [ALL, l => low(body(l)) < 140, "Raise your leg higher"],
  "Figure-4 Stretch": [FOLD, l => low(hips(l)) < 135 && low(knees(l)) < 130, "Cross your ankle and pull the thigh in"],
  "Quad Stretch": [LEGS, l => low(knees(l)) < 70, "Bring your heel to your seat"],
  "Hip Flexor Stretch": [FOLD, l => lean(l) < 30 && low(knees(l)) < 130, "Kneel on one knee and stay tall"],
  "Butterfly Stretch": [FOLD, l => high(knees(l)) < 110, "Soles together, knees out", "front"],
  "Cobra Stretch": [HIPS, l => lean(l) > 25 && sh(l).y < hp(l).y, "Press your chest up, hips down"],
  "Supine Spinal Twist": [BENT, l => lean(l) > 55 && low(hips(l)) < 150, "Lie back and drop your knees to one side"],
  "Seated Forward Fold": [ALL, l => low(body(l)) < 100, "Reach forward from your hips"],
  "Happy Baby": [BENT, l => low(hips(l)) < 100, "Pull your knees toward your armpits"],
  "Thread the Needle": [BENT, l => lean(l) > 55, "Get on all fours and lower one shoulder"],
  "Triceps Stretch": [ARMS, l => l[13].y < l[11].y || l[14].y < l[12].y, "Lift your elbow above your head", "front"],
  "Chest Doorway Stretch": [ARMS, (l, u) => Math.abs(l[13].y - l[11].y) < .6 * u || Math.abs(l[14].y - l[12].y) < .6 * u, "Elbow at shoulder height", "front"],
  "Lat Stretch": [ARMS, l => high(elbows(l)) > 135, "Straighten your arms and sit back"],
  "Legs Up the Wall": [ALL, (l, u) => mid(l[27], l[28]).y < hp(l).y - .5 * u, "Legs up, ankles above your hips"],
  "Knees to Chest": [BENT, l => low(hips(l)) < 80, "Hug your knees closer"],
  "Box Breathing": [HEAD, () => true, "Sit still and breathe", "front"],
  "Calf Stretch": [LEGS, l => high(knees(l)) > 155, "Keep your back leg straight"],
  "Cross-body Shoulder Stretch": [ARMS, (l, u) => fDist(l[15], l[12]) < 1.1 * u || fDist(l[16], l[11]) < 1.1 * u, "Pull your arm across your chest", "front"],
  "Neck Side Stretch": [HEAD, (l, u) => Math.abs(l[0].x - sh(l).x) > .12 * u, "Tip your ear toward your shoulder", "front"],
  "Arm Raise Hold": [UP, (l, u) => [11, 12].every(i => Math.abs(l[i + 4].y - l[i].y) < .55 * u), "Hold your arms at shoulder height", "front"],
  "Side Plank": [ALL, l => high(body(l)) > 150 && lean(l) > 35, "Lift your hips into one straight line", "front"],
  "Bear Plank Hold": [BENT, l => lean(l) > 55 && low(knees(l)) < 140, "Back flat, knees just off the floor"],
  "Down Dog Hold": [ALL, l => hp(l).y < sh(l).y && low(body(l)) < 130, "Hips high, like an upside-down V"],
  "Tucked Hollow Hold": [BENT, l => lean(l) > 40 && low(hips(l)) < 130, "Shoulders up, knees tucked in"],
  "Hollow Hold": [ALL, l => lean(l) > 55 && high(body(l)) > 135, "Arms and legs long, just off the floor"]
};

/* ---- which exercise uses which movement type comes from exercises.js (camera type column).
   Small changes for single exercises go here. ---- */
const FORM_TWEAKS = {
  "Sumo Squat": { t: 115 }, "Goblet Squat": { t: 100 }, "Heel-elevated Squat": { t: 105 },
  "Chair Squat to Tap": { t: 125, low: "Sit back a little lower" }, "Supported Squat": { t: 125 }, "Sit-to-Stand Squat": { t: 125 },
  "Speed Squat": { t: 130 }, "Half Squat Reach": { t: 135 }, "Incline Push-up": { t: 110 }, "Wall Push-up": { s: 165, t: 135 },
  "Wall Angel": { s: 90, t: 145 }, "Bottle Front Raise": { view: "side" },
  "Tuck Jump": { s: 165, t: 125, low: "Knees up higher", measure: lm => ends(lm, ["s", "h", "k"], Math.max) },
  "Skater Squat": { measure: lm => ends(lm, ["h", "k", "a"], Math.max) },
  /* these lie down, bend at the hips or raise the arms, so the standing back and body-line warnings do not apply */
  "Floor Bottle Press": { measure: lm => ends(lm, ["s", "e", "w"], Math.max) }, "Towel Pulldown": { measure: lm => ends(lm, ["s", "e", "w"], Math.max) },
  "Kneeling Squat": { measure: lm => ends(lm, ["s", "h", "k"], Math.min) },
  "Pike Push-up": { measure: lm => ends(lm, ["s", "e", "w"], Math.min) }, "Bottle Lateral Raise": { measure: lm => ends(lm, ["h", "s", "w"], Math.min) }, "Standing Side Leg Raise": { view: "front" }, "Side-lying Leg Raise": { view: "front" }, "Curtsy to Side Kick": { view: "front" }
};
/* The settings for one exercise. Every exercise has one of: angle reps, movement count, or position hold. */
const JOINTS = { squat: "hka", lunge: "hka", sidelunge: "hka", pulse: "hka", kneeext: "hka", deadbug: "hka", kick: "hka", wallsit: "hka", sqhold: "hka",
  kneeup: "shk", bridge: "shk", bridgehold: "shk", hinge: "shk", floorkick: "shk", crunch: "shk", situp: "shk", legraise: "shk", plank: "sha",
  pushup: "sew", curl: "sew", press: "sew", dip: "sew", row: "sew", extend: "sew", raise: "hsw", jacks: "hsw" };
function formOf(name) {
  if (MOVES[name]) { const [k, amp, per, view] = MOVES[name], g = SIGNALS[k]; return { kind: "move", sig: g.f, need: g.need, amp, per: per || 2, view: view || "side" }; }
  if (POSES[name]) { const [need, ok, hint, view] = POSES[name]; return { kind: "hold", need, view: view || "side", measure: lm => { const good = !!ok(lm, unitOf(lm)); return { a: null, good, flags: good ? [] : [hint] }; } }; }
  const type = EX[name] && EX[name].c;
  return type && FORM_TYPES[type] ? Object.assign({ type, view: "side" }, FORM_TYPES[type], FORM_TWEAKS[name] || {}) : null;
}
const formKind = name => { const f = formOf(name); return f ? f.kind : "seen"; };
const viewText = name => { const f = formOf(name); return !f ? "" : f.view === "front" ? "Face the camera." : "Turn side-on to the camera."; };

/* Are the body parts THIS exercise needs in the picture? Arm moves never ask to see your feet. */
const seen = (lm, i) => lm[i].visibility > .4;
function canSee(name, lm) {
  const c = formOf(name); if (!c) return bodySeen(lm);
  if (c.kind !== "move" && JOINTS[c.type]) return [SIDES.L, SIDES.R].some(p => [...JOINTS[c.type]].every(j => seen(lm, p[j])));
  /* side-on, one side of your body hides the other, so one of each left/right pair is enough */
  return c.need.every(i => seen(lm, i) || (i > 10 && seen(lm, i % 2 ? i + 1 : i - 1)));
}
function showMe(name) {
  const c = formOf(name); if (!c) return "Step into the picture";
  const need = c.need || [...JOINTS[c.type]].map(j => SIDES.L[j]);
  if (need.some(i => i >= 27)) return "Step back so I can see down to your feet";
  if (need.some(i => i === 25 || i === 26)) return "I need to see down to your knees";
  if (need.some(i => i === 23 || i === 24)) return "I need to see from your shoulders to your hips";
  return "I need to see your shoulders and arms";
}

/* How far is "too far" (the angle), only where going deeper is a mistake. */
const TOO_DEEP = { squat: 60, lunge: 60, sidelunge: 65, pushup: 40 };
/* These move the feet on purpose, so "stay in one spot" is not checked for them. */
const TRAVELS = /Lunge|Kick|Walk|Jump|Step|Skater|Side|Jack|Dance|Cossack|Hop|Feet|Burpee|Thrust/;

/* ---- POSITION AND TECHNIQUE: nothing counts unless your body is where the exercise needs it ----
   stand = on your feet · up = back upright (standing or sitting) · bent = on your feet, leaning forward
   floor = lying, plank or on all fours · sit = sitting on the floor · any = not checked */
const POSTURE_SAY = { stand: "Stand up tall", up: "Keep your back upright", bent: "Stand, and bend forward from your hips",
  floor: "Get down into position on the floor", sit: "Sit down on the floor", hips: "Step back so I can see your hips" };
const POSTURE = {};
const posture = (kind, names) => names.split(",").forEach(n => POSTURE[n] = kind);
posture("stand", "Lateral Squat Walk,Calf Raise,Single-leg Calf Raise,Standing Leg Circle,Standing Oblique Crunch,Bottle Upright Row,Step Touch,Skater Step,Skater Hop,Fast Feet,Invisible Jump Rope,Dance Cardio,Shoulder Rolls,Hip Circles,Torso Twist,Ankle Circles,Side Bend Reach,Heel Digs,Arm Swings,Good Morning,Toe Touch Reach,Standing Mountain Climber,Standing Cross Crunch");
posture("up", "Tuck Jump,Arm Pulses,Arm Circles,Neck Rolls,Wrist Circles,Wall Shoulder Tap,Wall Push-up,Sit-to-Stand Squat,Kneeling Squat,Hanging Knee Raise,Pull-up,Towel Pulldown,Bottle Triceps Extension,Inchworm,Wall Angel");
posture("bent", "Bottle Kickback,Backpack Row,Bent-over Bottle Row,One-arm Backpack Row");
posture("floor", "Side-lying Inner Thigh Lift,Fire Hydrant,Fire Hydrant Pulse,Clamshell,Side Plank Clamshell,Glute Bridge March,Marching Hip Thrust,Glute Bridge Pulse,Bent-knee Kickback Pulse,Donkey Kick Pulse,Bridge Walkout,Towel Hamstring Curl,Bird-Dog,Plank Reach,Plank Shoulder Tap,Heel Touch,Lying Side Crunch,Bent-knee Leg Lower,Reverse Crunch,Toe Tap,Toe Reach Crunch,Superman Hold,Plank Hip Dip,Plank Jack Step,Floor Triceps Press-up,Prone Y Raise,Reverse Snow Angel,Bottle Floor Fly,Flutter Kick,Scissor Kick,Cat-Cow,Floor Bottle Press,Table Row,Renegade Row,Mountain Climber,Cross-body Mountain Climber,Plank Knee to Elbow,Bicycle Crunch,Straight-leg Kickback,Side-lying Leg Raise");
posture("sit", "Russian Twist,Weighted Russian Twist");
posture("any", "Bottle Reverse Fly,Step-back Burpee,Burpee,Squat Thrust,Incline Push-up,Pike Push-up,Incline Shoulder Tap,World's Greatest Stretch");
const POSTURE_BY_TYPE = { squat: "stand", lunge: "stand", sidelunge: "stand", kneeup: "stand", kick: "stand", curl: "stand", press: "stand", raise: "stand", jacks: "stand", extend: "stand", legapart: "stand",
  pulse: "up", sqhold: "up", wallsit: "up", kneeext: "up", hinge: "up", dip: "up",
  pushup: "floor", bridge: "floor", bridgehold: "floor", floorkick: "floor", deadbug: "floor", crunch: "floor", situp: "floor", legraise: "floor", plank: "floor" };
const postureOf = n => POSTURE[n] || POSTURE_BY_TYPE[EX[n] && EX[n].c] || "any";
/* what to do to get into position, or "" when you are in it */
function postureFix(name, lm) {
  const want = postureOf(name); if (want === "any") return "";
  if (lm[23].visibility < .4 && lm[24].visibility < .4) return POSTURE_SAY.hips;
  const s = sh(lm), h = hp(lm), torso = fDist(s, h), tilt = lean(lm), upright = s.y < h.y;
  const knee = [25, 26].filter(i => lm[i].visibility > .4).map(i => lm[i].y - h.y);
  const onFeet = !knee.length || Math.max(...knee) > .35 * torso;                       /* at least one knee well below the hips */
  const kneeLow = knee.length && Math.max(...knee) > .6 * torso;
  const ok = want === "stand" ? upright && tilt < 40 && onFeet
    : want === "up" ? upright && tilt < 50
    : want === "bent" ? tilt > 25 && onFeet && s.y < h.y + .3 * torso
    : want === "sit" ? upright && !kneeLow
    : tilt > (/Thrust/.test(name) ? 35 : 45) || Math.abs(h.y - s.y) < .8 * fDist(lm[11], lm[12]);   /* floor, seen from the side or head-on */
  return ok ? "" : POSTURE_SAY[want];
}

/* Small rules for single movements: [true when right, what to say] */
const armsOut = (l, u) => [11, 12].every(i => Math.abs(l[i + 4].y - l[i].y) < .8 * u);
const ZONES = {
  "Arm Pulses": [armsOut, "Hold both arms out at shoulder height"], "Arm Circles": [armsOut, "Hold both arms out at shoulder height"],
  "Bottle Upright Row": [l => wr(l).y > l[0].y, "Keep the bottles below your chin"],
  "Russian Twist": [(l, u) => fDist(l[15], l[16]) < 1.3 * u, "Keep your hands together"], "Weighted Russian Twist": [(l, u) => fDist(l[15], l[16]) < 1.3 * u, "Keep your hands together"],
  "Calf Raise": [l => [[23, 25, 27], [24, 26, 28]].some(([a, b, c]) => l[b].visibility < .4 || l[c].visibility < .4 || fAngle(l[a], l[b], l[c]) > 150), "Keep your legs straight"]
};

/* What the arm (or leg) must look like while the rep happens. p = the side of the body being read. */
const torsoOf = lm => Math.max(.05, fDist(sh(lm), hp(lm)));
function techniqueFlags(name, type, lm, p, T) {
  const s = lm[p.s], e = lm[p.e], w = lm[p.w];
  if (type === "curl" && e.y - s.y < .3 * T) return ["Keep your elbows down by your sides"];
  if (type === "raise" && w.y < lm[0].y - .35 * T) return ["Only up to shoulder height"];
  if (type === "dip" && w.y < s.y + .3 * T) return ["Put your hands on the chair behind you"];
  if (name === "Bottle Triceps Extension" && e.y > s.y) return ["Keep your elbows up by your head"];
  if (name === "Bottle Kickback" && fAngle(e, s, lm[p.h]) > 55) return ["Keep your elbows up by your ribs"];
  return [];
}
/* The finishing position a rep must reach: [true when there, what to say] */
function finishOf(name, type) {
  if (name === "Floor Bottle Press") return [(lm, p, T) => lm[p.w].y < lm[p.s].y - .25 * T, "Press straight up"];
  if (type === "press" && name !== "Towel Pulldown") return [(lm, p) => lm[p.w].y < lm[0].y, "Press up above your head"];
  if (type === "raise") return [(lm, p) => fAngle(lm[p.s], lm[p.e], lm[p.w]) > 130, "Keep your arms straight"];
  if (type === "extend" && !/Bottle/.test(name)) return [(lm, p, T) => Math.abs(lm[p.w].y - lm[p.s].y) < .5 * T, "Punch out at shoulder height"];
  return null;
}
/* Things that must stay where they are during a rep: [body point, measured from, how far it may move (in body lengths), what to say] */
function anchorsOf(name, type, p) {
  const list = [], hipsStill = [null, 0, .35, "Keep your body still, move only your arms"];
  if (["curl", "press", "raise", "row"].includes(type) && !/Floor|Renegade|Table|Pull/.test(name)) list.push(hipsStill);
  if (type === "curl" || /Bottle (Kickback|Triceps)/.test(name)) list.push([p.e, p.s, .35, "Keep your elbows still"]);
  if (type === "pushup" || type === "dip") list.push([p.w, 0, .5, "Keep your hands planted"]);
  return list;
}

/* where a point is, measured from another body point (from = 0: in the picture; i = null: the hips) */
const anchorAt = (lm, i, from) => i == null ? hp(lm) : from ? { x: lm[i].x - lm[from].x, y: lm[i].y - lm[from].y } : { x: lm[i].x, y: lm[i].y };

/* ---- the tracker: one per set. Feed it every frame with frame(landmarks, timeMs). ---- */
class FormTracker {
  constructor(name) { this.name = name; this.cfg = formOf(name); this.reset(); }
  reset() {
    Object.assign(this, { reps: 0, clean: 0, partial: 0, flags: {}, phase: 0, hit: false, maxP: 0, sm: null, repFlags: new Set(), flagFrames: {},
      depthSum: 0, goodSecs: 0, activeSecs: 0, swings: 0, movedAt: null, w: null, trail: [], badSecs: 0, totSecs: 0, seenSecs: 0, last: null, angle: null, startT: 0, bad: false });
    this.begin();
  }
  /* Forget the half-done rep (after "Go", a break, or losing sight of you). Counts are kept. */
  begin() {
    Object.assign(this, { phase: 0, hit: false, top: false, base: null, sm: null, w: null, trail: [], hint: null, moving: false, p: 0,
      bad: false, badSecs: 0, lostSecs: 0, repAt: 0, swingAt: null, half: 0, run: 0, halfAt: 0, blocked: false, side: null });
  }
  /* One back-and-forth detector: true each time the value turns round after moving at least "amp". */
  swing(v, amp) {
    const w = this.w || (this.w = { lo: v, hi: v, dir: 0 });
    w.lo = Math.min(w.lo, v); w.hi = Math.max(w.hi, v);
    if (w.dir >= 0 && v < w.hi - amp) { w.dir = -1; w.lo = v; return true; }
    if (w.dir <= 0 && v > w.lo + amp) { w.dir = 1; w.hi = v; return true; }
    return false;
  }
  frame(lm, t) {
    const ev = [], dt = this.last == null ? 0 : Math.min(.25, (t - this.last) / 1000); this.last = t; this.totSecs += dt;
    this.moving = false;
    if (!lm || !lm.some(p => p.visibility > .5)) { this.lost(dt); ev.push({ k: "nobody" }); return ev; }
    const c = this.cfg; if (!c) return ev;
    if (!canSee(this.name, lm)) { this.lost(dt); ev.push({ k: "hidden", text: showMe(this.name) }); return ev; }
    this.lostSecs = 0; this.seenSecs += dt; this.blocked = false;
    /* the position is checked before a rep starts (a sit-up changes it on the way up) */
    const tips = ["situp", "crunch", "legraise"].includes(c.type);      /* these lift your back on purpose */
    if (c.kind === "move" || (c.kind === "reps" && !this.phase && (!tips || !this.top || this.p < .15)) || (c.kind === "hold" && POSTURE_BY_TYPE[c.type])) {
      const fix = postureFix(this.name, lm);
      if (fix) { this.postBad = (this.postBad || 0) + dt; if (this.postBad > .25) return this.wrong(fix, t, ev); }
      else this.postBad = 0;
    }
    if (c.kind === "move") return this.moveFrame(lm, t, dt, ev);

    const m = c.measure(lm); if (!m) { this.lost(dt); ev.push({ k: "hidden", text: showMe(this.name) }); return ev; }
    this.angle = m.a;
    if (c.kind === "hold") return this.holdFrame(lm, m, t, dt, ev);
    return this.repFrame(lm, m, t, dt, ev);
  }

  /* half a second without seeing you cancels the rep in progress */
  lost(dt) { this.hint = null; this.blocked = true; if ((this.lostSecs += dt) > .5) { this.phase = 0; this.top = false; this.sm = null; this.w = null; this.swingAt = null; this.half = 0; this.run = 0; } }
  /* wrong position: say what to do and forget the movement so far */
  wrong(text, t, ev) {
    this.blocked = true; this.hint = { text, good: false };
    this.phase = 0; this.top = false; this.sm = null; this.w = null; this.swingAt = null; this.half = 0; this.run = 0; this.trail = [];
    if (t - (this.wrongAt == null ? -1e9 : this.wrongAt) > 6000) { this.wrongAt = t; ev.push({ k: "cue", text, warn: true }); }
    return ev;
  }

  /* walking across the picture? (hips travelled far in the last second) */
  walking(lm, t) {
    if (TRAVELS.test(this.name)) return false;
    const x = (lm[23].visibility > .3 ? (lm[23].x + lm[24].x) / 2 : (lm[11].x + lm[12].x) / 2);
    this.trail.push({ x, t }); while (this.trail[0].t < t - 900) this.trail.shift();
    return Math.abs(this.trail[0].x - x) > .9 * unitOf(lm);
  }

  /* movement exercises: in position, big enough, at a human speed, in one spot, and repeated */
  moveFrame(lm, t, dt, ev) {
    const c = this.cfg;
    if (this.name === "Heel Touch") return this.heelFrame(lm, t, dt, ev);
    if (this.walking(lm, t)) { this.w = null; this.sm = null; this.half = 0; this.run = 0; this.blocked = true; this.hint = { text: "Stay in one spot", good: false }; return ev; }
    const zone = ZONES[this.name];
    if (zone && !zone[0](lm, unitOf(lm))) return this.wrong(zone[1], t, ev);
    const raw = c.sig(lm, unitOf(lm));
    this.sm = this.sm == null ? raw : this.sm * .5 + raw * .5;
    if (this.swingAt == null) this.swingAt = t;
    if (this.swing(this.sm, c.amp) && t - this.repAt > 250) {
      this.repAt = this.swingAt = this.movedAt = t; this.swings++; this.moving = true;
      if (t - this.halfAt > 4000) { this.half = 0; this.run = 0; }        /* too long apart: not the same movement */
      this.halfAt = t;
      if (++this.half >= c.per) {
        this.half = 0;
        /* counted reps are at least 1.2 seconds apart, so quick shuffling cannot race to the end of the set */
        if (EX[this.name] && EX[this.name].unit === "r") { if (t - (this.countAt || -1e9) < 1200) return ev; this.countAt = t; }
        this.run++;
        /* one stray movement never counts: the first rep is added when a second one follows it */
        for (let i = this.run === 2 ? 2 : this.run > 2 ? 1 : 0; i > 0; i--) { this.reps++; this.clean++; ev.push({ k: "rep", clean: true, n: this.reps }); }
      }
    }
    this.hint = t - this.swingAt > 3500 ? { text: "Make the movement bigger", good: false } : { text: "Good, keep moving", good: true };
    if (!this.hint.good && t - (this.bigAt || 0) > 8000) { this.bigAt = t; ev.push({ k: "cue", text: "Make the movement bigger", warn: true }); }
    this.blocked = this.movedAt == null || t - this.movedAt > 3500;       /* timed sets: the clock waits for you */
    if (this.movedAt != null && t - this.movedAt < 2000) this.activeSecs += dt;
    return ev;
  }

  /* a rep = one hand really reaching its heel while the other hand is clearly further away, left and right in turn */
  heelFrame(lm, t, dt, ev) {
    const shin = Math.max(.05, fDist(lm[25], lm[27]), fDist(lm[26], lm[28]));
    const l = fDist(lm[15], lm[27]) / shin, r = fDist(lm[16], lm[28]) / shin;
    const side = l < .4 && r - l > .25 ? "L" : r < .4 && l - r > .25 ? "R" : null;
    if (side && side !== this.touched && t - (this.countAt || -1e9) >= 1200) {
      this.touched = side; this.countAt = this.movedAt = t; this.moving = true;
      this.reps++; this.clean++; ev.push({ k: "rep", clean: true, n: this.reps });
    }
    this.blocked = this.movedAt == null || t - this.movedAt > 3500;
    if (!this.blocked) this.activeSecs += dt;
    this.hint = this.blocked ? { text: "Reach one hand to your heel, then the other", good: false } : { text: "Good, now the other side", good: true };
    return ev;
  }

  holdFrame(lm, m, t, dt, ev) {
    /* still = your shoulders have not moved much in the last second */
    const p = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2, t };
    this.trail.push(p); while (this.trail[0].t < t - 1000) this.trail.shift();
    const still = fDist(this.trail[0], p) < .45 * unitOf(lm);
    const good = m.good && still, f = !m.good ? m.flags[0] : "Hold still";
    this.blocked = !good;
    this.hint = good ? { text: "Perfect, hold it", good: true } : { text: f, good: false };
    if (good) { this.goodSecs += dt; this.badSecs = 0; this.bad = false; }
    else if ((this.badSecs += dt) > 1 && !this.bad) { this.bad = true; this.flags[f] = (this.flags[f] || 0) + 1; ev.push({ k: "cue", text: f, warn: true }); }
    return ev;
  }

  repFrame(lm, m, t, dt, ev) {
    const c = this.cfg;
    /* read the same side of the body for the whole rep */
    const best = pickSides(lm, c.type === "squat" || c.type === "lunge" ? ["s", "h", "k"] : ["s", "e", "w"], "best");
    if (!this.phase || !this.side) this.side = best ? best[0].p : SIDES.L;
    const side = this.side, T = torsoOf(lm), finish = finishOf(this.name, c.type);
    m.flags = m.flags.concat(techniqueFlags(this.name, c.type, lm, side, T));
    const keep = c.fast ? .2 : .45;      /* the points are already steadied in camera.js */
    this.sm = this.sm == null ? m.a : this.sm * keep + m.a * (1 - keep);
    if (this.swing(this.sm, 12)) this.movedAt = t;
    if (this.movedAt != null && t - this.movedAt < 2500) this.activeSecs += dt;
    this.blocked = this.movedAt == null || t - this.movedAt > 3500;
    const p = this.p = (c.s - this.sm) / (c.s - c.t);
    const legs = c.type === "squat" || c.type === "lunge", deep = TOO_DEEP[c.type] ? (c.s - TOO_DEEP[c.type]) / (c.s - c.t) : 99;
    const hip = legs ? mid(lm[23], lm[24]) : null, foot = legs ? mid(lm[27], lm[28]) : null;
    const home = () => this.base = { y: hip.y, x: foot.x, leg: Math.max(.05, Math.abs(foot.y - hip.y)) };

    if (!this.phase) {
      if (p < .3) {
        this.top = true; if (legs) home();
        this.anchors = anchorsOf(this.name, c.type, side).map(([i, from, max, text]) => ({ i, from, max, text, T, at: anchorAt(lm, i, from) }));
      }
      if (this.top && p > .4) {
        Object.assign(this, { phase: 1, top: false, hit: false, maxP: 0, startT: t, zone: 0, tooDeep: 0, drop: 0, moved: 0, badFor: {}, said: new Set() });
      } else {
        this.hint = this.top ? { text: legs || c.type === "pushup" ? "Good. Go down" : "Good. Start your rep", good: true }
          : { text: legs ? "Stand up straight first" : "Go back to the start", good: false };
        return ev;
      }
    }

    /* --- inside a rep --- */
    this.moving = Math.abs(p - this.maxP) > .15;
    this.maxP = Math.max(this.maxP, p);
    if (legs && this.base) {
      this.drop = Math.max(this.drop, (hip.y - this.base.y) / this.base.leg);
      if (!TRAVELS.test(this.name)) this.moved = Math.max(this.moved, Math.abs(foot.x - this.base.x) / this.base.leg);
    }
    (this.anchors || []).forEach(a => { if (fDist(anchorAt(lm, a.i, a.from), a.at) > a.max * a.T) m.flags.push(a.text); });
    const there = !finish || finish[0](lm, side, T);
    /* coming back up before you were low (or high) enough: say so straight away */
    if (!this.hit && this.maxP >= .55 && p < this.maxP - .2 && !this.said.has("short")) { this.said.add("short"); ev.push({ k: "cue", text: c.low, warn: true }); }
    m.flags.forEach(f => {
      this.badFor[f] = (this.badFor[f] || 0) + dt;
      if (this.badFor[f] >= .4 && !this.said.has(f)) { this.said.add(f); ev.push({ k: "cue", text: f, warn: true }); }
    });
    if (p > deep) { this.tooDeep += dt; if (this.tooDeep >= .3 && !this.said.has("deep")) { this.said.add("deep"); ev.push({ k: "cue", text: "Too low, come up a little", warn: true }); } }
    else if (p >= 1 && there) { this.zone += dt; if (!this.hit && this.zone >= (c.fast ? .03 : .1)) { this.hit = true; ev.push({ k: "depth" }); } }

    this.hint = m.flags.length ? { text: m.flags[0], good: false }
      : p > deep ? { text: "Too low. Go higher", good: false }
      : p >= 1 && !there && !this.hit ? { text: finish[1], good: false }
      : p >= 1 ? { text: "Stop! Good. Now back", good: true }
      : this.hit ? { text: "Good. Finish the rep", good: true }
      : { text: c.low, good: false };

    if (p < Math.max(.15, Math.min(.3, this.maxP - .7))) {   /* back far enough: you need not lock out perfectly */
      this.phase = 0; this.top = true;
      if (t - this.startT < (c.fast ? 250 : 700)) return ev;      /* too quick to be a real rep: a jitter or a twitch */
      const fault = Object.keys(this.badFor).find(f => this.badFor[f] >= .4);
      const no = !this.hit ? (finish && this.maxP >= 1 ? finish[1] : c.low) : this.tooDeep >= .3 ? "Too low" : fault ? fault
        : legs && this.drop < .09 ? "Lower your hips, not just your legs" : legs && this.moved > .4 ? "Keep your feet in one spot" : "";
      if (no) { this.partial++; this.flags[no] = (this.flags[no] || 0) + 1; ev.push({ k: "partial", text: no + ". Not counted." }); }
      else { this.reps++; this.clean++; this.depthSum += Math.min(1.3, this.maxP); ev.push({ k: "rep", clean: true, n: this.reps }); }
    }
    return ev;
  }
  /* The result of this set, kept as proof. */
  summary() {
    const tot = this.totSecs || 0;
    return { n: this.name, mode: this.cfg ? this.cfg.kind : "seen", counted: this.reps, clean: this.clean, partial: this.partial, flags: Object.assign({}, this.flags),
      depth: this.reps ? Math.round(this.depthSum / this.reps * 100) : 0, activeSecs: +this.activeSecs.toFixed(1), goodSecs: +this.goodSecs.toFixed(1), totSecs: +tot.toFixed(1), seenPct: tot ? Math.round(this.seenSecs / tot * 100) : 0 };
  }
}