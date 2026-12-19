import { targets } from './data.js'
import { roundTo2p5 } from './rounding.js'
import { peak } from './gate.js'

const holdTarget = { 1: 2, 2: 3, 3: 7, 5: 6, 6: 7 }
export function effort(row, session) {
  const slot = session?.slots?.[0]
  const top = slot?.sets?.[0]
  if (!top?.done || slot.swap || slot.rpe == null || row === 4 || row >= 8) return
  const diff = slot.rpe - targets[row - 1]
  if (diff > 0.5 && holdTarget[row]) return 'hold'
  if (diff <= -1 && peak(session) <= 3) return 'easy'
}

export function suggest(plan, row, history) {
  let offset = 0,
    held
  for (const { row: r, session } of history) {
    const action = effort(r, session)
    const slot = session?.slots?.[0]
    if (action === 'hold') {
      offset = roundTo2p5(slot.sets[0].kg) - plan[holdTarget[r] - 1]
      held = {
        row: holdTarget[r],
        why: `Week ${r} felt RPE ${slot.rpe} vs target ${targets[r - 1]}.`,
      }
    } else if (action === 'easy' && slot.decision === 'accept') {
      offset += 2.5
    }
  }
  const weight = plan[row - 1]
  if (row === 8) return { weight: weight[0], range: weight }
  const shift = row === 1 ? 0 : row === 4 ? Math.min(offset, 0) : offset
  return { weight: weight + shift, held: held?.row === row ? held.why : null }
}
