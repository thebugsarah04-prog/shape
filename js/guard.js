/* ==========================================================================
   guard.js  -  the "coach in person". It decides WHEN reps may be counted.
     stance-> (standing moves, first set) checks how wide your feet are and tells you to fix it
     setup -> waits until it can see you, in the start position, standing still
     count -> it can see you: a 10 second countdown to get ready (5 for a repeat set), then Go.
              Nothing to say or wave. The countdown waits while you are out of the picture
     live  -> only now does form.js count reps
     break -> you stopped or walked off. One proper rep (or yes) carries on
     rest  -> the rest between sets. A proper rep skips the rest
   TUNING: the waiting times are in WAIT below (milliseconds).
   ========================================================================== */
"use strict";

const WAIT = { still: 1000, anyway: 7000, stance: 1200, stanceMax: 12000, stopped: 8000, noRep: 18000, gone: 4000, badHold: 8000 };
const STANDING = ["squat", "lunge", "sidelunge", "kneeup", "kick", "curl", "raise", "jacks"];

/* ---- hearing "yes" (Chrome needs internet for this; hand and button work without) ---- */
const Ears = {
  rec: null, on: null,
  start(onYes) {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    Ears.stop(); if (!R) return;
    Ears.on = onYes;
    const r = Ears.rec = new R(); r.lang = "en-US"; r.continuous = true;
    r.onresult = e => {
      if (window.speechSynthesis && speechSynthesis.speaking) return;      /* do not hear our own voice */
      const said = e.results[e.results.length - 1][0].transcript;
      if (/\b(yes|yeah|yep|ready|start|continue|go)\b/i.test(said) && Ears.on) Ears.on();
    };
    r.onerror = e => { if (/not-allowed|audio-capture|network|service/.test(e.error)) Ears.on = null; };
    r.onend = () => { if (Ears.rec === r && Ears.on) setTimeout(() => { if (Ears.rec === r && Ears.on) try { r.start(); } catch (x) {} }, 400); };
    try { r.start(); } catch (e) {}
  },
  stop() { const r = Ears.rec; Ears.rec = Ears.on = null; if (r) try { r.abort(); } catch (e) {} }
};

/* ---- how wide your feet should be, as ankle distance compared with shoulder width ---- */
const STANCES = {
  hip:      { min: .45, max: 1.15, say: "hip-width apart" },
  shoulder: { min: .8,  max: 1.6,  say: "shoulder-width apart" },
  wide:     { min: 1.6, max: 2.9,  say: "wide apart, toes turned out" },
  narrow:   { min: 0,   max: .65,  say: "close together" }
};
const HIP_WIDTH = ["Good Morning", "Backpack Good Morning", "Backpack Deadlift", "Romanian Deadlift", "Calf Raise", "Bottle Curl", "Bottle Hammer Curl", "Bottle Overhead Press", "Bottle Lateral Raise", "Bottle Front Raise"];
const SHOULDER_WIDTH = ["Backpack Swing", "Torso Twist", "Hip Circles", "Side Bend Reach", "Half Squat Reach", "Jump-free Squat Reach"];
function stanceOf(name) {
  if (/Sumo/.test(name)) return STANCES.wide;
  if (name === "Narrow Squat") return STANCES.narrow;
  if (HIP_WIDTH.includes(name)) return STANCES.hip;
  if (SHOULDER_WIDTH.includes(name)) return STANCES.shoulder;
  return /Squat/.test(name) && !/Split|Pistol|Lateral|Cossack|Skater|Wall|Kneeling|Lunge|Curtsy/.test(name) ? STANCES.shoulder : null;
}
const STANCE_OK = new Set();          /* feet already checked in this workout */

/* starting positions that are checked from the side. Returns what to fix, or "" */
function placeFix(name, lm) {
  const c = pickSides(lm, ["h", "k", "a"], "best"); if (!c) return "";
  const p = c[0].p, knee = fAngle(lm[p.h], lm[p.k], lm[p.a]);
  if (/Glute Bridge|Half Bridge|^Crunch$|^Sit-up$|Frog Pump|Hip Thrust/.test(name) && !/Elevated|Single/.test(name))
    return knee > 125 ? "Bring your feet closer to your hips" : knee < 40 ? "Move your feet a little away from your hips" : "";
  if (/Split Squat/.test(name) && lm[27].visibility > .5 && lm[28].visibility > .5)
    return Math.abs(lm[27].x - lm[28].x) < .5 * fDist(lm[p.h], lm[p.a]) ? "Step your front foot further forward" : "";
  return "";
}

