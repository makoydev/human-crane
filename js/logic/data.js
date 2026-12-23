export const lifts = ['bench', 'squat', 'deadlift']
export const maxes = { bench: 110, squat: 182.5, deadlift: 190 }
export const plans = {
  bench: [85, 90, 95, 85, 87.5, 92.5, 97.5, [112.5, 115]],
  squat: [142.5, 150, 157.5, 142.5, 150, 157.5, 165, [187.5, 192.5]],
  deadlift: [147.5, 155, 162.5, 145, 152.5, 160, 170, [190, 195]],
}
// The printed guide's loads, built on 180 kg maxes. A saved block still using them
// is moved to the plans above when it is loaded (see upgradeLoads in backup.js).
export const guideMax = 180
export const guidePlans = {
  squat: [140, 147.5, 155, 140, 147.5, 155, 162.5, [185, 190]],
  deadlift: [140, 147.5, 155, 140, 147.5, 155, 165, [185, 190]],
}
export const starts = { tempo: 75, high: 115, rdl: 110, incline: 28 }
export const waves = [
  'First wave',
  'Build',
  'Peak triple',
  'Deload',
  'Second wave',
  'Build',
  'Peak triple',
  'Taper and test',
]
export const reps = [5, 4, 3, 3, 5, 4, 3, 1]
export const targets = [7, 7.5, 8, 6, 7.5, 8, 8.5, '9–9.5']
export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const titles = [
  'Heavy bench',
  'Heavy low-bar squat',
  'Rest day',
  'Heavy deadlift',
  'Volume bench',
  'Squat, hinge & press',
  'Rest day',
]
export const training = [0, 1, 3, 4, 5]

function exercise(id, name, sets, range, effort, rest, cue, type = 'machine') {
  return {
    id,
    name,
    sets,
    range,
    effort,
    rest,
    cue,
    bar: type === 'bar',
    db: type === 'db',
    main: lifts.includes(id),
  }
}

