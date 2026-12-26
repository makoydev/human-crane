import { lifts, plans, maxes, bodyweight, starts, schedule } from './data.js'
import { lastLoad } from './program.js'
import { roundTo2p5 } from './rounding.js'
import { scores } from './scores.js'
import { monday, shift } from './calendar.js'

// A block starts on the next Monday, or today if today is a Monday, so week 1
// is never already half over when the app is first opened.
export const nextMonday = date => monday(shift(date, 6))
export function fresh(date) {
  return {
    schemaVersion: 1,
    history: [],
    milestones: [],
    celebrated: [],
    timers: {},
    settings: { bw: bodyweight, sex: 'men', sound: true, vibrate: true, auto: true },
    block: {
      number: 1,
      weeks: 8,
      start: nextMonday(date),
      sessions: {},
      plans: structuredClone(plans),
      maxes: { ...maxes },
      starts: { ...starts },
    },
  }
}
export function defaults(block) {
  const { results } = scores(block)
  return Object.fromEntries(
    lifts.map(id => {
      const { single, best, tested } = results[id]
      return [id, single ?? Math.max(tested, roundTo2p5(best))]
    }),
  )
}
export function rollover(state, newMax, date) {
  const old = state.block
  const block = fresh(date).block
  block.number = old.number + 1
  block.maxes = { ...newMax }
  block.plans = {}
  for (const id of lifts) {
    const scale = kg => roundTo2p5((kg / old.maxes[id]) * newMax[id])
    block.plans[id] = old.plans[id].map(cell =>
      Array.isArray(cell) ? cell.map(scale) : scale(cell),
    )
  }
  block.starts = { ...old.starts }
  for (const day of [4, 5]) {
    schedule[day].forEach((ex, i) => {
      if (ex.id in starts) block.starts[ex.id] = lastLoad(old, 9, day, i)
    })
  }
  return { ...state, history: [...state.history, old], block, timers: {}, resume: null }
}
