// What each movement looks like: the poses for its animated demo and a few plain steps.
// Poses are described in js/logic/figure.js. The picture is 120 wide and 100 tall with
// the floor at y = 94; lifters face right unless the demo says otherwise.
import { fromAbove } from './figure.js'

const ring = ([x, y], r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

// ---------- Barbell lifts ----------

const flatBench = 'M32 66H78M42 66V94M70 66V94'
const onBench = { hip: [72, 62], torso: 270, ankle: [84, 94], press: true }
const benchTop = { ...onBench, hand: [50, 34] }
const benchBottom = { ...onBench, hand: [54, 53] }

const bench = {
  props: flatBench,
  gear: [{ type: 'plate' }],
  poses: [
    { ...benchTop, time: { hold: 0.5 } },
    { ...benchBottom, time: { move: 1.3, hold: 1, back: 0.9 } },
  ],
  note: '1-second pause on the chest',
  steps: [
    'Pull your shoulder blades back and down, feet planted.',
    'Lower the bar to your lower chest and pause for a full second.',
    'Press back up until the bar is over your shoulders.',
  ],
}

const tempo = {
  ...bench,
  poses: [
    { ...benchTop, time: { hold: 0.5 } },
    { ...benchBottom, time: { move: 3, hold: 1, back: 0.9 } },
  ],
  note: '3 seconds down · 1-second pause · press',
  steps: [
    'Count three seconds on the way down.',
    'Pause for one second on the chest, then press.',
    'Touch the same spot on every rep.',
  ],
}

const feet = { ankle: [54, 94] }
const squat = {
  gear: [{ type: 'plate' }],
  poses: [
    { ...feet, hip: [54, 56], torso: 6, bar: 6, time: { hold: 0.5 } },
    { ...feet, hip: [45, 79], torso: 42, bar: 6, time: { move: 1.4, hold: 0.2, back: 1.2 } },
  ],
  note: 'Bar low on the rear delts · hips just below knees',
  steps: [
    'Set the bar on the shelf of your rear delts, below the top of the shoulders.',
    'Sit back and down until your hips drop just below your knees.',
    'Drive up, keeping the bar over the middle of your feet.',
  ],
}

const high = {
  gear: [{ type: 'plate' }],
  poses: [
    { ...feet, hip: [54, 56], torso: 3, bar: 1, time: { hold: 0.5 } },
    { ...feet, hip: [46, 80], torso: 30, bar: 1, time: { move: 1.4, hold: 2, back: 1.2 } },
  ],
  note: 'Bar on top of the traps · 2-second pause at the bottom',
  steps: [
    'Rest the bar on top of your traps.',
    'Stay upright and sit straight down.',
    'Pause for two seconds at the bottom, then drive up with your legs.',
  ],
}

// The substitute for a painful low-bar squat: the same position without the pause.
const easyHigh = {
  ...high,
  search: 'High-bar squat',
  poses: [high.poses[0], { ...high.poses[1], time: { move: 1.4, hold: 0.2, back: 1.2 } }],
  note: 'Bar on top of the traps · easy, smooth reps',
  steps: [
    'Rest the bar on top of your traps.',
    'Stay upright and sit straight down.',
    'Stand back up smoothly, leaving plenty in reserve.',
  ],
}

const lockout = { ...feet, hip: [54, 56], torso: -2, hand: [56, 60], straightArm: true }

const deadlift = {
  gear: [{ type: 'plate' }],
  poses: [
    { ...lockout, hip: [42, 66], torso: 66, head: 44, hand: [59, 84.5], time: { hold: 0.8 } },
    // The knees move back out of the way before the bar passes them.
    { ...lockout, hip: [46, 60], torso: 50, head: 30, hand: [59.5, 73], time: { move: 0.7 } },
    { ...lockout, head: -2, time: { move: 0.7, hold: 0.5 } },
  ],
  note: 'Reset on the floor before every rep',
  steps: [
    'Bar over the middle of your feet, shins close, back flat, arms long.',
    'Push the floor away and stand tall.',
    'Lower the bar to the floor and reset before the next rep.',
  ],
}

const rdl = {
  gear: [{ type: 'plate' }],
  poses: [
    { ...lockout, head: -2, time: { hold: 0.4 } },
    {
      ...lockout,
      hip: [42, 60],
      torso: 72,
      head: 50,
      hand: [58, 80],
      time: { move: 2, hold: 0.3, back: 1.1 },
    },
  ],
  note: 'Hips go back · bar stays close to the legs',
  steps: [
    'Start standing tall with your knees slightly bent.',
    'Push your hips back and slide the bar down to just below your knees.',
    'Keep your back flat, then drive your hips forward to stand.',
  ],
}

// ---------- Dumbbells ----------

const onIncline = { hip: [64, 76], torso: 300, ankle: [82, 94], press: true }
const incline = {
  props: 'M67 83L29 61M67 83H77M50 74V94M70 83V94M44 94H76',
  gear: [{ type: 'dumbbell' }],
  poses: [
    { ...onIncline, hand: [45, 36], time: { hold: 0.4 } },
    { ...onIncline, hand: [48, 52], time: { move: 1.5, hold: 0.3, back: 1 } },
  ],
  note: 'Bench at about 30° · palms facing in',
  steps: [
    'Set the bench to about 30° and hold the dumbbells with palms facing in or angled.',
    'Lower them beside your chest under control.',
    'Press up until your arms are straight over your shoulders.',
  ],
}

const onPad = { hip: [44, 68], torso: 55, head: 70, ankle: [20, 94] }
const row = {
  props: 'M47 73L68 58.5M58 66V94M47 94H69',
  gear: [{ type: 'dumbbell' }],
  poses: [
    { ...onPad, hand: [64, 82.2], elbow: 'left', time: { hold: 0.3 } },
    { ...onPad, hand: [61, 67], elbow: 'left', time: { move: 1, hold: 0.4, back: 1.4 } },
  ],
  note: 'Chest stays on the pad',
  steps: [
    'Lie with your chest on the pad and let your arms hang long.',
    'Pull your elbows back toward your hips.',
    'Lower under control until your arms are straight again.',
  ],
}

const standing = { ankle: [52, 94], hip: [52, 56], torso: 0 }
const hammer = {
  gear: [{ type: 'dumbbell' }],
  poses: [
    { ...standing, arm: [176, 172], time: { hold: 0.3 } },
    { ...standing, arm: [172, 20], time: { move: 1, hold: 0.3, back: 3 } },
  ],
  note: 'Palms face in · 3 seconds down',
  steps: [
    'Stand tall with palms facing each other and elbows by your sides.',
    'Curl up without swinging.',
    'Lower for three seconds.',
  ],
}

// ---------- Cables and machines ----------

const highPulley = [88, 10]
const rope = {
  props: 'M94 6V94M94 10H88' + ring(highPulley, 2.5),
  gear: [
    { type: 'cable', from: highPulley },
    { type: 'handle', r: 2 },
  ],
  poses: [
    { ...standing, hip: [50, 56], ankle: [50, 94], torso: 6, arm: [172, 50], time: { hold: 0.3 } },
    {
      ...standing,
      hip: [50, 56],
      ankle: [50, 94],
      torso: 6,
      arm: [172, 170],
      time: { move: 1, hold: 0.3, back: 3 },
    },
  ],
  note: 'Elbows stay still · 3 seconds back up',
  steps: [
    'Pin your elbows to your sides.',
    'Push down until your arms are straight.',
    'Let the rope rise slowly over three seconds.',
  ],
}

const inSled = { hip: [38, 82], torso: 305, knee: 'up', foot: 320, hand: [41, 87] }
const leg = {
  props: 'M13 71L36 87H47M46 93L96 51',
  gear: [{ type: 'platform', tilt: 320 }],
  poses: [
    { ...inSled, ankle: [67, 58.5], time: { hold: 0.3 } },
    { ...inSled, ankle: [57, 66.6], time: { move: 1.6, hold: 0.3, back: 1.2 } },
  ],
  note: 'Full, controlled depth · hips stay on the pad',
  steps: [
    'Place your feet about shoulder width on the platform.',
    'Lower until your knees come toward your chest, hips staying on the pad.',
    'Press back up without snapping your knees straight.',
  ],
}

const oneArm = { hip: [60, 56], torso: 0, ankle: [55, 94], foot: 270 }
const otherSide = { ankle: [65, 94], arm: [140, 222] }
const lateral = {
  view: 'Seen from the front',
  front: true,
  props: 'M106 6V94M106 88H100' + ring([98, 88], 2.5),
  gear: [
    { type: 'cable', from: [98, 88] },
    { type: 'handle', r: 2 },
  ],
  poses: [
    { ...oneArm, arm: [188, 180], other: otherSide, time: { hold: 0.3 } },
    { ...oneArm, arm: [268, 264], other: otherSide, time: { move: 1, hold: 0.3, back: 2 } },
  ],
  note: 'One arm at a time · stop at shoulder height',
  steps: [
    'Stand side-on to a low pulley and hold the handle with your far hand.',
    'Raise your arm out to the side, leading with the elbow.',
    'Stop at shoulder height, then lower slowly.',
  ],
}

const behind = [15, 88]
const facingAway = { hip: [62, 56], torso: 4, ankle: [62, 94] }
const biceps = {
  props: 'M8 6V94M8 88H13' + ring(behind, 2.5),
  gear: [
    { type: 'cable', from: behind },
    { type: 'handle', r: 2 },
  ],
  poses: [
    { ...facingAway, arm: [205, 200], time: { hold: 0.3 } },
    { ...facingAway, arm: [196, 40], time: { move: 1, hold: 0.3, back: 2.2 } },
  ],
  note: 'Arm starts behind you · lower slowly',
  steps: [
    'Stand facing away from a low pulley with the handle in one hand.',
    'Let your arm rest slightly behind your body, then curl without moving your elbow forward.',
    'Lower slowly until your arm is almost straight.',
  ],
}

const kneeling = { hip: [48, 73], leg: [180, 270], foot: 270 }
const crunch = {
  props: 'M106 6V94M106 10H100' + ring([98, 10], 2.5),
  gear: [
    { type: 'cable', from: [98, 10] },
    { type: 'handle', r: 2 },
  ],
  poses: [
    { ...kneeling, torso: 12, head: 20, hand: [66, 42], time: { hold: 0.3 } },
    {
      ...kneeling,
      torso: 72,
      head: 112,
      hand: [80, 78],
      time: { move: 1.2, hold: 0.4, back: 1.6 },
    },
  ],
  note: 'Ribs toward hips · hips stay still',
  steps: [
    'Kneel facing a high pulley and hold the rope beside your head.',
    'Curl your ribs down toward your hips, rounding your upper back.',
    'Come back up slowly without moving your hips.',
  ],
}

const inSeat = { hip: [40, 60], torso: -8, hand: [46, 63], elbow: 'left' }
const curl = {
  props: 'M33 64.5H58M32 62L28 34M46 64.5V94M36 94H58',
  gear: [{ type: 'handle', at: 'ankle', r: 3.5 }],
  poses: [
    { ...inSeat, leg: [92, 100], foot: 10, time: { hold: 0.3 } },
    { ...inSeat, leg: [92, 205], foot: 115, time: { move: 1, hold: 0.3, back: 2 } },
  ],
  note: 'Curl under the seat · return slowly',
  steps: [
    'Sit back with the pad just above your heels.',
    'Curl your heels down and under the seat.',
    'Return slowly until your legs are almost straight.',
  ],
}

const overhead = [50, 6]
const atPulldown = { hip: [46, 74], leg: [90, 180], elbow: 'right' }
const pulldown = {
  props: 'M50 6H88V94M37 78.5H56M47 78.5V94M59 69H71',
  gear: [{ type: 'cable', from: overhead }, { type: 'handle' }],
  poses: [
    { ...atPulldown, torso: 0, hand: [50, 22], time: { hold: 0.3 } },
    { ...atPulldown, torso: -12, hand: [49, 47], time: { move: 1, hold: 0.4, back: 1.6 } },
  ],
  note: 'Bar to the upper chest',
  steps: [
    'Sit with your thighs under the pad and lean back slightly.',
    'Pull the bar to your upper chest, driving your elbows down.',
    'Let it rise until your arms are long.',
  ],
}

const lowPulley = [92, 62]
const onRowBench = { hip: [38, 74], ankle: [72, 70], knee: 'up', foot: 0, elbow: 'left' }
const cable = {
  props: 'M26 79H60M32 79V94M54 79V94M77 60L75 80M96 30V94' + ring(lowPulley, 2.5),
  gear: [{ type: 'cable', from: lowPulley }, { type: 'handle' }],
  poses: [
    { ...onRowBench, torso: 14, hand: [70, 60], time: { hold: 0.3 } },
    { ...onRowBench, torso: -6, hand: [45, 64], time: { move: 1, hold: 1, back: 1.5 } },
  ],
  note: 'Squeeze for 1 second',
  steps: [
    'Sit tall with your knees soft.',
    'Pull the handle to your stomach and squeeze for one second.',
    'Reach forward again without rounding your lower back.',
  ],
}

const deck = {
  view: 'Seen from above',
  floor: false,
  draw: fromAbove,
  props: 'M50 50H70M60 50V20M52 20H68',
  poses: [
    { spread: 6, time: { hold: 0.3 } },
    { spread: 96, time: { move: 1.2, hold: 0.4, back: 1.8 } },
  ],
  note: 'Arms nearly straight',
  steps: [
    'Sit facing the machine with your chest against the pad.',
    'Sweep the handles out and back until your arms are level with your shoulders.',
    'Return slowly.',
  ],
}

// ---------- Warm-up ----------

const doorway = {
  view: 'Seen from the front',
  search: 'doorway pec stretch',
  front: true,
  props: 'M46 8V94M46 8H98V94',
  poses: [
    {
      hip: [64, 56],
      torso: 0,
      ankle: [59, 94],
      foot: 270,
      hand: [50, 18],
      other: { ankle: [69, 94], arm: [158, 172] },
    },
  ],
}

const lats = {
  search: 'doorway lat stretch',
  props: 'M92 14V94',
  poses: [
    { ankle: [56, 94], hip: [52, 57], torso: 38, hand: [90, 48], time: { hold: 0.4 } },
    { ankle: [56, 94], hip: [38, 62], torso: 78, hand: [90, 48], time: { move: 1.5, hold: 2 } },
  ],
}

const passThrough = {
  search: 'band shoulder pass-throughs',
  gear: [{ type: 'handle', r: 2 }],
  poses: [
    { ...standing, arm: [165, 165], time: { hold: 0.2 } },
    { ...standing, arm: [-150, -150], time: { move: 2.4, hold: 0.2 } },
  ],
}

const lightPushdown = {
  ...rope,
  search: 'light rope pushdown elbow warm-up',
  poses: rope.poses.map((pose, i) => ({ ...pose, time: i ? { move: 0.8, back: 0.8 } : {} })),
}

// Demos by exercise id (see `schedule` in data.js), plus the substitute squat.
export const demos = {
  easyHigh,
  bench,
  row,
  rope,
  squat,
  lateral,
  biceps,
  crunch,
  leg,
  curl,
  deadlift,
  pulldown,
  hammer,
  tempo,
  cable,
  deck,
  high,
  rdl,
  incline,
}

// One per warm-up step, in the order of `warmup` in data.js.
export const warmupDemos = [doorway, lats, passThrough, lightPushdown]

// The demo for what is on screen: a swapped slot shows its substitute.
export function demoId(id, swapped) {
  if (!swapped) return id
  return id === 'squat' ? 'easyHigh' : 'incline'
}
