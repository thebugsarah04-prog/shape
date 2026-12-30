/* ==========================================================================
   api.js  -  a small, read-only "front door" so your personal assistant (PA) can later ask
   about your workouts. Connecting it to the PA backend is a later step.
   ========================================================================== */
"use strict";

const APP_VERSION = "3.12.0";

window.ShapeAPI = {
  version: APP_VERSION,
  today() {
    const dow = new Date().getDay(), s = sessionFor("main", dow);
    return { date: tdy(), planned: isTrainDay(dow), done: isDone(tdy()), title: s.t, time: dayTime(dow), exercises: s.blocks.flatMap(b => b.names.map(n => ({ name: n, do: rxText(rx(n, b.kind, adjToday())) }))) };
  },
  stats() { const i = info(); return { streak: i.streak, thisWeek: i.inWeek, target: TARGET, weeksWon: i.weeksWon, workouts: S.get("done", []).length, stage: stageNo(), weight: weightProgress().cur, sugarThisWeek: sugarWeek(0) }; },
  snapshot() { return { app: "Shape", version: APP_VERSION, generated: new Date().toISOString(), today: this.today(), stats: this.stats() }; }
};