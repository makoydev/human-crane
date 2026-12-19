// Geometry for the animated line-figure demos. Pure: no DOM.
//
// A pose is a handful of numbers (hip position, torso angle, where the hand and foot are).
// `figure` solves the knee and elbow from fixed limb lengths and returns SVG path strings.
// `animation` walks a demo's poses, re-solving the figure at several points along each
// move so limbs keep their length, and returns the values for SVG <animate>.

export const view = { width: 120, height: 100, ground: 94 }
export const length = { shin: 19, thigh: 19, torso: 24, upper: 14, fore: 14, neck: 9, foot: 6 }
const headRadius = 6

const round = n => +n.toFixed(1)
const point = ([x, y]) => round(x) + ' ' + round(y)
// Angles are clockwise from straight up: 0 up, 90 right, 180 down, 270 (or -90) left.
const direction = degrees => {
  const radians = (degrees * Math.PI) / 180
  return [Math.sin(radians), -Math.cos(radians)]
}
const add = ([x, y], [dx, dy], scale = 1) => [x + dx * scale, y + dy * scale]
const bends = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

// The joint between `from` and `to` for two bones, bending toward `bend`.
// Out of reach, the limb is drawn straight.
function middleJoint(from, to, first, second, bend) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const distance = Math.hypot(dx, dy)
  if (distance >= first + second || distance === 0) {
    return add(from, [dx, dy], first / (first + second))
  }
  const along = (first ** 2 - second ** 2 + distance ** 2) / (2 * distance)
  const offset = Math.sqrt(Math.max(0, first ** 2 - along ** 2))
  const unit = [dx / distance, dy / distance]
  const side = [-unit[1], unit[0]]
  const [bx, by] = bends[bend]
  const sign = side[0] * bx + side[1] * by >= 0 ? 1 : -1
  return add(add(from, unit, along), side, offset * sign)
}

// A leg is either two angles (thigh, shin) or an ankle position with a knee bend side.
function leg(hip, { leg, ankle, knee = 'right', foot = 90 }) {
  const kneeAt = leg
    ? add(hip, direction(leg[0]), length.thigh)
    : middleJoint(hip, ankle, length.thigh, length.shin, knee)
  const ankleAt = leg ? add(kneeAt, direction(leg[1]), length.shin) : ankle
  return { knee: kneeAt, ankle: ankleAt, toe: add(ankleAt, direction(foot), length.foot) }
}

// An arm is two angles (upper arm, forearm), a hand position with an elbow bend side,
// a straight line to the hand, or a barbell carried on the back `bar` units below the neck.
// `press` keeps the forearm vertical under the hand: seen from the side the upper arm
// points partly toward the viewer, so it is drawn shorter than it is.
function arm(neck, torso, { arm, hand, elbow = 'down', straightArm, press, bar }) {
  if (bar != null) {
    const onBack = add(add(neck, direction(torso), -bar), direction(torso - 90), 4)
    return { hand: onBack, elbow: add(onBack, direction(torso + 195), 9) }
  }
  if (arm) {
    const elbowAt = add(neck, direction(arm[0]), length.upper)
    return { elbow: elbowAt, hand: add(elbowAt, direction(arm[1]), length.fore) }
  }
  if (press) return { hand, elbow: add(hand, [0, length.fore]) }
  if (straightArm) return { hand, elbow: add(neck, [hand[0] - neck[0], hand[1] - neck[1]], 0.5) }
  return { hand, elbow: middleJoint(neck, hand, length.upper, length.fore, elbow) }
}

// Joint positions for a pose. `pose.other` describes the second arm and leg when they
// don't hide behind the first.
export function solve(pose) {
  const neck = add(pose.hip, direction(pose.torso), length.torso)
  const joints = {
    hip: pose.hip,
    neck,
    head: add(neck, direction(pose.head ?? pose.torso), length.neck),
    ...leg(pose.hip, pose),
    ...arm(neck, pose.torso, pose),
  }
  if (pose.other) {
    joints.other = { ...leg(pose.hip, pose.other), ...arm(neck, pose.torso, pose.other) }
  }
  return joints
}

