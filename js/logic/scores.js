import { lifts } from './data.js'
import { liftHistory } from './program.js'

// DOTS and IPF GL classic full powerlifting, in kg.
const coefficients = {
  men: {
    dots: [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093],
    gl: [1199.72839, 1025.18162, 0.00921],
  },
  women: {
    dots: [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706],
    gl: [610.32796, 1045.59282, 0.03048],
  },
}
export function points(total, bw, sex) {
  const {
    dots,
    gl: [a, b, c],
  } = coefficients[sex]
  return {
    dots: (total * 500) / dots.reduce((n, x, i) => n + x * bw ** i, 0),
    gl: (total * 100) / (a - b * Math.exp(-c * bw)),
  }
}
export function e1rm(kg, reps, rpe) {
  const n = Math.min(12, Math.max(1, reps + 10 - rpe))
  return (kg * 36) / (37 - n)
}

export function scores(block) {
  let total = 0
  const results = {}
  for (const [i, id] of lifts.entries()) {
    const estimates = []
    let tested = block.maxes[id],
      single
    for (const { row, session } of liftHistory(block, [0, 1, 3][i])) {
      const slot = session.slots[0],
        set = slot.sets[0]
      if (!set?.done || slot.swap) continue
      if (set.reps === 1) {
        tested = Math.max(tested, set.kg)
        if (row === 8) single = set.kg
      }
      if (slot.rpe != null) estimates.push(e1rm(set.kg, set.reps, slot.rpe))
    }
    const best = Math.max(0, ...estimates)
    results[id] = { tested, estimates, best, single, latest: estimates.at(-1) }
    total += Math.max(tested, best)
  }
  return { total, results }
}
export const record = { squat: 355, bench: 218, deadlift: 355.5 }
export const recordTotal = Object.values(record).reduce((a, b) => a + b)
export function milestones(custom) {
  return [
    ...[470, 500, 550, 600, 700, 800, recordTotal].map(kg => ({ kg, id: 'fixed' + kg })),
    ...custom,
  ].sort((a, b) => a.kg - b.kg)
}
