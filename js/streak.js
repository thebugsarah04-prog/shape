/* ==========================================================================
   streak.js  -  streak rules and your mood face. Used by the app AND by sw.js
   (so phone notifications know your streak). No screen code here.
   Your week runs Sunday to Saturday.
   ========================================================================== */
"use strict";

const TARGET = 5;
const dayDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

/* the Sunday that begins the week containing this day */
const sundayOf = d => new Date(Date.parse(d + "T00:00:00Z") - new Date(d + "T00:00:00Z").getUTCDay() * 864e5).toISOString().slice(0, 10);

function streakInfo(begin, done, today) {
  const start = sundayOf(begin);                  /* every week is counted from a Sunday */
  const counts = {};
  new Set(done).forEach(d => { const w = Math.floor(dayDiff(start, d) / 7); if (w >= 0) counts[w] = (counts[w] || 0) + 1; });
  const age = Math.max(0, dayDiff(start, today)), week = Math.floor(age / 7), inWeek = counts[week] || 0;
  let streak = inWeek;
  for (let w = week - 1; w >= 0 && (counts[w] || 0) >= TARGET; w--) streak += counts[w];
  const weeksWon = Object.keys(counts).filter(w => counts[w] >= TARGET).length;
  const doneToday = done.includes(today);
  const daysLeft = 7 - (age % 7) - (doneToday ? 1 : 0), need = Math.max(0, TARGET - inWeek);
  const past = done.filter(d => d <= today).sort();
  const idle = past.length ? dayDiff(past[past.length - 1], today) : Math.max(0, dayDiff(begin, today));
  return { streak, week, inWeek, need, daysLeft, weeksWon, counts, doneToday, idle, lost: need > daysLeft };
}

/* ---- Your coach's face. The longer you stay away, the stronger it gets.
   Each row: [face, line, line...]. A different line is used on different days. Add your own lines freely. ---- */
const AWAY = [
  [28, "👻", "I have become a ghost waiting for you.", "Boo. Remember me? Your workout."],
  [21, "🪦", "Three weeks. Here lies your streak.", "I brought flowers for your streak."],
  [14, "💀", "Two weeks without you.", "I am just bones now, Sarah."],
  [7,  "👿", "A whole week. I am furious.", "Seven days. You and I need to talk."],
  [6,  "🤬", "Six days, Sarah. SIX.", "Six days. I have no polite words left."],
  [5,  "😡", "Five days. I am really angry now.", "Five days. The mat is collecting dust."],
  [4,  "😠", "Four days. This is not the plan.", "Four days. I am not smiling."],
  [3,  "😢", "Three days. I am crying over here.", "Three days. Was it something I said?"],
  [2,  "🥺", "Two days. Please come back.", "I saved your spot. Come today?"]
];
const FACES = {
  trophy:  ["🏆", "Week complete. You did it.", "Five out of five. Take a bow."],
  done:    ["🤩", "Done today. I am so proud.", "You showed up. That is the whole secret."],
  fire:    ["🥳", "Done today, and your streak is on fire.", "Look at you. Unstoppable."],
  bonus:   ["😎", "Week complete. Anything more is a bonus.", "You have earned your rest."],
  lost:    ["😞", "This week cannot reach 5 any more. Train anyway, the habit still counts.", "New week soon. One workout today keeps you warm."],
  today:   ["😨", "No rest days left this week. Today matters.", "It is now or the streak. Let us go."],
  late:    ["😰", "The day is nearly over and we have not trained.", "Evening already. Even the short version counts."],
  nudge:   ["😏", "Afternoon. Your mat is looking at you.", "I am waiting. Patiently. Mostly."],
  morning: ["🌞", "Good morning. Today is a good day to move.", "New day. Shall we?"],
  calm:    ["🙂", "Ready when you are.", "Small steps still count."]
};

/* hour is only passed by tests; normally it is the time on your device */
function mood(i, hour = new Date().getHours()) {
  const turn = Math.floor(Date.now() / 864e5);
  const pick = (row, extra = "") => [row[0], row[1 + turn % (row.length - 1)] + extra];
  const left = ` ${i.need} more this week, ${i.daysLeft} day${i.daysLeft === 1 ? "" : "s"} to do it.`;
  if (i.doneToday) return !i.need ? pick(FACES.trophy) : pick(i.streak >= 10 ? FACES.fire : FACES.done, left);
  if (!i.need) return pick(FACES.bonus);
  const away = AWAY.find(a => i.idle >= a[0]);
  if (away) return pick(away.slice(1), " The short version is enough today.");
  if (i.lost) return pick(FACES.lost);
  if (i.need === i.daysLeft) return pick(FACES.today);
  return pick(hour >= 18 ? FACES.late : hour >= 12 ? FACES.nudge : hour >= 5 ? FACES.morning : FACES.calm, left);
}