/* Part of you is outside the picture: say which way to move or tilt, or "" if that is not the problem */
function aimFix(name, lm) {
  const c = formOf(name); if (!c || !lm || !lm.length) return "";
  const need = c.need || [...JOINTS[c.type]].flatMap(j => [SIDES.L[j], SIDES.R[j]]);
  const v = typeof Pose !== "undefined" && Pose.video, wide = v && v.videoWidth ? v.videoWidth / v.videoHeight : 4 / 3;
  const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const last = Math.max(...need), low = last >= 27 ? [27, 28] : last >= 25 ? [25, 26] : [], cutLow = low.length && low.every(i => lm[i].y > .97 || lm[i].visibility < .3);
  const head = lm[0].y;
  if (cutLow && head < .2) return "Move further back from the camera";
  if (cutLow) return touch ? "Tip your phone down a little, so I can see your feet" : "Tilt your screen forward a little, so I can see your feet";
  if (head < .02) return need.some(i => lm[i].y > .8) ? "Move further back from the camera" : touch ? "Tip your phone up a little" : "Tilt your screen back a little";
  const out = need.filter(i => lm[i].x / wide < .02 || lm[i].x / wide > .98);
  if (!out.length) return "";
  const facing = fDist(lm[11], lm[12]) > .5 * fDist(sh(lm), hp(lm)), x = hp(lm).x / wide;
  return !facing ? "Move towards the middle" : x < .5 ? "Move to your left" : "Move to your right";
}

/* hooks: say(text), tag() -> "3/12", on(event, data) */
class SetGuard {
  constructor(name, hooks, state) {
    this.name = name; this.hooks = hooks; this.trk = new FormTracker(name);
    this.state = state || "setup"; this.trail = []; this.since = {}; this.now = 0; this.lastRep = 0; this.lastMove = 0; this.breakAt = 0; this.note = "";
  }
  /* milliseconds that "ok" has been true without a gap */
  held(key, ok) { if (!ok) { delete this.since[key]; return 0; } if (this.since[key] == null) this.since[key] = this.now; return this.now - this.since[key]; }
  show(text, good) { const tag = this.hooks.tag ? this.hooks.tag() : ""; Pose.hint = { text: (tag ? tag + " · " : "") + text, good }; }

