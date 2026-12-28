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
  "Bird-Dog": "On hands and knees, reach one arm forward and the other leg back."
};

/* ---- the figure. Points are [x, y] in a box 100 wide, 100 high; the floor is at 92. ----
   h head, s shoulders, e elbow, w hand, p hips, k knee, a foot. A "2" means the far side. */
const P = o => Object.assign({ e2: o.e, w2: o.w, k2: o.k, a2: o.a, s2: o.s, p2: o.p }, o);
const stand = P({ h: [50,16], s: [50,28], e: [50,41], w: [51,54], p: [50,54], k: [50,73], a: [50,92] });
const front = P({ h: [50,16], s: [42,28], s2: [58,28], e: [38,41], e2: [62,41], w: [37,54], w2: [63,54], p: [45,54], p2: [55,54], k: [43,73], k2: [57,73], a: [41,92], a2: [59,92] });
const fours = P({ h: [23,52], s: [33,60], e: [33,75], w: [33,90], p: [62,60], k: [62,90], a: [78,90] });
const lying = P({ h: [14,86], s: [25,88], e: [38,90], w: [50,90], p: [52,88], k: [66,70], a: [72,90] });
const plank = P({ h: [18,66], s: [28,70], e: [30,88], w: [20,89], p: [55,76], k: [70,82], a: [86,90] });
const mix = (base, o) => { const x = Object.assign({}, base, o); ["e","w","k","a","s","p"].forEach(j => { if (o[j] && !o[j + "2"] && base === stand) x[j + "2"] = o[j]; }); return x; };

const squatLow = mix(stand, { h: [53,34], s: [50,45], e: [62,47], w: [74,46], p: [36,68], k: [58,72], a: [50,92] });
const squatTop = mix(stand, { e: [62,29], w: [74,30] });

