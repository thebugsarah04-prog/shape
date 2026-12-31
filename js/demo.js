/* ==========================================================================
   demo.js  -  the "heads up" before each exercise: a small moving stick figure and
   one sentence that says how to get into position. Drawn by code, so it works offline.
   TUNING: add a sentence in HOW, or point an exercise at another figure in FIGURES.
   ========================================================================== */
"use strict";

const { howTo, figureOf, DemoView } = (() => {

/* ---- how to get into position ---- */
const HOW = {
  /* warm-ups */
  "Easy March": "Stand tall, arms relaxed, and march gently on the spot.",
  "Arm Circles": "Stand with both arms straight out to the sides and draw circles.",
  "Cat-Cow": "Get on your hands and knees. Round your back up, then let it dip.",
  "Shoulder Rolls": "Stand tall, arms loose by your sides, and roll your shoulders in circles.",
  "Hip Circles": "Put your hands on your hips, feet apart, and circle your hips.",
  "Torso Twist": "Stand with feet apart, arms loose, and turn side to side.",
  "Leg Swings": "Hold a wall with one hand and swing the outside leg forward and back.",
  "Ankle Circles": "Stand on one foot, lift the other and circle the ankle.",
  "Overhead Reach": "Stand tall and raise both arms up over your head.",
  "Side Bend Reach": "Feet apart, one arm overhead, and lean to the other side.",
  "Neck Rolls": "Relax your shoulders and roll your head in a slow half circle.",
  "Knee Hugs": "Stand tall and pull one knee up to your chest with both hands.",
  "Half Squat Reach": "Feet apart. Sit down a little, then stand and reach up.",
  "Toe Touch Reach": "Stand with soft knees, fold down toward your toes, then roll up.",
  "Wrist Circles": "Arms in front of you, circle your wrists.",
  "Heel Digs": "Stand tall and tap one heel out in front, then the other.",
  "Arm Swings": "Arms out, swing them open and then cross them in front.",
  "Inchworm": "Stand, fold down, walk your hands out to a plank and back.",
  "World's Greatest Stretch": "Step into a long lunge, hands down, then reach one arm up.",
  "Hip Opener March": "Stand tall, lift one knee up and out to the side.",
  /* thighs and glutes */
  "Supported Squat": "Hold the back of a sturdy chair with both hands, feet shoulder-width, then sit your hips back.",
  "Sit-to-Stand Squat": "Sit on a chair, arms crossed on your chest, then stand up.",
  "Chair Squat to Tap": "Stand just in front of a chair, arms forward, and lower until you lightly touch it.",
  "Bodyweight Squat": "Feet shoulder-width, arms out in front, sit your hips back and down.",
  "Wall Squat Slide": "Lean your back on a wall, feet a step forward, and slide down.",
  "Split Squat": "Hands on your hips, one foot far in front, and drop the back knee.",
  "Seated Leg Extension": "Sit tall on a chair and straighten one knee.",
  "Calf Raise": "Stand tall and lift your heels so you are on your toes.",
  "Donkey Kick": "Get on your hands and knees, then push one heel up to the ceiling.",
  "Fire Hydrant": "Get on your hands and knees, then lift one knee out to the side.",
  "Clamshell": "Lie on your side, knees bent, feet together, and open the top knee.",
  "Good Morning": "Hands behind your head, soft knees, tip forward from your hips with a flat back.",
  "Glute Bridge": "Lie on your back, knees bent, feet flat, and push your hips up.",
  "Dead Bug": "Lie on your back, arms up, knees bent in the air. Lower one leg and the other arm.",
  /* arms and upper body: what the camera wants to see */
  "Bottle Curl": "Stand side-on, elbows touching your sides. Only your forearms move.",
  "Bottle Hammer Curl": "Stand side-on, palms facing each other, elbows touching your sides.",
  "Alternating Bottle Curl": "Stand side-on, elbows by your sides, curl one arm at a time.",
  "Slow Bottle Curl": "Stand side-on, elbows pinned, take four slow seconds to lower.",
  "Zottman Curl": "Stand side-on, elbows pinned. Curl palms up, lower palms down.",
  "Bottle Overhead Press": "Stand side-on, bottles at your shoulders, then push right up above your head.",
  "Bottle Arnold Press": "Stand side-on, bottles in front of your chin, turn your palms and push above your head.",
  "Curl to Press": "Stand side-on, curl to your shoulders, then push above your head.",
  "Bottle Lateral Raise": "Face the camera, straight arms, lift out to the sides up to your shoulders.",
  "Bottle Front Raise": "Stand side-on, straight arms, lift forward up to your shoulders.",
  "Bottle Kickback": "Side-on, bend forward, elbows up by your ribs, then straighten your arms back.",
  "Bottle Triceps Extension": "Side-on, elbows pointing up by your ears, lower the bottle behind your head, then straighten.",
  "Chair Dip": "Side-on, hands on the chair behind you, bend your elbows to lower your hips.",
  "Bench Dip": "Side-on, hands on the chair behind you, legs long, bend your elbows to lower.",
  "Backpack Row": "Side-on, bend forward with a flat back, pull the bag to your ribs.",
  "Bird-Dog": "On hands and knees, reach one arm forward and the other leg back."
};

/* ---- the figure. Points are [x, y] in a box 100 wide, 100 high; the floor is at 92. ----
   h head, s shoulders, e elbow, w hand, p hips, k knee, a foot. A "2" means the far side. */
const xy = t => t.split(",").map(Number);
/* side view: "head shoulder elbow hand hips knee foot", then the far arm and far leg if they differ */
const V = (str, o) => {
  const [h, s, e, w, p, k, a] = str.split(" ").map(xy), r = { h, s, e, w, p, k, a, e2: e, w2: w, k2: k, a2: a, s2: s, p2: p };
  Object.keys(o || {}).forEach(j => r[j] = xy(o[j]));
  return r;
};
/* front view: give one side, the other side is its mirror */
const flip = q => [100 - q[0], q[1]];
const F = (o, extra) => {
  const r = { h: [50,16], s: [42,28], e: [38,41], w: [37,54], p: [45,54], k: [43,73], a: [41,92] };
  Object.keys(o || {}).forEach(j => r[j] = xy(o[j]));
  ["s","e","w","p","k","a"].forEach(j => r[j + "2"] = flip(r[j]));
  Object.keys(extra || {}).forEach(j => r[j] = xy(extra[j]));
  return r;
};

/* ---- standing, side view ---- */
const ST  = V("50,16 50,28 50,41 51,54 50,54 50,73 50,92");
const FWD = "50,16 50,28";                                   /* head and shoulders of someone standing */
const arms = (e, w, o) => V(`50,16 50,28 ${e} ${w} 50,54 50,73 50,92`, o);
const SQ0 = arms("62,29", "74,30"), SQ = V("53,34 50,45 62,47 74,46 36,68 58,72 50,92"), HALF = V("52,25 50,37 62,39 74,39 43,61 56,73 50,92");
const hug = (q, x) => Object.assign({}, q, { e: [q.s[0] + 4, q.s[1] + 13], e2: [q.s[0] + 4, q.s[1] + 13], w: [q.s[0] + 11, q.s[1] + 6], w2: [q.s[0] + 11, q.s[1] + 6] });
const hipsHands = o => Object.assign({}, o, { e: [o.s[0] - 9, o.s[1] + 13], w: [o.p[0], o.p[1] - 2], e2: [o.s[0] - 9, o.s[1] + 13], w2: [o.p[0], o.p[1] - 2] });
const SPLIT = V("50,19 50,31 41,44 50,55 50,57 63,73 66,92", { k2: "39,74", a2: "30,92" });
const LUNGE = V("50,30 50,42 41,55 50,66 50,68 68,70 68,92", { k2: "46,87", a2: "30,90" });
const UPKNEE = V("50,16 50,28 41,40 50,52 50,54 68,55 66,74", { k2: "50,73", a2: "50,92" });
const onChair = q => Object.assign({}, q, { k2: [38, q.p[1] + 12], a2: [22, 72] });
const toes = q => { const r = {}; Object.keys(q).forEach(j => r[j] = [q[j][0], q[j][1] - (j[0] === "a" ? 5 : 7)]); r.a = [52, 87]; r.a2 = [52, 87]; return r; };
const JUMP = (() => { const q = arms("56,16", "58,4"), r = {}; Object.keys(q).forEach(j => r[j] = [q[j][0], q[j][1] - 8]); r.h = [50, 8]; return r; })();
const BENT = V("76,38 66,43 68,56 70,68 42,56 52,73 50,92");                   /* bent over, arms hanging */
const hinge = (w, e) => V(`76,37 66,42 ${e} ${w} 42,56 50,73 50,92`);
/* ---- on the floor, side view. Head on the left. ---- */
const LIE = V("14,86 25,88 38,90 50,90 52,88 66,70 72,90");
const both2 = (base, o) => { const r = Object.assign({}, base); Object.keys(o).forEach(j => r[j] = xy(o[j]));
  ["s","e","w","p","k","a"].forEach(j => { if (o[j] && !o[j + "2"]) r[j + "2"] = r[j]; }); return r; };
const lie = o => both2(LIE, o);
const BR = lie({ p: "50,70", k: "68,68" });
const FOURS = V("23,52 33,60 33,75 33,90 62,60 62,90 78,90");
const PLANK = V("18,66 28,70 30,88 20,89 55,76 70,82 86,90");
const HIGH = V("22,50 31,58 31,74 31,90 57,72 72,81 87,90");
const LOW = V("18,72 28,77 42,77 31,90 56,83 72,87 87,90");
const KHIGH = V("22,50 31,58 31,74 31,90 55,74 68,90 84,86");
const KLOW = V("18,72 28,77 42,77 31,90 52,85 68,90 84,86");
const PRONE = V("17,86 28,87 16,87 5,87 55,88 73,89 90,89");
const SITF = V("34,52 37,63 45,70 55,66 44,87 62,72 72,90");                   /* sitting, leaning back */
/* ---- seen from the front or from your head ---- */
const FR = F();
const WIDE = F({ p: "45,54", k: "33,72", a: "29,92", e: "43,38", w: "49,34" });
const WIDELOW = F({ h: "50,30", s: "42,42", e: "43,52", w: "49,48", p: "45,68", k: "28,73", a: "29,92" });
const HEADON = F({ h: "50,54", s: "39,64", e: "37,77", w: "36,90", p: "45,62", k: "42,90", a: "40,88" });
const SIDELIE = V("13,78 24,82 20,90 34,90 52,86 68,80 74,90");               /* lying on your side, facing the camera */
const side = o => Object.assign({}, SIDELIE, Object.keys(o).reduce((r, j) => (r[j] = xy(o[j]), r), {}));
const FEET = F({ k: "47,73", a: "47,92" });                    /* feet together */
const MILD = V("51,19 49,31 61,33 73,33 46,56 53,74 50,92");     /* a small bend */
const armsOut = F({ e: "28,29", w: "14,30" });
const armsUp = F({ e: "37,15", w: "44,3" });

/* ---- one entry per picture: [view, position 1, position 2, ...]. view: s side, f front, h from your head ---- */
const FIG = {
  squat: ["s", SQ0, SQ], halfsquat: ["s", SQ0, HALF], pulse: ["s", MILD, SQ], squathold: ["s", HALF, HALF],
  narrowsquat: ["s", SQ0, SQ], squatreach: ["s", SQ, arms("52,14", "54,1")], speed: ["s", SQ0, HALF],
  holdsquat: ["s", arms("62,36", "72,44"), Object.assign({}, SQ, { e: [60,54], e2: [60,54], w: [72,52], w2: [72,52] })],
  sitstand: ["s", V("40,34 40,46 46,54 44,48 36,70 56,70 56,92"), arms("56,39", "48,34")],
  wallslide: ["s", V("30,16 30,28 30,41 31,54 30,54 44,73 48,92"), V("30,31 30,43 34,55 46,66 30,69 50,70 50,92")],
  wallsit: ["s", V("30,31 30,43 34,55 46,66 30,69 50,70 50,92"), V("30,31 30,43 34,55 46,66 30,69 50,70 50,92")],
  wallsitcalf: ["s", V("30,31 30,43 34,55 46,66 30,69 50,70 50,92"), V("30,28 30,40 34,52 46,63 30,66 50,66 52,86")],
  backsquat: ["s", hug(ST), hug(SQ)], squatcalf: ["s", SQ, toes(arms("62,29", "74,30"))], jumpsquat: ["s", SQ, JUMP],
  sidekick: ["f", WIDELOW, F({ e: "43,38", w: "49,34" }, { k2: "70,66", a2: "85,78" })],
  sumo: ["f", WIDE, WIDELOW], sumopulse: ["f", F({ h: "50,25", s: "42,37", e: "43,47", w: "49,43", p: "45,63", k: "30,73", a: "29,92" }), WIDELOW],
  split: ["s", hipsHands(SPLIT), hipsHands(LUNGE)], revlunge: ["s", ST, LUNGE], fwdlunge: ["s", ST, LUNGE],
  walklunge: ["s", ST, LUNGE], kneedrive: ["s", ST, LUNGE, ST, UPKNEE], squatlunge: ["s", SQ, ST, LUNGE], jumplunge: ["s", LUNGE, JUMP, LUNGE],
  chairsplit: ["s", onChair(V("50,19 50,31 41,44 50,55 52,56 64,73 66,92")), onChair(V("50,30 50,42 41,55 50,66 50,68 68,72 66,92"))],
  skatersquat: ["s", ST, V("60,32 56,44 68,46 80,46 40,68 60,72 52,92", { k2: "40,87", a2: "22,82" })],
  curtsy: ["s", hipsHands(ST), hipsHands(LUNGE)],
  curtsykick: ["f", F({ h: "50,28", s: "42,40", e: "33,49", w: "43,62", p: "45,66", k: "34,75", a: "36,92" }, { k2: "46,86", a2: "28,90" }), FR, F({ e: "33,37", w: "43,50" }, { k2: "70,66", a2: "85,78" })],
  sidelunge: ["f", F({ e: "43,38", w: "49,34", a: "26,92", k: "34,73" }), F({ h: "36,30", s: "30,42", e: "36,52", w: "42,48", p: "34,68", k: "22,74", a: "26,92" }, { s2: "44,42", e2: "42,52", w2: "42,48", p2: "44,68", k2: "58,80", a2: "74,92" })],
  squatwalk: ["f", F({ h: "44,24", s: "36,36", e: "37,46", w: "43,42", p: "39,62", k: "29,74", a: "30,92" }), F({ h: "50,24", s: "42,36", e: "43,46", w: "49,42", p: "45,62", k: "30,74", a: "24,92" })],
  calf: ["s", ST, toes(ST)],
  onecalf: ["s", V("50,16 50,28 62,34 74,36 50,54 50,73 50,92", { k2: "48,72", a2: "36,76" }), V("50,9 50,21 62,29 74,36 50,47 50,66 52,87", { k2: "48,65", a2: "36,69" })],
  seatleg: ["s", V("38,28 38,40 42,54 46,64 38,68 60,68 60,92"), V("38,28 38,40 42,54 46,64 38,68 60,68 83,66", { k2: "60,68", a2: "60,92" })],
  kneeup: ["s", ST, UPKNEE], march: ["s", UPKNEE, ST, V("50,16 50,28 60,40 66,30 50,54 50,73 50,92", { k2: "68,55", a2: "66,74" })],
  stepup: ["s", V("44,16 44,28 44,41 45,54 44,54 58,62 62,80", { k2: "42,73", a2: "40,92" }), V("62,4 62,16 62,29 63,42 62,42 62,61 62,80", { k2: "70,58", a2: "62,70" })],
  pistol: ["s", V("50,16 50,28 62,34 74,38 50,54 50,73 50,92", { k2: "68,62", a2: "84,70" }), V("52,36 50,48 62,50 74,46 38,72 58,72 50,92", { k2: "62,74", a2: "86,74" })],

  bridge: ["s", LIE, BR], halfbridge: ["s", BR, BR], bridgepulse: ["s", BR, lie({ p: "50,64", k: "68,66" })], pillow: ["s", LIE, BR], frog: ["s", lie({ k: "64,76", a: "66,90" }), lie({ p: "50,74", k: "64,70", a: "66,90" })],
  bridgemarch: ["s", BR, Object.assign({}, BR, { k2: [62,54], a2: [76,62] })], onebridge: ["s", Object.assign({}, LIE, { k2: [70,72], a2: [88,62] }), Object.assign({}, BR, { k2: [68,56], a2: [86,46] })],
  elevated: ["s", lie({ k: "64,62", a: "78,70" }), lie({ p: "50,70", k: "66,58", a: "78,70" })], oneelevated: ["s", lie({ k: "64,62", a: "78,70", k2: "58,58", a2: "62,40" }), lie({ p: "50,70", k: "66,58", a: "78,70", k2: "60,46", a2: "68,30" })],
  thrust: ["s", V("18,58 26,66 36,70 48,82 44,86 64,70 66,92"), V("18,58 26,66 36,70 46,68 50,68 68,68 68,92")],
  thrustmarch: ["s", V("18,58 26,66 36,70 46,68 50,68 68,68 68,92"), V("18,58 26,66 36,70 46,68 50,68 68,68 68,92", { k2: "62,50", a2: "78,58" })],
  onethrust: ["s", V("18,58 26,66 36,70 48,82 44,86 64,70 66,92", { k2: "60,68", a2: "80,62" }), V("18,58 26,66 36,70 46,68 50,68 68,68 68,92", { k2: "68,52", a2: "86,44" })],
  walkout: ["s", BR, lie({ p: "50,78", k: "70,74", a: "88,90" })], hamcurl: ["s", lie({ p: "50,80", k: "72,80", a: "92,90" }), BR],
  goodmorning: ["s", arms("60,26", "52,16"), hinge("72,36", "74,48")], deadlift: ["s", arms("51,41", "53,54"), hinge("66,68", "66,55")],
  swing: ["s", hinge("46,64", "58,54"), arms("62,30", "75,28")],
  stagger: ["s", V("50,16 50,28 51,41 53,54 50,54 54,73 58,92", { k2: "47,73", a2: "40,92" }), V("76,37 66,42 66,55 66,68 42,56 56,72 58,92", { k2: "44,74", a2: "40,92" })],
  onedeadlift: ["s", arms("51,41", "53,54"), V("76,40 66,43 66,56 66,69 46,54 52,73 50,92", { k2: "28,52", a2: "10,50" })],
  sumodead: ["s", arms("51,41", "53,54"), hinge("66,68", "66,55")],
  squathinge: ["s", arms("40,42", "34,52"), V("68,46 60,52 52,62 40,66 40,70 58,74 50,92"), JUMP],
  donkey: ["s", FOURS, Object.assign({}, FOURS, { k: [78,56], a: [80,40] })], donkeypulse: ["s", Object.assign({}, FOURS, { k: [78,58], a: [80,42] }), Object.assign({}, FOURS, { k: [77,48], a: [79,32] })],
  kickstraight: ["s", FOURS, Object.assign({}, FOURS, { k: [78,54], a: [94,48] })],
  hydrant: ["h", HEADON, F({ h: "50,54", s: "39,64", e: "37,77", w: "36,90", p: "45,62", k: "42,90", a: "40,88" }, { k2: "76,66", a2: "80,82" })],
  hydrantpulse: ["h", F({ h: "50,54", s: "39,64", e: "37,77", w: "36,90", p: "45,62", k: "42,90", a: "40,88" }, { k2: "76,70", a2: "80,86" }), F({ h: "50,54", s: "39,64", e: "37,77", w: "36,90", p: "45,62", k: "42,90", a: "40,88" }, { k2: "77,58", a2: "82,74" })],
  clam: ["f", side({}), side({ k: "66,64" })], sideclam: ["f", V("13,58 24,64 22,88 34,89 50,74 66,84 80,90"), V("13,58 24,64 22,88 34,89 50,74 66,84 80,90", { k: "62,62", a: "78,84" })],
  sideraiseleg: ["f", side({ k: "70,86", a: "88,90" }), side({ k: "70,86", a: "88,90", k2: "68,70", a2: "84,56" })],
  innerthigh: ["f", side({ k: "70,88", a: "88,90", k2: "60,76", a2: "58,90" }), side({ k: "70,80", a: "88,74", k2: "60,76", a2: "58,90" })],
  kickback_st: ["s", V("50,16 50,28 62,32 76,34 50,54 50,73 50,92"), V("54,18 52,30 63,34 76,34 50,54 36,70 22,82", { k2: "50,73", a2: "50,92" })],
  legside: ["f", FEET, F({ k: "47,73", a: "47,92" }, { k2: "68,69", a2: "82,83" })], legcircle: ["f", F({}, { k2: "64,70", a2: "76,86" }), F({}, { k2: "70,68", a2: "84,80" }), F({}, { k2: "68,64", a2: "80,72" })],
  kneelsquat: ["s", V("46,42 46,54 58,58 70,58 40,80 58,90 40,90"), V("56,24 56,36 68,42 80,42 56,62 56,90 38,90")],

  deadbug: ["s", V("14,86 28,87 28,73 28,59 56,87 56,68 72,68"), V("14,86 28,87 18,75 6,72 56,87 72,80 90,83", { e2: "28,73", w2: "28,59", k2: "56,68", a2: "72,68" })],
  birddog: ["s", FOURS, Object.assign({}, FOURS, { e: [20,57], w: [6,55], k: [77,58], a: [93,57] })],
  plankreach: ["s", PLANK, Object.assign({}, PLANK, { e: [17,62], w: [4,60] })],
  crunch: ["s", lie({ e: "22,78", w: "14,82" }), lie({ h: "20,70", s: "28,78", e: "34,68", w: "24,68" })],
  heeltouch: ["h", F({ h: "50,68", s: "39,80", e: "33,86", w: "31,90", p: "45,82", k: "38,64", a: "35,90" }), F({ h: "46,68", s: "35,80", e: "33,87", w: "34,90", p: "45,82", k: "38,64", a: "35,90" }, { e2: "57,86", w2: "60,86", s2: "57,80" }),
    F({ h: "50,68", s: "39,80", e: "33,86", w: "31,90", p: "45,82", k: "38,64", a: "35,90" }), F({ h: "54,68", s: "43,80", e: "43,86", w: "40,86", p: "45,82", k: "38,64", a: "35,90" }, { s2: "65,80", e2: "67,87", w2: "66,90" })],
  sidecrunch: ["f", side({ e: "14,72", w: "18,66" }), side({ h: "20,66", s: "30,74", e: "24,60", w: "28,56", k: "62,70", a: "70,82" })],
  plank: ["s", PLANK, PLANK], kneeplank: ["s", V("18,66 28,70 30,88 20,89 52,80 68,90 84,86"), V("18,66 28,70 30,88 20,89 52,80 68,90 84,86")],
  sideplank: ["f", V("16,52 26,60 26,88 36,89 52,74 70,83 88,90"), V("16,52 26,60 26,88 36,89 52,74 70,83 88,90")],
  oblique: ["f", F({ e: "31,20", w: "44,14" }), F({ h: "45,20", s: "37,32", e: "27,48", w: "40,22", p: "45,54", k: "26,52", a: "34,66" }, { s2: "54,30", e2: "68,22", w2: "56,16", p2: "55,54", k2: "57,73", a2: "59,92" })],
  crosscrunch: ["f", F({ e: "31,20", w: "44,14" }), F({ e: "31,20", w: "44,14" }, { s: "44,31", e: "52,48", w: "42,24", k2: "47,52", a2: "53,70" })],
  leglower: ["s", lie({ k: "56,68", a: "74,68" }), lie({ k: "68,76", a: "82,88" })], revcrunch: ["s", lie({ k: "54,68", a: "72,70" }), lie({ p: "46,78", k: "36,64", a: "52,56" })],
  bicycle: ["s", lie({ h: "20,70", s: "28,78", e: "36,66", w: "22,68", k: "42,66", a: "56,66", k2: "70,76", a2: "88,78" }), lie({ h: "20,70", s: "28,78", e: "36,66", w: "22,68", k: "70,76", a: "88,78", k2: "42,66", a2: "56,66" })],
  toetap: ["s", V("14,86 25,88 38,90 50,90 52,88 52,68 70,68"), V("14,86 25,88 38,90 50,90 52,88 62,72 72,89", { k2: "52,68", a2: "70,68" })],
  twist: ["f", F({ h: "50,42", s: "42,54", e: "30,64", w: "26,72", p: "45,86", k: "34,72", a: "37,90" }, { e2: "42,68", w2: "31,74" }), F({ h: "50,42", s: "42,54", e: "58,68", w: "69,74", p: "45,86", k: "34,72", a: "37,90" }, { e2: "70,64", w2: "74,72" })],
  shouldertap: ["h", HEADON, F({ h: "50,54", s: "39,64", e: "37,77", w: "36,90", p: "45,62", k: "42,90", a: "40,88" }, { e2: "66,78", w2: "41,66" })],
  hipdip: ["h", F({ h: "50,54", s: "39,64", e: "33,88", w: "45,89", p: "45,66", k: "42,88", a: "40,90" }, { p: "35,80", p2: "45,76" }), F({ h: "50,54", s: "39,64", e: "33,88", w: "45,89", p: "45,66", k: "42,88", a: "40,90" }), F({ h: "50,54", s: "39,64", e: "33,88", w: "45,89", p: "45,66", k: "42,88", a: "40,90" }, { p: "55,76", p2: "65,80" })],
  plankjack: ["h", F({ h: "50,50", s: "39,60", e: "37,75", w: "36,90", p: "45,62", k: "45,77", a: "45,90" }), F({ h: "50,50", s: "39,60", e: "37,75", w: "36,90", p: "45,62", k: "30,76", a: "18,90" })],
  superman: ["s", PRONE, V("17,74 28,80 16,77 5,72 55,88 73,83 90,76")], situp: ["s", LIE, V("46,52 47,63 58,66 68,70 52,88 66,70 72,90")],
  butterfly: ["s", lie({ k: "64,78", a: "68,90" }), V("46,54 47,65 58,70 68,80 52,88 66,78 68,90")],
  legraise: ["s", lie({ k: "72,86", a: "92,84" }), lie({ k: "56,66", a: "60,44" })],
  flutter: ["s", lie({ k: "70,80", a: "90,76", k2: "70,74", a2: "88,62" }), lie({ k: "70,74", a: "88,62", k2: "70,80", a2: "90,76" })],
  scissor: ["s", lie({ k: "68,76", a: "88,68", k2: "64,64", a2: "76,46" }), lie({ k: "64,64", a: "76,46", k2: "68,76", a2: "88,68" })],
  climber: ["s", HIGH, Object.assign({}, HIGH, { k: [42,78], a: [54,88] })], crossclimber: ["s", HIGH, Object.assign({}, HIGH, { k: [38,74], a: [52,84] })],
  tuckhollow: ["s", V("18,70 27,77 40,76 52,72 48,88 56,70 72,70"), V("18,70 27,77 40,76 52,72 48,88 56,70 72,70")],
  hollow: ["s", V("18,72 27,79 16,72 5,68 50,88 70,81 90,74"), V("18,72 27,79 16,72 5,68 50,88 70,81 90,74")],
  toereach: ["s", lie({ e: "25,74", w: "25,60", k: "52,66", a: "52,44" }), lie({ h: "22,70", s: "30,77", e: "38,64", w: "48,52", k: "52,66", a: "52,44" })],
  bear: ["s", V("23,56 33,64 33,77 33,90 60,64 62,83 78,90"), V("23,56 33,64 33,77 33,90 60,64 62,83 78,90")],
  vtuck: ["s", lie({ e: "16,86", w: "5,86", k: "70,86", a: "90,86" }), V("34,54 39,65 52,68 66,66 48,87 54,66 72,70")],
  vup: ["s", lie({ e: "16,86", w: "5,86", k: "70,86", a: "90,86" }), V("30,56 36,66 48,58 58,48 50,88 64,66 74,46")],
  forearmhigh: ["s", PLANK, HIGH],

  wallpush: ["s", V("42,19 46,30 59,32 72,32 38,55 33,73 28,92"), V("54,21 56,33 54,46 72,32 44,56 36,74 28,92")],
  inclinepush: ["s", V("34,30 41,39 55,51 68,62 33,58 25,75 16,92"), V("51,42 56,52 47,60 68,62 42,66 29,79 16,92")],
  pushup: ["s", HIGH, LOW], kneepush: ["s", KHIGH, KLOW], negpush: ["s", HIGH, V("19,65 29,70 38,79 31,90 56,79 72,84 87,90"), LOW],
  closepush: ["s", HIGH, V("18,72 28,77 44,80 31,90 56,83 72,87 87,90")], diamondknee: ["s", KHIGH, KLOW],
  diamond: ["s", HIGH, LOW], widepush: ["s", KHIGH, KLOW],
  declinepush: ["s", V("20,56 30,62 30,76 30,90 56,66 72,68 88,68"), V("18,74 28,78 42,76 30,90 55,74 72,70 88,68")],
  pike: ["s", V("34,56 38,48 34,69 30,90 56,34 66,62 76,90"), V("22,78 34,68 46,76 30,90 56,42 66,66 76,90")],

  curl: ["s", ST, arms("51,42", "61,31")], altcurl: ["f", F({ e: "40,41", w: "40,32" }, { e2: "62,41", w2: "63,54" }), F({ e: "38,41", w: "37,54" }, { e2: "60,41", w2: "60,32" })],
  curlpress: ["s", ST, arms("51,42", "61,31"), arms("51,15", "52,2")],
  press: ["s", arms("60,37", "59,23"), arms("51,15", "52,2")], arnold: ["f", F({ e: "43,39", w: "45,25" }), F({ e: "33,30", w: "33,17" }), F({ e: "41,15", w: "41,2" })],
  floorpress: ["s", lie({ e: "34,89", w: "33,76" }), lie({ e: "26,75", w: "26,62" })],
  lateral: ["f", FR, armsOut], frontraise: ["s", ST, arms("63,29", "76,29")], armhold: ["f", armsOut, armsOut], pulses: ["f", F({ e: "28,27", w: "14,27" }), F({ e: "28,33", w: "14,34" })],
  kickbackarm: ["s", V("72,36 62,42 49,41 55,53 42,56 52,73 50,92"), V("72,36 62,42 49,41 36,40 42,56 52,73 50,92")],
  triext: ["s", arms("53,15", "41,23"), arms("53,15", "52,2")],
  dip: ["s", V("49,34 48,46 39,56 36,66 44,70 64,70 64,92"), V("49,46 48,58 33,62 36,66 44,82 64,72 64,92")],
  benchdip: ["s", V("49,34 48,46 39,56 36,66 45,71 62,80 80,90"), V("49,46 48,58 33,62 36,66 45,83 62,85 80,90")],
  floortri: ["f", V("16,78 25,82 34,90 24,90 50,87 68,88 86,89", { e2: "30,88", w2: "38,82" }), V("16,62 25,68 29,79 32,90 50,84 68,87 86,89", { e2: "34,78", w2: "42,82" })],
  punch: ["s", arms("52,42", "60,31"), V("52,16 52,28 66,29 81,28 50,54 54,73 58,92", { e2: "50,42", w2: "58,31", k2: "46,73", a2: "40,92" })],
  steppunch: ["f", F({ e: "37,40", w: "45,31" }), F({ e: "37,40", w: "45,31" }, { e2: "70,28", w2: "85,27", k2: "64,73", a2: "72,92" })],

  row: ["s", BENT, V("76,38 66,43 54,42 62,54 42,56 52,73 50,92")],
  onerow: ["s", V("76,38 66,43 66,56 68,68 42,56 52,73 50,92", { e2: "72,55", w2: "78,66" }), V("76,38 66,43 53,40 58,52 42,56 52,73 50,92", { e2: "72,55", w2: "78,66" })],
  pronev: ["s", PRONE, V("17,82 28,84 18,74 8,64 55,88 73,89 90,89")],
  wallangel: ["f", F({ e: "30,40", w: "27,28" }), F({ e: "37,15", w: "41,3" })],
  revfly: ["f", F({ h: "50,34", s: "41,42", e: "41,56", w: "46,68", p: "45,54" }), F({ h: "50,34", s: "41,42", e: "26,42", w: "12,40", p: "45,54" })],
  walltap: ["f", F({ e: "34,38", w: "33,26" }), F({ e: "34,38", w: "33,26" }, { e2: "57,40", w2: "45,29" })],
  inclinetap: ["f", F({ h: "50,34", s: "40,45", e: "38,58", w: "37,70", p: "45,56" }), F({ h: "50,34", s: "40,45", e: "38,58", w: "37,70", p: "45,56" }, { e2: "66,58", w2: "43,47" })],
  floorfly: ["h", F({ h: "50,72", s: "39,82", e: "22,84", w: "8,80", p: "45,78", k: "40,66", a: "38,90" }), F({ h: "50,72", s: "39,82", e: "32,66", w: "47,54", p: "45,78", k: "40,66", a: "38,90" })],
  snowangel: ["h", F({ h: "50,70", s: "39,80", e: "28,86", w: "26,91", p: "45,76", k: "43,84", a: "41,90" }), F({ h: "50,70", s: "39,80", e: "22,74", w: "8,68", p: "45,76", k: "43,84", a: "41,90" }), F({ h: "50,70", s: "39,80", e: "33,62", w: "42,48", p: "45,76", k: "43,84", a: "41,90" })],
  upright: ["f", F({ e: "41,42", w: "47,54" }), F({ e: "28,26", w: "46,33" })],
  downdog: ["s", V("34,70 38,61 30,75 20,90 56,38 66,62 76,90"), V("34,70 38,61 30,75 20,90 56,38 66,62 76,90")],
  pulldown: ["f", F({ e: "35.5,16", w: "30,3" }), F({ e: "26,38", w: "32,24" })],
  tablerow: ["s", V("16,80 27,80 27,66 27,52 52,86 70,88 88,90"), V("16,62 27,64 33,76 27,52 52,78 70,84 88,90")],
  renegade: ["s", HIGH, Object.assign({}, HIGH, { e: [44,48], w: [42,62] })],
  hangknee: ["s", V("50,30 50,40 50,27 50,14 50,62 50,77 50,92"), V("50,30 50,40 50,27 50,14 50,62 65,60 60,76")],
  pullup: ["s", V("50,42 50,52 50,34 50,14 50,76 56,90 42,92"), V("50,18 50,28 62,30 50,14 50,52 58,68 46,78")],

  steptouch: ["f", FR, F({}, { k2: "63,73", a2: "74,92" })], jacks: ["f", FR, F({ e: "30,17", w: "40,4", k: "35,72", a: "25,90" })],
  stepjack: ["f", FR, F({ e: "30,17", w: "40,4" }, { k2: "65,72", a2: "76,90" })], powerjack: ["f", F({ h: "50,24", s: "42,36", e: "40,48", w: "45,56", p: "45,60", k: "38,74", a: "43,92" }), F({ h: "50,20", s: "42,32", e: "30,21", w: "40,8", p: "45,58", k: "29,74", a: "24,92" })],
  buttkick: ["s", ST, V("50,16 50,28 60,40 66,32 50,54 52,73 32,62", { k2: "50,73", a2: "50,92" })],
  skater: ["f", F({ h: "30,24", s: "23,36", e: "26,48", w: "38,54", p: "26,60", k: "20,75", a: "22,92" }, { s2: "38,36", e2: "46,44", w2: "54,48", p2: "36,60", k2: "40,74", a2: "34,86" }), F({ h: "70,24", s: "62,36", e: "54,44", w: "46,48", p: "64,60", k: "60,74", a: "66,86" }, { s2: "77,36", e2: "74,48", w2: "62,54", p2: "74,60", k2: "80,75", a2: "78,92" })],
  fastfeet: ["f", F({ h: "50,22", s: "42,34", e: "34,44", w: "42,50", p: "45,58", k: "38,75", a: "38,86" }, { e2: "66,44", w2: "58,50", k2: "62,76", a2: "62,92" }), F({ h: "50,22", s: "42,34", e: "34,44", w: "42,50", p: "45,58", k: "38,76", a: "38,92" }, { e2: "66,44", w2: "58,50", k2: "62,75", a2: "62,86" })],
  squatpunch: ["s", ST, SQ, V("52,16 52,28 66,29 81,28 50,54 54,73 56,92", { e2: "50,42", w2: "58,31" })],
  burpee: ["s", ST, V("62,46 56,56 62,72 66,89 40,70 58,74 50,92"), HIGH], burpeejump: ["s", ST, V("62,46 56,56 62,72 66,89 40,70 58,74 50,92"), HIGH, V("62,46 56,56 62,72 66,89 40,70 58,74 50,92"), JUMP],
  standclimber: ["s", arms("56,14", "58,2"), V("50,16 50,28 62,36 60,48 50,54 68,55 66,74", { k2: "50,73", a2: "50,92" })],
  dance: ["f", F({ e: "30,22", w: "32,8" }, { k2: "63,73", a2: "72,92" }), F({ e: "36,40", w: "48,44" }), F({ e: "30,34", w: "18,26", k: "37,73", a: "28,92" })],
  rope: ["s", arms("46,42", "58,50"), V("50,9 50,21 46,35 58,43 50,47 52,66 50,85")],
  tuckjump: ["s", ST, V("50,6 50,18 62,28 72,34 50,42 68,40 62,58")],

  catcow: ["s", Object.assign({}, FOURS, { h: [24,68], s: [34,57], p: [60,57] }), Object.assign({}, FOURS, { h: [22,42], s: [33,64], p: [63,62] })],
  overhead: ["f", FR, armsUp], armswing: ["f", F({ e: "27,29", w: "12,30" }), F({ e: "46,38", w: "63,34" })],
  sidebend: ["f", F({}, { e2: "64,15", w2: "56,4" }), F({ h: "36,21", s: "31,33", e: "28,46", w: "30,58" }, { s2: "46,29", e2: "40,13", w2: "24,10" })],
  torsotwist: ["f", F({ s: "46,28", e: "33,36", w: "22,42" }, { s2: "54,28", e2: "42,40", w2: "32,44" }), F({ s: "46,28", e: "58,40", w: "68,44" }, { s2: "54,28", e2: "67,36", w2: "78,42" })],
  heeldig: ["s", ST, V("49,16 49,28 56,40 62,48 49,54 60,72 72,90", { k2: "50,73", a2: "50,92" })],
  kneehug: ["s", ST, V("50,16 50,28 54,42 64,46 50,54 66,48 60,68", { k2: "50,73", a2: "50,92" })],
  toetouch: ["s", ST, V("68,70 62,61 64,74 63,88 44,56 49,74 50,92")],
  legswing: ["s", V("50,16 50,28 62,32 76,34 50,54 66,70 80,84", { k2: "50,73", a2: "50,92" }), V("50,16 50,28 62,32 76,34 50,54 36,70 22,82", { k2: "50,73", a2: "50,92" })],
  inchworm: ["s", ST, V("68,70 62,61 64,74 63,88 44,56 49,74 50,92"), V("32,50 41,58 41,74 41,90 67,72 82,81 96,90")],
  greatest: ["s", V("30,56 38,62 36,76 36,90 58,72 44,74 42,92", { k2: "76,82", a2: "94,90" }), V("30,56 38,62 36,76 36,90 58,72 44,74 42,92", { e2: "38,47", w2: "38,32", k2: "76,82", a2: "94,90" })],
  hipopen: ["f", F({ e: "33,37", w: "43,50" }), F({ e: "33,37", w: "43,50" }, { k2: "73,58", a2: "70,76" })],

  childpose: ["s", V("34,83 44,80 30,88 16,89 68,78 54,90 74,90"), V("30,86 41,82 27,89 13,89 66,80 52,90 72,90")],
  hamstring: ["s", lie({ e: "34,74", w: "44,60", k: "56,66", a: "60,46", k2: "70,89", a2: "90,90" }), lie({ e: "34,74", w: "40,58", k: "50,66", a: "48,46", k2: "70,89", a2: "90,90" })],
  figure4: ["s", lie({ e: "34,78", w: "48,70", k: "56,66", a: "72,70", k2: "64,62", a2: "52,66" }), lie({ e: "34,78", w: "44,66", k: "46,66", a: "62,66", k2: "56,58", a2: "44,62" })],
  quad: ["s", V("50,16 50,28 62,34 74,36 50,54 50,73 50,92", { e2: "42,44", w2: "36,58", k2: "48,73", a2: "36,58" }), V("50,16 50,28 62,34 74,36 50,54 50,73 50,92", { e2: "42,44", w2: "38,54", k2: "48,73", a2: "38,54" })],
  hipflexor: ["s", V("46,30 46,42 50,54 58,62 48,66 68,70 68,90", { k2: "40,90", a2: "20,90" }), V("52,30 52,42 55,54 62,62 55,66 72,70 68,90", { k2: "40,90", a2: "20,90" })],
  butterflysit: ["f", F({ h: "50,40", s: "42,52", e: "37,68", w: "46,86", p: "45,82", k: "22,82", a: "47,90" }), F({ h: "50,44", s: "42,56", e: "35,70", w: "46,87", p: "45,82", k: "20,87", a: "47,90" })],
  cobra: ["s", PRONE, V("24,58 33,66 36,80 28,89 56,88 74,89 90,89")], spinal: ["f", side({ e: "20,68", w: "18,56", k: "52,72", a: "66,78" }), side({ e: "20,68", w: "18,56", k: "48,70", a: "62,76" })],
  forwardfold: ["s", V("38,52 40,64 50,72 60,78 38,88 62,84 86,90"), V("60,68 52,72 64,80 80,84 38,88 62,82 86,90")],
  happybaby: ["s", lie({ e: "34,72", w: "46,56", k: "42,68", a: "50,52" }), lie({ e: "32,74", w: "40,60", k: "36,70", a: "42,54" })],
  needle: ["s", FOURS, V("26,84 36,78 50,86 66,88 62,62 62,90 78,90", { e2: "34,84", w2: "28,90" })],
  tricepstretch: ["f", F({}, { e2: "56,8", w2: "50,24", e: "46,14", w: "52,8" }), F({}, { e2: "52,8", w2: "46,24", e: "42,14", w: "48,8" })],
  doorway: ["f", F({ e: "28,28", w: "27,14" }), F({ h: "54,17", e: "28,28", w: "27,14" })],
  lat: ["s", V("62,34 56,42 70,34 84,28 36,62 48,76 48,92"), V("60,40 52,46 68,38 84,28 30,64 46,76 48,92")],
  legswall: ["s", V("14,86 25,88 38,90 50,90 66,89 68,66 70,44"), V("14,86 25,88 38,90 50,90 66,89 68,66 70,44")],
  kneeschest: ["s", lie({ e: "36,78", w: "46,68", k: "44,68", a: "58,74" }), lie({ e: "34,76", w: "42,66", k: "38,68", a: "52,72" })],
  breathe: ["f", F({ h: "50,36", s: "42,50", e: "34,66", w: "34,80", p: "45,82", k: "25,86", a: "56,89" }), F({ h: "50,32", s: "40,47", e: "33,64", w: "34,80", p: "45,82", k: "25,86", a: "56,89" })],
  calfstretch: ["s", V("56,24 54,36 66,38 78,34 46,60 60,74 60,92", { k2: "34,76", a2: "22,92" }), V("60,26 58,38 68,44 78,34 49,62 64,74 60,92", { k2: "36,77", a2: "22,92" })],
  crossbody: ["f", F({}, { e2: "48,34", w2: "34,30", e: "38,42", w: "46,32" }), F({}, { e2: "45,32", w2: "30,27", e: "35,40", w: "43,30" })],
  neck: ["f", FR, F({ h: "41,19" })]
};

/* circles: [picture, which points move, sideways, up-down] */
const hipsFront = F({ e: "31,41", w: "44,52" });
const CIRCLES = {
  "Shoulder Rolls": [FR, ["s","s2","e","e2","w","w2"], 1.5, 4], "Arm Circles": [armsOut, ["w","w2"], 6, 8], "Hip Circles": [hipsFront, ["p","p2","w","w2"], 6, 3],
  "Neck Rolls": [FR, ["h"], 6, 3], "Ankle Circles": [F({}, { k2: "62,70", a2: "70,82" }), ["a2"], 4, 4], "Wrist Circles": [F({ e: "34,40", w: "30,32" }), ["w","w2"], 4, 4]
};

/* every exercise -> its picture */
const PICTURE = `
squat=Bodyweight Squat,Tempo Squat,Pause Squat,1.5 Rep Squat
sitstand=Sit-to-Stand Squat
halfsquat=Chair Squat to Tap
holdsquat=Supported Squat
wallslide=Wall Squat Slide
wallsit=Wall Sit
wallsitcalf=Wall Sit with Calf Raise
split=Split Squat
seatleg=Seated Leg Extension
kneeup=Standing Knee Raise
calf=Calf Raise
revlunge=Reverse Lunge
squathold=Squat Hold
stepup=Step-up
squat=Heel-elevated Squat
fwdlunge=Forward Lunge
sidelunge=Lateral Lunge,Assisted Cossack Squat
innerthigh=Side-lying Inner Thigh Lift
pillow=Pillow Squeeze Bridge
pulse=Squat Pulse,Lunge Pulse
walklunge=Walking Lunge,Backpack Walking Lunge
squatcalf=Squat to Calf Raise
chairsplit=Chair Split Squat,Bulgarian Split Squat
backsquat=Backpack Squat,Goblet Squat
sidekick=Squat and Side Kick
kneedrive=Lunge with Knee Drive
onecalf=Single-leg Calf Raise
squatlunge=Squat to Reverse Lunge
curtsy=Curtsy Lunge
squatreach=Jump-free Squat Reach,Half Squat Reach
squatwalk=Lateral Squat Walk
revlunge=Backpack Lunge
narrowsquat=Narrow Squat
skatersquat=Skater Squat
jumpsquat=Jump Squat
jumplunge=Jumping Lunge
sumo=Sumo Squat
sumopulse=Sumo Squat Pulse
pistol=Assisted Pistol Squat
bridge=Glute Bridge,Backpack Glute Bridge
halfbridge=Half Bridge Hold
bridgepulse=Glute Bridge Pulse
goodmorning=Good Morning,Backpack Good Morning
donkey=Donkey Kick
hydrant=Fire Hydrant
clam=Clamshell
kickback_st=Standing Kickback,Standing Hip Extension
legside=Standing Side Leg Raise
sideraiseleg=Side-lying Leg Raise
bridgemarch=Glute Bridge March
frog=Frog Pump
thrust=Couch Hip Thrust,Backpack Hip Thrust
stagger=Staggered Good Morning
donkeypulse=Bent-knee Kickback Pulse,Donkey Kick Pulse
kickstraight=Straight-leg Kickback
legcircle=Standing Leg Circle
onebridge=Single-leg Glute Bridge
thrustmarch=Marching Hip Thrust
deadlift=Backpack Deadlift,Romanian Deadlift
curtsykick=Curtsy to Side Kick
hydrantpulse=Fire Hydrant Pulse
onethrust=Single-leg Hip Thrust
kneelsquat=Kneeling Squat
sideclam=Side Plank Clamshell
onedeadlift=Single-leg Romanian Deadlift
elevated=Elevated Glute Bridge
walkout=Bridge Walkout
swing=Backpack Swing
hamcurl=Towel Hamstring Curl
oneelevated=Single-leg Elevated Bridge
sumodead=Sumo Deadlift
squathinge=Frog Jumps Hinge
deadbug=Dead Bug
birddog=Bird-Dog
crunch=Crunch
heeltouch=Heel Touch
plank=Plank,Long Plank
kneeplank=Knee Plank
oblique=Standing Oblique Crunch
crosscrunch=Standing Cross Crunch
leglower=Bent-knee Leg Lower
revcrunch=Reverse Crunch
bicycle=Bicycle Crunch
toetap=Toe Tap
sideplank=Side Plank
twist=Russian Twist,Weighted Russian Twist
plankreach=Plank Reach
superman=Superman Hold
situp=Sit-up
shouldertap=Plank Shoulder Tap
legraise=Lying Leg Raise
flutter=Flutter Kick
sidecrunch=Lying Side Crunch
climber=Mountain Climber,Plank Knee to Elbow
hipdip=Plank Hip Dip
tuckhollow=Tucked Hollow Hold
scissor=Scissor Kick
crossclimber=Cross-body Mountain Climber
butterfly=Butterfly Sit-up
plankjack=Plank Jack Step
toereach=Toe Reach Crunch
bear=Bear Plank Hold
hollow=Hollow Hold
vtuck=V Tuck-up
forearmhigh=Plank to Push-up
vup=V-up
hangknee=Hanging Knee Raise
wallpush=Wall Push-up
inclinepush=Incline Push-up
curl=Bottle Curl,Bottle Hammer Curl,Slow Bottle Curl,Zottman Curl
press=Bottle Overhead Press
lateral=Bottle Lateral Raise
kickbackarm=Bottle Kickback
pulses=Arm Pulses
armhold=Arm Raise Hold
dip=Chair Dip
kneepush=Knee Push-up,Tricep Push-up (knees)
frontraise=Bottle Front Raise
altcurl=Alternating Bottle Curl
triext=Bottle Triceps Extension
arnold=Bottle Arnold Press
punch=Shadow Boxing Punches,Shadow Boxing
negpush=Slow Negative Push-up
curlpress=Curl to Press
diamondknee=Diamond Push-up (knees)
floortri=Floor Triceps Press-up
benchdip=Bench Dip
closepush=Close-grip Push-up
diamond=Diamond Push-up
row=Backpack Row,Bent-over Bottle Row
pronev=Prone Y Raise
wallangel=Wall Angel
revfly=Bottle Reverse Fly
walltap=Wall Shoulder Tap
onerow=One-arm Backpack Row
floorpress=Floor Bottle Press
floorfly=Bottle Floor Fly
snowangel=Reverse Snow Angel
upright=Bottle Upright Row
widepush=Wide Push-up (knees)
downdog=Down Dog Hold
pulldown=Towel Pulldown
pushup=Push-up
inclinetap=Incline Shoulder Tap
tablerow=Table Row
pike=Pike Push-up
renegade=Renegade Row
declinepush=Decline Push-up,Feet-elevated Push-up
pullup=Pull-up
march=March in Place,High Knees,Easy March
steptouch=Step Touch
stepjack=Step Jacks,Low-impact Jacks
steppunch=Side Steps with Punch
buttkick=Butt Kicks
skater=Skater Step,Skater Hop
fastfeet=Fast Feet
squatpunch=Squat to Punch
burpee=Step-back Burpee,Squat Thrust
speed=Speed Squat
jacks=Jumping Jacks
standclimber=Standing Mountain Climber
dance=Dance Cardio
burpeejump=Burpee
rope=Invisible Jump Rope
powerjack=Power Jacks
tuckjump=Tuck Jump
catcow=Cat-Cow
torsotwist=Torso Twist
legswing=Leg Swings
overhead=Overhead Reach
sidebend=Side Bend Reach
kneehug=Knee Hugs
toetouch=Toe Touch Reach
heeldig=Heel Digs
armswing=Arm Swings
inchworm=Inchworm
greatest=World's Greatest Stretch
hipopen=Hip Opener March
childpose=Child's Pose
hamstring=Hamstring Stretch
figure4=Figure-4 Stretch
quad=Quad Stretch
hipflexor=Hip Flexor Stretch
butterflysit=Butterfly Stretch
cobra=Cobra Stretch
spinal=Supine Spinal Twist
forwardfold=Seated Forward Fold
happybaby=Happy Baby
needle=Thread the Needle
tricepstretch=Triceps Stretch
doorway=Chest Doorway Stretch
lat=Lat Stretch
legswall=Legs Up the Wall
kneeschest=Knees to Chest
breathe=Box Breathing
calfstretch=Calf Stretch
crossbody=Cross-body Shoulder Stretch
neck=Neck Side Stretch`;
const FIGURES = {};
PICTURE.trim().split("\n").forEach(l => { const [fig, names] = l.split("="); names.split(",").forEach(n => FIGURES[n] = fig); });
const figureOf = n => CIRCLES[n] ? "circle" : FIGURES[n] || null;
const howTo = n => HOW[n] || (EX[n] ? EX[n].tip : "");

/* ---- the things around you: chair, wall, step, couch, bar, table ---- */
const chairAt = (x, top) => [[[x - 8, top - 22], [x - 8, 92]], [[x - 8, top], [x + 8, top], [x + 8, 92]]];
const wallAt = x => [[[x, 6], [x, 92]]];
const boxAt = (x, w, top) => [[[x, 92], [x, top], [x + w, top], [x + w, 92]]];
function props(name) {
  const f = FIGURES[name];
  if (name === "Supported Squat" || name === "Assisted Cossack Squat" || f === "pistol") return chairAt(82, 68);
  if (f === "sitstand" || f === "seatleg") return [[[26,44], [28,73], [48,73], [48,92]]];
  if (name === "Chair Squat to Tap") return chairAt(30, 72);
  if (f === "wallslide" || f === "wallsit" || f === "wallsitcalf") return wallAt(25);
  if (f === "wallpush") return wallAt(75);
  if (name === "Standing Kickback" || name === "Standing Hip Extension" || f === "onecalf" || name === "Leg Swings") return wallAt(78);
  if (f === "walltap") return wallAt(22);
  if (f === "chairsplit") return boxAt(12, 16, 72);
  if (f === "stepup") return boxAt(54, 22, 81);
  if (f === "dip" || f === "benchdip") return boxAt(24, 16, 67);
  if (f === "thrust" || f === "thrustmarch" || f === "onethrust") return boxAt(8, 20, 70);
  if (f === "elevated" || f === "oneelevated" || f === "declinepush") return boxAt(76, 18, 71);
  if (f === "inclinepush") return boxAt(64, 18, 63);
  if (f === "onerow") return boxAt(74, 16, 68);
  if (f === "pullup" || f === "hangknee") return [[[30,13], [70,13]]];
  if (f === "tablerow") return [[[10,50], [44,50], [44,92]]];
  if (f === "legswall") return wallAt(74);
  if (f === "lat" || name === "Calf Stretch") return wallAt(86);
  if (name === "Heel-elevated Squat") return boxAt(46, 6, 89);
  return [];
}

/* ---- drawing ---- */
const DemoView = {
  timer: null, name: "", canvas: null,
  show(canvas, name) {
    if (DemoView.timer && DemoView.name === name && DemoView.canvas === canvas) return;
    DemoView.stop();
    const fig = figureOf(name);
    canvas.hidden = !fig; if (!fig) return;
    Object.assign(DemoView, { name, canvas });
    const t0 = Date.now(), frame = () => canvas.isConnected ? DemoView.draw(canvas, name, (Date.now() - t0) / 1000) : DemoView.stop();
    frame(); DemoView.timer = setInterval(frame, 50);
  },
  stop() { clearInterval(DemoView.timer); DemoView.timer = null; DemoView.name = ""; },
  /* where every point is, "sec" seconds into the loop */
  pose(name, sec) {
    if (CIRCLES[name]) {
      const [base, pts, rx, ry] = CIRCLES[name], o = Object.assign({}, base), a = sec * 2.4;
      const mirror = name === "Arm Circles" || name === "Wrist Circles";
      pts.forEach(j => o[j] = [base[j][0] + Math.cos(a) * rx * (mirror && j.endsWith("2") ? -1 : 1), base[j][1] + Math.sin(a) * ry]);
      return o;
    }
    /* go through the positions and back again, resting a moment on each */
    const steps = FIG[figureOf(name)].slice(1), loop = steps.concat(steps.slice(1, -1).reverse());
    const t = sec / 1.3, i = Math.floor(t), raw = Math.max(0, Math.min(1, (t - i - .25) / .75)), k = (1 - Math.cos(raw * Math.PI)) / 2;
    const a = loop[i % loop.length], b = loop[(i + 1) % loop.length], o = {};
    Object.keys(a).forEach(j => o[j] = [a[j][0] + (b[j][0] - a[j][0]) * k, a[j][1] + (b[j][1] - a[j][1]) * k]);
    return o;
  },
  draw(c, name, sec) {
    const x = c.getContext("2d"), css = getComputedStyle(document.documentElement), col = v => css.getPropertyValue(v).trim();
    const o = DemoView.pose(name, sec), k = c.height / 104, left = (c.width - 100 * k) / 2;
    const at = p => [left + p[0] * k, (p[1] + 5) * k];
    const line = (pts, color) => { x.strokeStyle = color; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...at(p)) : x.moveTo(...at(p))); x.stroke(); };
    x.clearRect(0, 0, c.width, c.height); x.lineCap = x.lineJoin = "round";
    x.lineWidth = 2; line([[2,94], [98,94]], col("--line"));
    props(name).forEach(l => line(l, col("--mut")));
    x.lineWidth = 6;
    line([o.s2, o.e2, o.w2], col("--mut")); line([o.p2, o.k2, o.a2], col("--mut"));
    line([o.h, [(o.s[0] + o.s2[0]) / 2, (o.s[1] + o.s2[1]) / 2], [(o.p[0] + o.p2[0]) / 2, (o.p[1] + o.p2[1]) / 2]], col("--ac"));
    line([o.s, o.s2], col("--ac")); line([o.p, o.p2], col("--ac"));
    line([o.s, o.e, o.w], col("--ac")); line([o.p, o.k, o.a], col("--ac"));
    x.fillStyle = col("--ac"); x.beginPath(); x.arc(...at(o.h), 6.5 * k, 0, 7); x.fill();
    /* bottles or the backpack in your hands */
    if (EX[name] && EX[name].eq === "D") {
      x.fillStyle = col("--ac2");
      const big = /Backpack|Goblet/.test(name) ? 9 : 4;
      [o.w, o.w2].forEach(p => { const [a, b] = at(p); x.fillRect(a - big * k / 2, b - big * k / 2, big * k, big * k); });
    }
    /* how to stand in front of the phone */
    const f = formOf(name), view = f && f.view === "front" ? "Face the camera" : "Side-on to the camera";
    x.fillStyle = col("--mut"); x.font = "600 " + Math.round(c.height / 17) + "px sans-serif"; x.textAlign = "left";
    x.fillText(view, 6, c.height / 14);
  }
};

return { howTo, figureOf, DemoView };
})();