  /* has the body stayed in one place for the last second? */
  still(lm) {
    const u = unitOf(lm), pts = [11, 12, 23, 24, 25, 26, 27, 28].map(i => lm[i].visibility > .5 ? { x: lm[i].x, y: lm[i].y } : null);
    this.trail.push({ t: this.now, pts }); while (this.trail[0].t < this.now - 1000) this.trail.shift();
    return this.trail.every(f => f.pts.every((p, i) => !p || !pts[i] || fDist(p, pts[i]) < .22 * u));
  }
  /* in the position a rep starts from? */
  startOk(lm) {
    const c = this.trk.cfg; if (!c || c.kind !== "reps") return true;
    const m = c.measure(lm); if (!m) return false;
    if ((c.type === "squat" || c.type === "lunge") && leanOf(lm, SIDES.L) > 38 && leanOf(lm, SIDES.R) > 38) return false;
    return (c.s - m.a) / (c.s - c.t) < .3;
  }
  /* a wave: a raised hand that changes direction three times within 2.5 seconds */
  waved(lm) {
    const u = unitOf(lm), W = this.waves || (this.waves = {});
    return [[15, 11], [16, 12]].some(([w, s]) => {
      if (lm[w].visibility < .5 || lm[w].y > lm[s].y + .25 * u) { delete W[w]; return false; }
      const x = lm[w].x, o = W[w] || (W[w] = { lo: x, hi: x, dir: 0, turns: [] });
      o.lo = Math.min(o.lo, x); o.hi = Math.max(o.hi, x);
      if (o.dir >= 0 && x < o.hi - .22 * u) { o.dir = -1; o.lo = x; o.turns.push(this.now); }
      else if (o.dir <= 0 && x > o.lo + .22 * u) { o.dir = 1; o.hi = x; o.turns.push(this.now); }
      o.turns = o.turns.filter(t => this.now - t < 2500);
      if (o.turns.length < 3) return false;
      delete W[w]; return true;
    });
  }
  /* say a correction out loud, but not over itself and not every frame */
  tell(text) {
    if (this.now - (this.toldAt == null ? -1e9 : this.toldAt) < 4500 || (window.speechSynthesis && speechSynthesis.speaking)) return;
    this.toldAt = this.now; this.hooks.say(text);
  }
  correct(text) { this.show(text, false); this.tell(text); }
  /* too far to one side, or too far away? */
  placement(lm) {
    const v = typeof Pose !== "undefined" && Pose.video, wide = v && v.videoWidth ? v.videoWidth / v.videoHeight : 4 / 3;
    const torso = fDist(sh(lm), hp(lm)), facing = fDist(lm[11], lm[12]) > .5 * torso;
    if (lm[23].visibility < .5 && lm[24].visibility < .5) return "";
    const x = hp(lm).x / wide;
    if (x < .22) return facing ? "Move to your left" : "Move towards the middle";
    if (x > .78) return facing ? "Move to your right" : "Move towards the middle";
    if (Math.abs(sh(lm).y - hp(lm).y) > .02 && torso < .12) return "Come a little closer";
    return "";
  }
  /* first set of a standing move: face the camera and get the feet right */
  stanceFrame(lm, there) {
    const want = stanceOf(this.name), done = text => { STANCE_OK.add(this.name); this.state = "setup"; this.since = {}; this.trail = []; this.hooks.say(text); };
    if (this.now - this.stanceAt > WAIT.stanceMax) return done("I will skip the foot check.");
    if (!there) return this.show("Step into the picture", false);
    if ([11, 12, 23, 24, 27, 28].some(i => lm[i].visibility < .5)) return this.correct(aimFix(this.name, lm) || "Step back so I can see your feet");
    const where = this.placement(lm); if (where) return this.correct(where);
    if (fDist(lm[11], lm[12]) < .5 * fDist(sh(lm), hp(lm))) return this.correct("Face the camera so I can check your feet");
    const r = fDist(lm[27], lm[28]) / fDist(lm[11], lm[12]);
    if (r < want.min) { this.held("feet", false); return this.correct("Move your feet wider apart"); }
    if (r > want.max) { this.held("feet", false); return this.correct("Bring your feet closer together"); }
    this.show("Good stance. Hold it", true);
    if (this.held("feet", true) > WAIT.stance) done("Good stance. Keep your feet there" + (viewText(this.name) === "Face the camera." ? "." : ", and turn side-on."));
  }

  toSetup() { this.dead = false; Ears.stop(); this.state = "setup"; this.since = {}; this.trail = []; }
  countdown() {
    Ears.stop(); this.state = "count"; this.since = {}; this.secs = this.hooks.count ? this.hooks.count() : 10; this.left = this.secs * 1000; this.prev = this.now;
    this.hooks.say("I can see you. " + this.secs + " seconds to get ready."); this.hooks.on("count");
  }
  yes() {
    if (this.state === "break") return this.go("resume");
    if (this.state === "stance") STANCE_OK.add(this.name);              /* "yes" or a tap skips the foot check */
    if (this.state === "count") return this.go();                       /* a second tap starts at once */
    if (this.state === "setup" || this.state === "stance") this.countdown();
  }
  go(event) {
    this.dead = false; Ears.stop(); this.state = "live"; this.since = {}; this.trk.begin();
    this.lastRep = this.lastMove = this.now; this.show("Go", true);
    this.hooks.on(event || "live");
  }
  takeBreak(why) {
    this.state = "break"; this.breakAt = this.now; this.note = why; this.since = {}; this.backAt = null; this.waves = {}; this.trk.begin();
    this.hooks.say(why + (why === "I cannot see you." ? " I will carry on when you are back and moving." : " Taking a break. Start moving when you are ready.")); this.hooks.on("break", why);
    Ears.start(() => this.yes());
  }
  stop() { this.dead = true; Ears.stop(); Pose.hint = null; }