/* each figure: [first position, second position] */
const FIG = {
  squat:     [squatTop, squatLow],
  holdsquat: [mix(stand, { e: [62,36], w: [72,44] }), mix(squatLow, { e: [60,54], w: [72,52] })],
  sitstand:  [mix(stand, { h: [40,34], s: [40,46], e: [46,54], w: [44,48], p: [36,70], k: [56,70], a: [56,92] }), mix(stand, { e: [56,39], w: [48,34] })],
  wallslide: [mix(stand, { s: [30,28], h: [30,16], e: [30,41], w: [31,54], p: [30,54], k: [44,73], a: [48,92] }), mix(stand, { s: [30,43], h: [30,31], e: [34,55], w: [46,66], p: [30,69], k: [50,70], a: [50,92] })],
  lunge:     [P({ h: [50,16], s: [50,28], e: [55,42], w: [50,52], p: [50,54], k: [59,73], a: [66,92], k2: [42,73], a2: [32,92] }),
              P({ h: [50,30], s: [50,42], e: [55,56], w: [50,66], p: [50,68], k: [68,70], a: [68,92], k2: [46,87], a2: [30,90] })],
  hinge:     [mix(stand, { e: [58,26], w: [52,17] }), mix(stand, { h: [76,37], s: [66,42], e: [73,46], w: [72,37], p: [42,56], k: [50,73], a: [50,92] })],
  kneeup:    [stand, P({ h: [50,16], s: [50,28], e: [58,40], w: [66,32], e2: [42,40], w2: [40,52], p: [50,54], k: [68,55], a: [66,74], k2: [50,73], a2: [50,92] })],
  calf:      [stand, mix(stand, { h: [50,10], s: [50,22], e: [50,35], w: [51,48], p: [50,48], k: [50,67], a: [52,86] })],
  seatleg:   [P({ h: [38,28], s: [38,40], e: [42,54], w: [46,64], p: [38,68], k: [60,68], a: [60,92] }), P({ h: [38,28], s: [38,40], e: [42,54], w: [46,64], p: [38,68], k: [60,68], a: [83,66], k2: [60,68], a2: [60,92] })],
  heeldig:   [stand, P({ h: [49,16], s: [49,28], e: [56,40], w: [62,48], p: [49,54], k: [60,72], a: [72,90], k2: [50,73], a2: [50,92] })],
  kneehug:   [stand, P({ h: [50,16], s: [50,28], e: [54,42], w: [64,46], p: [50,54], k: [66,48], a: [60,68], k2: [50,73], a2: [50,92] })],
  toetouch:  [stand, mix(stand, { h: [68,70], s: [62,61], e: [64,74], w: [63,88], p: [44,56], k: [49,74], a: [50,92] })],
  legswing:  [P({ h: [50,16], s: [50,28], e: [62,32], w: [76,34], p: [50,54], k: [66,70], a: [80,84], k2: [50,73], a2: [50,92] }), P({ h: [50,16], s: [50,28], e: [62,32], w: [76,34], p: [50,54], k: [36,70], a: [22,82], k2: [50,73], a2: [50,92] })],
  bridge:    [lying, mix(lying, { p: [50,68], k: [68,66] })],
  crunch:    [mix(lying, { e: [22,78], w: [14,82] }), mix(lying, { h: [20,70], s: [28,78], e: [34,68], w: [24,68], e2: [34,68], w2: [24,68] })],
  deadbug:   [P({ h: [14,86], s: [28,87], e: [28,73], w: [28,59], p: [56,87], k: [56,68], a: [72,68] }), P({ h: [14,86], s: [28,87], e: [18,75], w: [6,72], e2: [28,73], w2: [28,59], p: [56,87], k: [72,80], a: [90,83], k2: [56,68], a2: [72,68] })],
  legraise:  [P({ h: [14,86], s: [25,88], e: [38,90], w: [50,90], p: [52,88], k: [72,86], a: [92,84] }), P({ h: [14,86], s: [25,88], e: [38,90], w: [50,90], p: [52,88], k: [56,66], a: [60,44] })],
  kickback:  [fours, P(Object.assign({}, fours, { k: [78,56], a: [80,40], k2: [62,90], a2: [78,90] }))],
  birddog:   [fours, P(Object.assign({}, fours, { e: [20,57], w: [6,55], e2: [33,75], w2: [33,90], k: [77,58], a: [93,57], k2: [62,90], a2: [78,90] }))],
  catcow:    [P(Object.assign({}, fours, { h: [24,68], s: [34,57], p: [60,57] })), P(Object.assign({}, fours, { h: [22,42], s: [33,64], p: [63,62] }))],
  plank:     [plank, plank],
  pushup:    [P({ h: [22,48], s: [31,56], e: [31,73], w: [31,90], p: [57,71], k: [72,81], a: [87,90] }), P({ h: [18,72], s: [28,77], e: [42,76], w: [31,90], p: [56,83], k: [72,87], a: [87,90] })],
  wallpush:  [mix(stand, { h: [42,19], s: [46,30], e: [58,34], w: [72,32], p: [38,55], k: [33,73], a: [28,92] }), mix(stand, { h: [54,21], s: [56,33], e: [54,46], w: [72,32], p: [44,56], k: [36,74], a: [28,92] })],
  hydrant:   [front, P(Object.assign({}, front, { k2: [78,58], a2: [82,76] }))],
  curl:      [stand, mix(stand, { e: [51,42], w: [61,31] })],
  press:     [P(Object.assign({}, front, { e: [31,33], w: [34,20], e2: [69,33], w2: [66,20] })), P(Object.assign({}, front, { e: [39,15], w: [42,2], e2: [61,15], w2: [58,2] }))],
  sideraise: [front, P(Object.assign({}, front, { e: [28,29], w: [14,30], e2: [72,29], w2: [86,30] }))],
  overhead:  [front, P(Object.assign({}, front, { e: [37,15], w: [44,3], e2: [63,15], w2: [56,3] }))],
  jacks:     [front, P(Object.assign({}, front, { e: [30,17], w: [40,4], e2: [70,17], w2: [60,4], k: [35,72], a: [25,90], k2: [65,72], a2: [75,90] }))],
  steptouch: [front, P(Object.assign({}, front, { k2: [63,73], a2: [74,92] }))],
  legside:   [front, P(Object.assign({}, front, { k2: [68,69], a2: [82,83] }))],
  armswing:  [P(Object.assign({}, front, { e: [27,29], w: [12,30], e2: [73,29], w2: [88,30] })), P(Object.assign({}, front, { e: [46,38], w: [63,34], e2: [54,38], w2: [37,34] }))],
  sidebend:  [P(Object.assign({}, front, { e2: [64,15], w2: [56,4] })), P(Object.assign({}, front, { h: [36,21], s: [31,33], s2: [46,29], e: [28,46], w: [30,58], e2: [40,13], w2: [24,10] }))],
  twist:     [P(Object.assign({}, front, { s: [46,28], s2: [54,28], e: [33,36], w: [22,42], e2: [42,40], w2: [32,44] })), P(Object.assign({}, front, { s: [46,28], s2: [54,28], e: [58,40], w: [68,44], e2: [67,36], w2: [78,42] }))],
  punch:     [mix(stand, { e: [50,42], w: [58,31] }), P({ h: [52,16], s: [52,28], e: [66,29], w: [81,28], e2: [50,42], w2: [58,31], p: [50,54], k: [54,73], a: [58,92], k2: [46,73], a2: [40,92] })]
};