const circle = ([x, y], r) =>
  `M${point([x - r, y])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
const line = points => 'M' + points.map(point).join('L')

// Equipment that moves with the lifter.
const gearPath = {
  // A barbell seen end-on: the plate is a circle around the hand.
  plate: (joints, gear) => circle(joints.hand, gear.r ?? 9.5),
  handle: (joints, gear) => circle(joints[gear.at ?? 'hand'], gear.r ?? 2.5),
  cable: (joints, gear) => line([gear.from, joints.hand]),
  // A dumbbell held with palms facing in sits across the forearm.
  dumbbell: joints => {
    const dx = joints.hand[0] - joints.elbow[0]
    const dy = joints.hand[1] - joints.elbow[1]
    const size = Math.hypot(dx, dy) || 1
    const across = [-dy / size, dx / size]
    return line([add(joints.hand, across, -5.5), add(joints.hand, across, 5.5)])
  },
  // The foot plate of a leg press, at a fixed tilt.
  platform: (joints, gear) => {
    const tilt = direction(gear.tilt)
    return line([add(joints.ankle, tilt, -7), add(joints.ankle, tilt, 15)])
  },
}

// The drawing layers for one side-on (or front-on) pose, back to front.
export function figure(pose, gear = []) {
  const joints = solve(pose)
  const limbs = ({ hand, elbow, knee, ankle, toe }) =>
    line([hand, elbow, joints.neck]) + line([joints.hip, knee, ankle, toe])
  const { hand, elbow, neck, hip, knee, ankle, toe } = joints
  return [
    ...gear.map(item => ({ kind: 'gear', d: gearPath[item.type](joints, item) })),
    ...(joints.other ? [{ kind: 'far', d: limbs(joints.other) }] : []),
    { kind: 'body', d: line([hand, elbow, neck, hip, knee, ankle, toe]) },
    { kind: 'head', d: circle(joints.head, headRadius) },
  ]
}

// A lifter seen from directly above, facing the top of the picture, with both arms
// `spread` degrees away from straight ahead. Used where a side view hides the movement.
export function fromAbove({ spread }) {
  const shoulders = [
    [50, 60],
    [70, 60],
  ]
  const hands = shoulders.map((shoulder, i) =>
    add(shoulder, direction(i ? spread : -spread), length.upper + length.fore),
  )
  return [
    ...hands.map(hand => ({ kind: 'gear', d: circle(hand, 2.5) })),
    { kind: 'body', d: line([hands[0], ...shoulders, hands[1]]) },
    { kind: 'head', d: circle([60, 58], headRadius + 1) },
  ]
}

// Blend two poses: numbers and lists of numbers are interpolated, anything else is kept.
export function mix(from, to, t) {
  const blend = (a, b) => {
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t
    if (Array.isArray(a) && Array.isArray(b)) return a.map((value, i) => blend(value, b[i]))
    if (a && b && typeof a === 'object') return mix(a, b, t)
    return a
  }
  return Object.fromEntries(Object.keys(from).map(key => [key, blend(from[key], to[key])]))
}

// The largest turn, in degrees, that any part makes between two poses.
function sweep(from, to) {
  const angles = pose => [
    pose.torso,
    pose.head,
    pose.foot,
    pose.spread,
    ...(pose.arm ?? []),
    ...(pose.leg ?? []),
  ]
  const end = angles(to)
  return Math.max(0, ...angles(from).map((angle, i) => Math.abs(end[i] - angle) || 0))
}

// One loop of a demo: its poses played forward, then back to the start.
// Each pose may set `time: { move, hold, back }` in seconds: how long it takes to reach,
// how long it is held, and how long the return from it takes (defaults to `move`).
// Returns each layer's path at every key time, for <animate calcMode="linear">.
// A demo with a single pose is a held position: one frame, nothing to animate.
//
// The browser moves each point in a straight line between key frames, which would cut
// the corner of a swinging limb and make it look shorter. So a move gets at least one
// key frame per 15 degrees of turn.
export function animation(demo) {
  const draw = pose => (demo.draw ?? figure)(pose, demo.gear)
  const poses = demo.poses
  const frames = [draw(poses[0])]
  const times = [0]
  let clock = 0

  const hold = seconds => {
    if (!seconds) return
    clock += seconds
    frames.push(frames.at(-1))
    times.push(clock)
  }
  const move = (from, to, seconds) => {
    const samples = Math.max(6, Math.ceil(sweep(from, to) / 15))
    for (let i = 1; i <= samples; i++) {
      const t = i / samples
      const eased = t * t * (3 - 2 * t)
      frames.push(draw(mix(from, to, eased)))
      times.push(clock + seconds * t)
    }
    clock += seconds
  }

  hold(poses[0].time?.hold)
  for (let i = 1; i < poses.length; i++) {
    move(poses[i - 1], poses[i], poses[i].time?.move ?? 1)
    hold(poses[i].time?.hold)
  }
  const turn = frames.length - 1
  for (let i = poses.length - 1; i > 0; i--) {
    move(poses[i], poses[i - 1], poses[i].time?.back ?? poses[i].time?.move ?? 1)
  }

  const keyTimes = times.map(time => (clock ? +(time / clock).toFixed(4) : 0))
  keyTimes[keyTimes.length - 1] = clock ? 1 : 0
  return {
    duration: round(clock),
    keyTimes,
    turn, // index of the frame where the movement turns around

    layers: frames[0].map(({ kind }, i) => ({ kind, values: frames.map(frame => frame[i].d) })),
  }
}