  frame(lm, t) {
    this.now = t;
    const there = !!lm && lm.some(p => p.visibility > .5), sees = there && canSee(this.name, lm);
    const still = there && this.still(lm);

    if (this.state === "setup" && stanceOf(this.name) && !STANCE_OK.has(this.name)) {
      this.state = "stance"; this.stanceAt = t; this.toldAt = t; this.since = {};
      this.hooks.say("First, face the camera with your feet " + stanceOf(this.name).say + ".");
      Ears.start(() => this.yes());
    }
    if (this.state === "stance") return this.stanceFrame(lm, there);
    if (this.state === "setup") {
      if (!sees) { this.held("still", false); this.held("any", false); const aim = there && aimFix(this.name, lm); return aim ? this.correct(aim) : this.show(there ? showMe(this.name) : "Step into the picture", false); }
      const fix = postureFix(this.name, lm) || this.placement(lm) || placeFix(this.name, lm);
      if (fix && this.held("fix", true) < 15000) { this.held("still", false); this.held("any", false); return this.correct(fix); }   /* after 15 s it moves on anyway */
      const pos = this.startOk(lm), type = this.trk.cfg && this.trk.cfg.type;
      const a = this.held("still", still && pos), b = this.held("any", true);
      if (a > WAIT.still || b > WAIT.anyway) return this.countdown();        /* seen long enough is enough, even if you never stand still */
      if (!pos) this.show(STANDING.includes(type) ? "Stand up straight" : "Get into the start position", false);
      else this.show(still ? "Good. Hold still..." : "Hold still", still);
    } else if (this.state === "count") {
      const dt = Math.min(500, t - this.prev); this.prev = t;
      if (!sees) { if (this.held("gone", true) > 4000) return this.toSetup(); return this.show(aimFix(this.name, lm || []) || "Step back into the picture", false); }
      this.held("gone", false); this.left -= dt;
      const secs = Math.max(0, Math.ceil(this.left / 1000));
      if (secs !== this.secs) { this.secs = secs; if (secs && secs <= 3) this.hooks.say(String(secs)); this.hooks.on("count"); }
      if (!secs) { this.hooks.say("Go"); return this.go(); }
      const fix = postureFix(this.name, lm);
      this.show(fix || "Get into position. Starting in " + secs, !fix);
    } else if (this.state === "live") this.live(lm, t, there, sees, still);
    else this.waiting(lm, t, sees);
  }

  live(lm, t, there, sees, still) {
    const events = this.trk.frame(lm, t), c = this.trk.cfg, kind = c ? c.kind : "seen";
    events.forEach(e => {
      if (e.k === "rep") { this.lastRep = this.lastMove = t; }
      if (e.k !== "nobody" && e.k !== "hidden") this.hooks.on(e.k, e);
    });
    if (this.state !== "live" || this.dead) return;        /* the set just ended */
    if (this.trk.moving || !still) this.lastMove = t;
    if (this.held("gone", !sees) > WAIT.gone) return this.takeBreak("I cannot see you.");
    if (!sees) { const aim = there && aimFix(this.name, lm); return aim ? this.correct(aim) : this.show(there ? showMe(this.name) : "Step into the picture", false); }
    const h = this.trk.hint; this.show(h ? h.text : "I am watching", h ? h.good : true);
    if (kind === "reps" || kind === "move") {
      if (t - this.lastMove > WAIT.stopped) this.takeBreak("You stopped.");
      else if (t - this.lastRep > WAIT.noRep) this.takeBreak("You look like you need a moment.");
    } else if (kind === "hold" && this.held("bad", h && !h.good) > WAIT.badHold) this.takeBreak("You came out of the position.");
  }

  /* break or rest: only a proper rep (or a good hold) carries on */
  waiting(lm, t, sees) {
    const rest = this.state === "rest", c = this.trk.cfg;
    /* you walked out: it carries on by itself once you are back in the picture and moving */
    if (!rest && this.note === "I cannot see you.") {
      if (!sees) this.backAt = null;
      else if (this.backAt == null) this.backAt = t;
      else if (t - this.backAt > 1000 && !this.still(lm)) { this.hooks.say("I see you. Carry on."); return this.go("resume"); }
    }
    if (!rest && sees && t - this.breakAt > 3000 && this.held("back", !this.still(lm)) > 1500) { this.hooks.say("Carry on."); return this.go("resume"); }
    const events = sees ? this.trk.frame(lm, t) : [];
    const reps = events.filter(e => e.k === "rep");
    if (reps.length) { this.go(rest ? "skiprest" : "resume"); return reps.forEach(r => this.hooks.on("rep", r)); }
    if (!rest) {
      if (c && c.kind === "hold" && this.held("good", sees && this.trk.hint && this.trk.hint.good) > 2000) return this.go("resume");
      if (sees && this.waved(lm)) return this.go("resume");
      this.show("Break " + Math.round((t - this.breakAt) / 1000) + " s. Start moving to carry on", false);
    } else this.show("Rest. Keep going to skip it", true);
  }
}