/* ==========================================================================
   guard.js  -  the "coach in person". It decides WHEN reps may be counted.
     setup -> waits until it can see you, in the start position, standing still
     ask   -> "Are you ready?"  Answer by saying yes, raising one hand, or tapping
     ready -> you said yes; waits for you to settle, then says Go
     live  -> only now does form.js count reps
     break -> you stopped or walked off. One proper rep (or yes) carries on
     rest  -> the rest between sets. A proper rep skips the rest
   TUNING: the waiting times are in WAIT below (milliseconds).
   ========================================================================== */
"use strict";

const WAIT = { still: 1800, settle: 800, hand: 600, stopped: 8000, noRep: 18000, gone: 4000, badHold: 8000 };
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
    if ((c.type === "squat" || c.type === "lunge") && leanOf(lm, SIDES.L) > 25 && leanOf(lm, SIDES.R) > 25) return false;
    return (c.s - m.a) / (c.s - c.t) < .3;
  }
  /* one hand above the head, the other one down */
  handUp(lm) {
    const up = w => lm[w].visibility > .5 && lm[0].visibility > .5 && lm[w].y < lm[0].y - .1 * unitOf(lm), down = w => lm[w].y > lm[0].y + .2 * unitOf(lm);
    return (up(15) && down(16)) || (up(16) && down(15));
  }

  toSetup() { this.dead = false; Ears.stop(); this.state = "setup"; this.since = {}; this.trail = []; }
  ask() {
    this.state = "ask"; this.since = {};
    this.hooks.say("Are you ready? Say yes, or raise one hand."); this.hooks.on("ask");
    Ears.start(() => this.yes());
  }
  yes() {
    if (this.state === "break") return this.go("resume");
    if (this.state !== "ask" && this.state !== "setup") return;
    Ears.stop(); this.state = "ready"; this.since = {}; this.trail = []; this.hooks.say("Okay. Get into position.");
  }
  go(event) {
    this.dead = false; Ears.stop(); this.state = "live"; this.since = {}; this.trk.begin();
    this.lastRep = this.lastMove = this.now; this.show("Go", true);
    this.hooks.on(event || "live");
  }
  takeBreak(why) {
    this.state = "break"; this.breakAt = this.now; this.note = why; this.since = {}; this.trk.begin();
    this.hooks.say(why + " Taking a break. Do a rep, or say yes, when you are ready."); this.hooks.on("break", why);
    Ears.start(() => this.yes());
  }
  stop() { this.dead = true; Ears.stop(); Pose.hint = null; }

  frame(lm, t) {
    this.now = t;
    const there = !!lm && lm.some(p => p.visibility > .5), sees = there && canSee(this.name, lm);
    const still = there && this.still(lm);

    if (this.state === "setup") {
      if (!sees) { this.held("still", false); this.held("any", false); return this.show(there ? showMe(this.name) : "Step into the picture", false); }
      const pos = this.startOk(lm), type = this.trk.cfg && this.trk.cfg.type;
      const a = this.held("still", still && pos), b = this.held("any", still);
      const talking = window.speechSynthesis && speechSynthesis.speaking && b < 15000;   /* let the how-to finish */
      if (!talking && (a > WAIT.still || b > 6000)) return this.ask();        /* 6 s of stillness is enough even if the angle looks unusual */
      if (!pos) this.show(STANDING.includes(type) ? "Stand up straight" : "Get into the start position", false);
      else this.show(still ? "Good. Hold still..." : "Hold still", still);
    } else if (this.state === "ask") {
      if (this.held("gone", !sees) > 2000) return this.toSetup();
      if (this.held("hand", sees && this.handUp(lm)) > WAIT.hand) return this.yes();
      this.show("Ready? Say YES or raise one hand", true);
    } else if (this.state === "ready") {
      const ok = sees && this.startOk(lm) && still && !this.handUp(lm);
      if (this.held("set", ok) > WAIT.settle || this.held("wait", true) > 7000) { this.hooks.say("Go"); return this.go(); }
      this.show(sees ? "Get into position" : showMe(this.name), ok);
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
    if (!sees) return this.show(there ? showMe(this.name) : "Step into the picture", false);
    const h = this.trk.hint; this.show(h ? h.text : "I am watching", h ? h.good : true);
    if (kind === "reps" || kind === "move") {
      if (t - this.lastMove > WAIT.stopped) this.takeBreak("You stopped.");
      else if (t - this.lastRep > WAIT.noRep) this.takeBreak("You look like you need a moment.");
    } else if (kind === "hold" && this.held("bad", h && !h.good) > WAIT.badHold) this.takeBreak("You came out of the position.");
  }

  /* break or rest: only a proper rep (or a good hold) carries on */
  waiting(lm, t, sees) {
    const rest = this.state === "rest", c = this.trk.cfg;
    const events = sees ? this.trk.frame(lm, t) : [];
    const rep = events.find(e => e.k === "rep");
    if (rep) { this.go(rest ? "skiprest" : "resume"); return this.hooks.on("rep", rep); }
    if (!rest) {
      if (c && c.kind === "hold" && this.held("good", sees && this.trk.hint && this.trk.hint.good) > 2000) return this.go("resume");
      if (this.held("hand", sees && this.handUp(lm)) > WAIT.hand) return this.go("resume");
      this.show("Break " + Math.round((t - this.breakAt) / 1000) + " s. Do a rep or say YES", false);
    } else this.show("Rest. Keep going to skip it", true);
  }
}