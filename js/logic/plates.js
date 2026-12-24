import { roundTo2p5 } from './rounding.js'

export function plates(kg) {
  const load = Math.max(20, roundTo2p5(kg))
  let left = (load - 20) / 2
  const side = []
  for (const plate of [25, 20, 15, 10, 5, 2.5, 1.25]) {
    while (left >= plate) {
      side.push(plate)
      left -= plate
    }
  }
  return { load, remainder: +(kg - load).toFixed(3), side }
}

// Ramp-up sets before the first working set: [share of its weight, reps]. A heavy single
// gets one more step so the last jump stays small.
const ramp = [
  [0.4, 5],
  [0.6, 3],
  [0.75, 2],
  [0.9, 1],
]
const testRamp = [
  [0.4, 5],
  [0.55, 3],
  [0.7, 2],
  [0.8, 1],
  [0.9, 1],
]

// Weights round to 5 kg to keep plate changes simple. Squats and presses open with the
// empty bar; a deadlift starts with plates on, so the bar sits at pulling height.
export function rampUp(kg, { fromFloor = false, test = false } = {}) {
  const sets = fromFloor || kg <= 20 ? [] : [{ kg: 20, reps: 8 }]
  for (const [share, reps] of test ? testRamp : ramp) {
    const load = Math.max(fromFloor ? 60 : 20, Math.round((kg * share) / 5) * 5)
    if (load < kg && load > (sets.at(-1)?.kg ?? 0)) sets.push({ kg: load, reps })
  }
  return sets
}