/* circles: [picture, which points move, sideways, up-down] */
const hips = Object.assign({}, front, { e: [31,41], w: [44,52], e2: [69,41], w2: [56,52] });
const tPose = FIG.sideraise[1];
const CIRCLES = {
  "Shoulder Rolls": [front, ["s","s2","e","e2","w","w2"], 1.5, 4],
  "Arm Circles":    [tPose, ["w","w2"], 6, 8],
  "Hip Circles":    [hips, ["p","p2","w","w2"], 6, 3],
  "Neck Rolls":     [front, ["h"], 6, 3],
  "Ankle Circles":  [P(Object.assign({}, front, { k2: [62,70], a2: [70,82] })), ["a2"], 4, 4],
  "Wrist Circles":  [P(Object.assign({}, front, { e: [34,40], w: [30,32], e2: [66,40], w2: [70,32] })), ["w","w2"], 4, 4]
};

/* exact exercises first, then the camera type from exercises.js */
const FIGURES = {
  "Supported Squat": "holdsquat", "Sit-to-Stand Squat": "sitstand", "Chair Squat to Tap": "squat", "Wall Squat Slide": "wallslide", "Wall Sit": "wallslide", "Wall Sit with Calf Raise": "wallslide",
  "Calf Raise": "calf", "Single-leg Calf Raise": "calf", "Seated Leg Extension": "seatleg", "Donkey Kick": "kickback", "Donkey Kick Pulse": "kickback", "Bird-Dog": "birddog", "Cat-Cow": "catcow",
  "Fire Hydrant": "hydrant", "Fire Hydrant Pulse": "hydrant", "Easy March": "kneeup", "Heel Digs": "heeldig", "Knee Hugs": "kneehug", "Toe Touch Reach": "toetouch", "Leg Swings": "legswing",
  "Overhead Reach": "overhead", "Arm Swings": "armswing", "Side Bend Reach": "sidebend", "Torso Twist": "twist", "Step Touch": "steptouch", "Step Jacks": "jacks",
  "Standing Side Leg Raise": "legside", "Standing Kickback": "legswing", "Standing Hip Extension": "legswing", "Wall Push-up": "wallpush", "Incline Push-up": "wallpush",
  "Glute Bridge": "bridge", "Half Bridge Hold": "bridge", "Arm Raise Hold": "sideraise", "Bottle Lateral Raise": "sideraise", "Shadow Boxing": "punch", "Shadow Boxing Punches": "punch", "Side Steps with Punch": "punch",
  "Plank": "plank", "Long Plank": "plank"
};
const BY_TYPE = { squat: "squat", pulse: "squat", sqhold: "squat", lunge: "lunge", hinge: "hinge", kneeup: "kneeup", bridge: "bridge", bridgehold: "bridge", crunch: "crunch", situp: "crunch",
  deadbug: "deadbug", legraise: "legraise", pushup: "pushup", curl: "curl", press: "press", jacks: "jacks" };
