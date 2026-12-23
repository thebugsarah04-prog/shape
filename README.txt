SHAPE 3.0 (solo)

FOLDERS
index.html              the page
css/styles.css          all looks
icons/                  app icons
js/exercises.js         234 exercises              <- add or edit exercises here
js/plan.js              stages, days, times        <- change your plan here
js/streak.js            streak rules and emoji     <- change the messages here
js/store.js             saving, stages, sets/reps
js/workout.js           Today, Plan, Library
js/runner.js            the guided workout
js/camera.js, form.js   camera and rep judging     <- tune depth numbers in form.js
js/proof.js, coach.js, habits.js, progress.js, notify.js, api.js, app.js
sw.js, manifest.json    offline, updates, install (must stay here)
push/send.mjs           sends phone reminders
.github/workflows/      the reminder timetable (hidden folder, keep it)

HOW IT WORKS
- 5 workouts = 1 week. Your week is 7 days counted from your start date. Under 5 when it ends: streak restarts.
- A session counts when you finish at least 60% of the sets. The short version counts too.
- Morning and bedtime sessions are extra movement. They do not count toward the 5.
- A new stage needs BOTH enough weeks AND enough workouts. Skipping does not make it harder.

1) TEST ON THE LAPTOP
   Open this folder in VS Code, then Terminal:   python -m http.server 8000
   Open Chrome at:   http://localhost:8000      (double-clicking index.html will not work properly)

2) PUT IT ON GITHUB
   VS Code > Source Control > Publish to GitHub > Public. Everything in THIS folder must be at the top
   of the repository (index.html at the top, not inside another folder).
   On github.com: the repository > Settings > Pages > Deploy from a branch > main, / (root) > Save.
   After a few minutes it shows your web link.

3) PUT IT ON YOUR PHONE
   Open the link in Chrome on the Redmi > menu (three dots) > Add to Home screen / Install app.
   Allow camera and notifications. Open it once with internet and start a camera workout so the
   camera model downloads.

4) PHONE REMINDERS (works with the app closed)
   a. In the app: More > Set up phone alerts > Copy secret.
   b. GitHub repository > Settings > Secrets and variables > Actions > New repository secret.
      Name: SHAPE_PUSH     Value: paste > Add secret.
   c. Actions tab > Shape reminders > Run workflow. Your phone should buzz within a minute or two.
   Times are 6:50 am, 3:45 pm and 8:50 pm (change them in .github/workflows/reminders.yml).
   GitHub can run late. After 60 days with no change to the repository it may pause the timetable:
   it emails you, and you press Enable in the Actions tab.
   Redmi: Settings > Apps > Chrome > Battery saver > No restrictions, or reminders may be delayed.

5) UPDATING LATER
   Replace the files, then commit and push. The phone updates itself the next time you open the app
   with internet. Your saved data stays.

YOUR DATA
   Lives only on the device. Phone and laptop do not sync. Use More > Backup / Restore. Back up every
   two weeks. Never put a backup file or the secret into the GitHub repository (it is public).