export const schedule = {
  0: [
    exercise(
      'bench',
      'Paused barbell bench press',
      4,
      [5],
      [7],
      [180, 300],
      'Pause for one second on the chest. Use the readiness gate and calculate back-offs from your actual top set.',
      'bar',
    ),
    exercise(
      'row',
      'Chest-supported row',
      4,
      [8, 10],
      [8],
      [120],
      'Use a machine or incline dumbbells to spare the lower back. Straps are fine if gripping tires your forearms before Tuesday.',
    ),
    exercise(
      'rope',
      'Cable rope pushdown',
      3,
      [15, 20],
      [6, 7],
      [60, 90],
      'Return the rope slowly over three seconds. Keep it smooth and easy. Finish with at least three good reps left before squats.',
    ),
  ],
  1: [
    exercise(
      'squat',
      'Low-bar back squat',
      3,
      [5],
      [7],
      [180, 300],
      'Set the bar on the rear-delt shelf. Your hands steady it. Walk in flat-footed and touch both uprights before lowering onto the hooks.',
      'bar',
    ),
    exercise(
      'lateral',
      'Cable lateral raise',
      3,
      [12, 20],
      [8, 9],
      [60, 90],
      'Set the pulley low and work one arm at a time. Lead with the elbow, stop at shoulder height and keep the wrist relaxed.',
    ),
    exercise(
      'biceps',
      'Face-away cable curl',
      3,
      [10, 15],
      [7, 8],
      [60, 90],
      'Face away from a low pulley and let your arm start slightly behind you. Work one arm at a time, lower slowly and stop if your elbow complains.',
    ),
  ],
  3: [
    exercise(
      'deadlift',
      'Conventional deadlift',
      3,
      [5],
      [7],
      [180, 300],
      'Warm up double overhand. Strap in for the top set and back-offs. Keep arms long and reset each rep. No mixed grip.',
      'bar',
    ),
    exercise(
      'pulldown',
      'Lat pulldown',
      3,
      [8, 12],
      [8],
      [90, 120],
      'Use a neutral or medium grip. Straps are fine to spare grip before curls.',
    ),
    exercise(
      'hammer',
      'Dumbbell hammer curl',
      3,
      [10, 15],
      [7, 8],
      [90, 120],
      'Lower for three seconds with palms facing in. Stop if symptoms rise.',
      'db',
    ),
  ],
  4: [
    exercise(
      'tempo',
      'Tempo barbell bench press',
      4,
      [5],
      [7],
      [120, 180],
      'Lower for three seconds, pause one second and press. Start around 75 kg only if comfortable. Practise the touch point without grinding before Saturday.',
      'bar',
    ),
    exercise(
      'cable',
      'Seated cable row',
      3,
      [10, 12],
      [8],
      [90, 120],
      'Use a neutral handle and squeeze for one second. Keep the lower back fresh after Thursday.',
    ),
    exercise(
      'deck',
      'Reverse pec deck',
      3,
      [12, 20],
      [8, 9],
      [60, 90],
      'Keep arms nearly straight. Train the rear delts for your squat shelf without more direct triceps work.',
    ),
  ],
  5: [
    exercise(
      'high',
      'Paused high-bar squat',
      4,
      [5],
      [7],
      [120, 180],
      'Start around 115 kg. Use a wide thumbless grip if secure and a two-second pause. Practise depth and leg drive.',
      'bar',
    ),
    exercise(
      'rdl',
      'Romanian deadlift',
      3,
      [8],
      [7],
      [120, 180],
      'Start around 110 kg with straps. Keep RDLs at RPE 7. In weeks 3 and 7, cut to 2 × 8 if your back is tired from Thursday.',
      'bar',
    ),
    exercise(
      'incline',
      'Incline dumbbell press',
      3,
      [8, 12],
      [7, 7.5],
      [120, 180],
      'Use a 30° bench, palms neutral or angled 45°. Start around 28–30 kg per hand if comfortable. Leave 2–3 clean reps. Lower the next load if Monday feels weaker or the elbow worsens.',
      'db',
    ),
  ],
}
// Exercises that used to fill a slot, by day and slot index. A session that logged one
// still shows it. Logs in these slots carry the exercise's `id` to tell them apart, except for
// the first one listed, which was logged before ids existed.
export const replaced = {
  1: {
    1: [
      exercise(
        'leg',
        'Leg press',
        3,
        [10, 15],
        [8, 9],
        [120, 180],
        'Use full controlled depth with your pelvis supported and a relaxed grip on the handles.',
      ),
    ],
    2: [
      exercise(
        'curl',
        'Seated leg curl',
        3,
        [8, 12],
        [7.5, 8],
        [90, 120],
        'Leave at least two reps in reserve before Thursday’s pull. A lying curl works in the same slot if needed.',
      ),
      exercise(
        'crunch',
        'Kneeling cable crunch',
        3,
        [10, 15],
        [8],
        [60, 90],
        'Curl your ribs toward your hips and keep the hips still. Hold the rope beside your head without pulling with your arms.',
      ),
    ],
  },
}
export const checklist = [
  'J-cups lowered 1 notch',
  'Wide grip',
  'Bare-wrist warm-ups to ~130 kg',
  'Grippy cotton shirt',
]
export const warmup = [
  [
    40,
    'Doorway pec stretch',
    '20 seconds per side. Rest a forearm on the frame and turn gently to a light stretch.',
  ],
  [
    40,
    'Supported lat stretch',
    '20 seconds per side. Hold the frame comfortably, sit the hips back and relax your grip.',
  ],
  [
    40,
    'Band / PVC pass-throughs',
    'Use a wide grip for 5–8 easy arcs. Stop before pinching and reverse if needed.',
  ],
  [
    60,
    'Elbow warm-up',
    'Allow 15 seconds to set up. Do 15–20 very light pushdowns or hammer curls, or one moderate 30–45 second cable triceps hold with elbows partly bent. Rest for the remaining time.',
  ],
]
