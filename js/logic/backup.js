import { lifts, starts, plans, maxes, guideMax, guidePlans } from './data.js'
import { slotList } from './program.js'
import { monday, validOrder } from './calendar.js'
import { logged } from './gate.js'

const number = n => Number.isFinite(n) && n >= 0 && n <= 9999
const object = x => !!x && typeof x === 'object' && !Array.isArray(x)
const bool = x => typeof x === 'boolean'
const optional = (x, valid) => x == null || valid(x)
const pain = n => Number.isInteger(n) && n >= 0 && n <= 10
const date = x =>
  typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x))
const id = x => typeof x === 'string' && /^[\w-]+$/.test(x)
function check(condition, message = 'Invalid backup. Check the file and try again.') {
  if (!condition) throw new Error(message)
}
function validateSlot(s) {
  check(
    object(s) &&
      optional(s.id, id) &&
      optional(s.peak, pain) &&
      optional(s.rpe, r => number(r) && r <= 10) &&
      optional(s.decision, x => ['accept', 'dismiss'].includes(x)) &&
      ['cut', 'swap', 'skip', 'relief'].every(k => optional(s[k], bool)),
  )
  check(Array.isArray(s.sets) && s.sets.length <= 4)
  for (const set of s.sets) {
    check(
      object(set) &&
        optional(set.done, bool) &&
        optional(set.gateLoad, bool) &&
        optional(set.priorGate, bool) &&
        optional(set.kg, number) &&
        optional(set.priorKg, number) &&
        optional(set.reps, r => number(r) && Number.isInteger(r) && r > 0),
    )
    if (set.done) check(number(set.kg) && set.reps > 0)
  }
}

function validateBlock(b) {
  check(
    object(b) &&
      date(b.start) &&
      monday(b.start) === b.start &&
      Number.isSafeInteger(b.weeks) &&
      b.weeks >= 8 &&
      b.weeks <= 10000 &&
      Number.isSafeInteger(b.number) &&
      b.number > 0,
  )
  check(object(b.plans) && object(b.maxes) && object(b.starts) && object(b.sessions))
  for (const lift of lifts) {
    const plan = b.plans[lift]
    check(
      number(b.maxes[lift]) &&
        b.maxes[lift] >= 20 &&
        Array.isArray(plan) &&
        plan.length === 8 &&
        plan.slice(0, 7).every(number) &&
        Array.isArray(plan[7]) &&
        plan[7].length === 2 &&
        plan[7].every(number),
    )
  }
  check(Object.keys(starts).every(k => number(b.starts[k])))
  check(optional(b.order, order => object(order) && Object.values(order).every(validOrder)))
  for (const [key, s] of Object.entries(b.sessions)) {
    const [w, d] = key.split('-').map(Number)
    check(/^[1-9]\d*-[01345]$/.test(key) && w <= b.weeks && (w <= 8 || !d) && object(s))
    check(
      optional(s.before, pain) &&
        optional(s.am, pain) &&
        optional(s.notes, x => typeof x === 'string') &&
        optional(s.loggedOn, date) &&
        [
          'manual',
          'failedCheck',
          'warmDone',
          'taper',
          'tired',
          'check0',
          'check1',
          'check2',
          'check3',
        ].every(k => optional(s[k], bool)),
    )
    check(Array.isArray(s.slots) && s.slots.length === slotList(w, d).length)
    s.slots.forEach(validateSlot)
  }
}
// Move a current block off the printed guide's squat and deadlift loads. Logged sets
// keep their own weights, and plans changed by a rollover never match, so are kept.
function upgradeLoads(block) {
  for (const [id, old] of Object.entries(guidePlans)) {
    if (JSON.stringify(block.plans[id]) !== JSON.stringify(old)) continue
    block.plans[id] = structuredClone(plans[id])
    if (block.maxes[id] === guideMax) block.maxes[id] = maxes[id]
  }
}
export function migrate(raw) {
  check(object(raw))
  // Version 1 is the only schema so far. When the shape changes, upgrade older
  // versions here, step by step, before validating.
  check(raw.schemaVersion === 1, 'Unsupported backup version. Choose a Strength Block v1 file.')
  validateBlock(raw.block)
  if (raw.resume != null)
    check(
      object(raw.resume) &&
        date(raw.resume.date) &&
        typeof raw.resume.key === 'string' &&
        Object.hasOwn(raw.block.sessions, raw.resume.key),
    )
  check(Array.isArray(raw.history))
  raw.history.forEach(validateBlock)
  const s = raw.settings
  check(
    object(s) &&
      ['men', 'women'].includes(s.sex) &&
      number(s.bw) &&
      s.bw > 0 &&
      [s.auto, s.sound, s.vibrate].every(bool),
  )
  check(
    Array.isArray(raw.milestones) &&
      raw.milestones.every(
        m => object(m) && id(m.id) && typeof m.name === 'string' && number(m.kg),
      ),
  )
  check(Array.isArray(raw.celebrated) && raw.celebrated.every(id))
  check(object(raw.timers))
  for (const [name, t] of Object.entries(raw.timers)) {
    check(object(t) && number(t.duration) && t.duration > 0 && ['warm', 'rest'].includes(name))
    check(Number.isFinite(t.end) || (name === 'warm' && Number.isFinite(t.left)))
    if (name === 'warm')
      check(
        Number.isInteger(t.step) &&
          t.step >= 0 &&
          t.step <= 3 &&
          typeof t.key === 'string' &&
          Object.hasOwn(raw.block.sessions, t.key),
      )
  }
  upgradeLoads(raw.block)
  return raw
}
export const exportJSON = (state, exported) => JSON.stringify({ ...state, exported }, null, 2)
export const countLogged = block =>
  Object.values(block.sessions).filter(s => s.slots.some(logged)).length
export function importJSON(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Unreadable JSON. Choose a Strength Block backup.')
  }
  check(data?.schemaVersion === 1, 'Unsupported backup version. Choose a Strength Block v1 file.')
  check(date(data.exported), 'Missing or invalid export date.')
  const { exported, ...state } = data
  migrate(state)
  return {
    state,
    summary: `Block ${state.block.number}, ${countLogged(state.block)} session${countLogged(state.block) === 1 ? '' : 's'} logged, exported ${exported}`,
  }
}
