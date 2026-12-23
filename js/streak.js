/* ==========================================================================
   streak.js  -  streak rules and your mood face. Used by the app AND by sw.js
   (so phone notifications know your streak). No screen code here.
   Your week = 7 days counted from your start date.
   ========================================================================== */
"use strict";

const TARGET = 5;
const dayDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

function streakInfo(start, done, today) {
  const counts = {};
  new Set(done).forEach(d => { const w = Math.floor(dayDiff(start, d) / 7); if (w >= 0) counts[w] = (counts[w] || 0) + 1; });
  const age = Math.max(0, dayDiff(start, today)), week = Math.floor(age / 7), inWeek = counts[week] || 0;
  let streak = inWeek;
  for (let w = week - 1; w >= 0 && (counts[w] || 0) >= TARGET; w--) streak += counts[w];
  const weeksWon = Object.keys(counts).filter(w => counts[w] >= TARGET).length;
  const doneToday = done.includes(today);
  const daysLeft = 7 - (age % 7) - (doneToday ? 1 : 0), need = Math.max(0, TARGET - inWeek);
  const past = done.filter(d => d <= today).sort();
  const idle = past.length ? dayDiff(past[past.length - 1], today) : age;
  return { streak, week, inWeek, need, daysLeft, weeksWon, counts, doneToday, idle, lost: need > daysLeft };
}

/* The longer you stay away, the stronger the face. [days away, face, words] */
const AWAY = [[28, "👻", "I have become a ghost waiting for you."], [21, "🪦", "Three weeks. Here lies your streak."], [14, "💀", "Two weeks without you."],
  [7, "👿", "A whole week. I am furious."], [6, "🤬", "Six days, Sarah. SIX."], [5, "😡", "Five days. I am really angry now."],
  [4, "😠", "Four days. This is not the plan."], [3, "😢", "Three days. I am crying over here."], [2, "🥺", "Two days. Please come back."]];

function mood(i) {
  if (i.doneToday) return i.need ? ["🤩", `Done today. ${i.inWeek} of ${TARGET} this week.`] : ["🏆", "Week complete. You did it."];
  if (!i.need) return ["😎", "Week complete. Anything more is a bonus."];
  const away = AWAY.find(a => i.idle >= a[0]);
  if (away) return [away[1], away[2] + " The short version is enough today."];
  if (i.lost) return ["😞", "This week cannot reach 5 any more. Train anyway, the habit still counts."];
  if (i.need === i.daysLeft) return ["😨", "No rest days left this week. Today matters."];
  return ["🙂", `${i.need} more this week. You have ${i.daysLeft} days.`];
}