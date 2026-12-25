# Strength Block

A personal, offline-capable workout log for the eight-week program in
[the program guide](docs/program-guide.txt). It uses plain HTML, CSS and
JavaScript modules. There are no dependencies or build tools. The log can
optionally sync through [Supabase](https://supabase.com).

## Run

From this folder, run `npm start` and open `http://localhost:8000/` (set `PORT`
to use another port). Any static host that serves JavaScript modules works,
including at a sub-path such as `/strength-block/`. Opening index.html directly
from disk won't load the modules. Avoid `python3 -m http.server`: it drops some
of the app's parallel file requests, which leaves the first load blank.

To install on a phone, serve the folder over HTTPS. Open the URL once online,
then choose **Share → Add to Home Screen** in Safari on iPhone or **Add to
Home Screen / Install app** from the Chrome menu on Android. Reopen from the
icon and check offline access before going to the gym. Service workers require
HTTPS or a localhost development origin.

The app opens from its offline copy first. Each launch downloads the latest
files in the background and the following launch switches to them, so after
publishing a change, open the app twice to see it. Add any new file to the
`shell` list in `sw.js`; a test fails if one is missing.

## Use

- The first block starts on the next Monday, or today if today is a Monday.
  Adjust this in Settings → Block starts.
  Today opens the current day or resumes a workout edited today. Tap the active
  Today tab to return to the calendar day. Program opens any week or session.
- Tap **See how to do it** in an exercise for an animated demo, the key steps and
  a link to real videos. Warm-up steps show the same figures. The demos are drawn
  by the app, so they work offline; the video links need a connection.
- Each exercise shows the sets and RPE you logged **last time**, including from your previous
  block. It appears once that exercise has an earlier log.
- The day's first barbell lift lists ramp-up sets with the plates for each side. They follow
  the weight of the first working set, aren't logged, and go away once a set is done.
- Tap a weight for direct entry and barbell plates. The check button records a
  set and starts the shortest prescribed rest interval by default. The timer
  presets can replace that interval. Phone sleep can delay sound and vibration.
  The elapsed time is recalculated when the app wakes.
- Log the top-set RPE on the three main lifts and the highest working RPE on
  other lifts. Record elbow pain before training and at its peak for each lift.
  Return the next morning for the baseline check. Gate sessions need a before
  score and a next-morning score to pass. Bench rows advance independently.
- In Settings, rollover becomes available after week 8 or when its Saturday
  session is completed. The next block starts on the next Monday, including
  today if already Monday. Finish any delayed bench rows before rolling over
  if you want their results in the new plan.

The squat and deadlift loads are heavier than the printed guide's. They are based on
maxes of 182.5 kg and 190 kg instead of 180 kg. A block already in progress moves to
them when the app loads, and its logged sets are kept. Bench follows the guide.

Tuesday swaps the guide's leg press and seated leg curl for cable lateral raises and
face-away cable curls. Squats get a third back-off set from week 2, except in the deload
and test weeks. Sets logged for the old exercises still show in their session.

To rest on a training day, open the session and tap **Change training days**. You can push
the rest of the week back a day or move one session. Only that week changes.

## Data and backups

Edits are saved immediately in this browser's local storage under
`strength-block.v1`. The app keeps archived blocks in that same record. An
unreadable record is copied to `strength-block.v1.unreadable` before recovery.
Storage belongs to the browser and origin. Clearing it, changing device or
switching between a browser and a standalone app can leave you without your log.
**Export Backup (JSON)** regularly from Settings and keep a separate copy.
Import validates the file and asks for confirmation before replacing local data.

## Cloud sync

Sign in under Settings → Cloud sync to keep the log in Supabase and use it on other
devices. The app still saves on the device first and works offline. It uploads shortly
after a change, and checks for changes when it opens, returns to the screen or comes back
online. Running timers stay on their own device.

If two devices both changed the log since they last synced, the app asks which copy to
keep. The other copy is kept in that browser under `strength-block.v1.replaced`. Resetting
or importing data while signed in replaces the cloud copy too.

To connect a Supabase project:

1. Run [supabase/schema.sql](supabase/schema.sql) in its SQL Editor.
2. Under Authentication, turn off new sign-ups, then add a user with an email and password
   and confirm it automatically. That is the app's sign-in.
3. Put the project URL and publishable key in `js/config.js`. Both are safe to publish,
   because the table's rules let each user reach only their own row. Never use a secret key.

Free Supabase projects pause after a period without use. The app keeps working on the
device meanwhile, and syncs again once the project is resumed from the dashboard.

## Source and tests

- `js/logic/data.js` holds the schedule, cues, original loads and warm-up.
  `program.js`, `gate.js` and `progression.js` rebuild the prescription from
  the log. `scores.js` contains the coefficients and editable record split.
- `js/logic/demos.js` holds the poses for the animated movement demos, and
  `js/logic/figure.js` turns them into line figures. To adjust one, change its
  numbers; the picture is 120 × 100 with the floor at y = 94.
- `js/sync.js` keeps the device and Supabase in step.
- `js/main.js`, `js/store.js`, `js/ui/` and `css/` handle the browser interface.
- Run `node --test` or `npm test` with Node 25. No install step is needed.
  Run `node scripts/make-icons.mjs` to regenerate the SVG and three PNG icons.
- Code is formatted with Prettier using the settings in `.prettierrc`.