/* moves that share a camera type but look different: better no picture than a wrong one */
const NO_FIGURE = ["Side Plank", "Sumo Squat", "Sumo Squat Pulse", "Curtsy Lunge", "Lateral Lunge", "Inchworm", "Plank to Push-up", "Towel Pulldown", "Wall Angel", "Kneeling Squat", "Hanging Knee Raise", "Pull-up"];
const figureOf = n => CIRCLES[n] ? "circle" : FIGURES[n] || (NO_FIGURE.includes(n) ? null : BY_TYPE[EX[n] && EX[n].c] || null);
const howTo = n => HOW[n] || (EX[n] ? EX[n].tip : "");

/* ---- drawing ---- */
const DemoView = {
  timer: null, name: "", canvas: null,
  show(canvas, name) {
    if (DemoView.timer && DemoView.name === name && DemoView.canvas === canvas) return;
    DemoView.stop();
    const fig = figureOf(name);
    canvas.hidden = !fig; if (!fig) return;
    Object.assign(DemoView, { name, canvas });
    const t0 = Date.now(), frame = () => DemoView.draw(canvas, name, (Date.now() - t0) / 1000);
    frame(); DemoView.timer = setInterval(frame, 50);
  },
  stop() { clearInterval(DemoView.timer); DemoView.timer = null; DemoView.name = ""; },
  /* where every point is, "sec" seconds into the loop */
  pose(name, sec) {
    if (CIRCLES[name]) {
      const [base, pts, rx, ry] = CIRCLES[name], o = Object.assign({}, base), a = sec * 2.4;
      pts.forEach(j => o[j] = [base[j][0] + Math.cos(a) * rx * (j.endsWith("2") ? -1 : 1), base[j][1] + Math.sin(a) * ry]);
      return o;
    }
    const [a, b] = FIG[figureOf(name)], k = (1 - Math.cos(sec * 2)) / 2, o = {};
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
    if (name === "Supported Squat") { line([[76,48], [76,92]], col("--mut")); line([[76,68], [92,68], [92,92]], col("--mut")); }
    if (name === "Sit-to-Stand Squat" || name === "Seated Leg Extension") line([[26,44], [28,73], [48,73], [48,92]], col("--mut"));
    if (name === "Wall Squat Slide" || name === "Wall Sit") line([[25,6], [25,92]], col("--mut"));
    if (name === "Wall Push-up") line([[75,6], [75,92]], col("--mut"));
    x.lineWidth = 6;
    line([o.s2, o.e2, o.w2], col("--mut")); line([o.p2, o.k2, o.a2], col("--mut"));
    line([o.h, [(o.s[0] + o.s2[0]) / 2, (o.s[1] + o.s2[1]) / 2], [(o.p[0] + o.p2[0]) / 2, (o.p[1] + o.p2[1]) / 2]], col("--ac"));
    line([o.s, o.s2], col("--ac")); line([o.p, o.p2], col("--ac"));
    line([o.s, o.e, o.w], col("--ac")); line([o.p, o.k, o.a], col("--ac"));
    x.fillStyle = col("--ac"); x.beginPath(); x.arc(...at(o.h), 6.5 * k, 0, 7); x.fill();
  }
};

return { howTo, figureOf, DemoView };
})();