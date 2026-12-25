import { schedule, reps, targets, training, replaced } from './data.js'
import { backOff } from './rounding.js'
import { timeline, logged, peak } from './gate.js'
import { dateFor } from './calendar.js'
import { suggest, effort } from './progression.js'

export const slotList = (week, day) =>
  week > 8 ? (day === 0 ? schedule[0].slice(0, 1) : []) : (schedule[day] ?? [])
// Whether a slot was logged as the exercise that used to be there.
const outdated = (day, index, slot) =>
  !!replaced[day]?.[index] && logged(slot) && slot.id !== schedule[day][index].id
const formerly = (day, index, slot) =>
  replaced[day][index].find(ex => ex.id === slot.id) ?? replaced[day][index][0]
export const keys = block =>
  Array.from({ length: block.weeks }, (_, i) =>
    (i < 8 ? training : [0]).map(day => i + 1 + '-' + day),
  ).flat()

export function liftHistory(block, day, until = block.weeks + 1, bench = timeline(block)) {
  const history = []
  for (let w = 1; w < until; w++) {
    const session = block.sessions[w + '-' + day]
    if (!session || (day === 0 && bench[w - 1].mode === 'gate')) continue
    const row = day === 0 ? bench[w - 1].row : w
    if (row <= 8) history.push({ row, session })
  }
  return history
}

// The latest earlier week that logged this slot as exercise `id`, ignoring swaps.
function lastLogged(block, week, day, index, id = schedule[day][index].id) {
  for (let w = week - 1; w > 0; w--) {
    const key = w + '-' + day
    const slot = block.sessions[key]?.slots[index]
    if (!logged(slot) || slot.swap) continue
    const loggedId = outdated(day, index, slot)
      ? formerly(day, index, slot).id
      : schedule[day][index].id
    if (loggedId === id) return { key, slot }
  }
}

export function lastLoad(block, week, day, index) {
  const last = lastLogged(block, week, day, index)
  return last
    ? last.slot.sets.findLast(s => s.done).kg
    : (block.starts[schedule[day][index].id] ?? null)
}

// What was lifted the last time an exercise was done, looking back into archived blocks when
// this one has no earlier log. For display only; it never changes a prescription.
export function lastTime({ block, history }, key, ex) {
  const [week, day] = key.split('-').map(Number)
  for (const past of [block, ...[...history].reverse()]) {
    const last = lastLogged(past, past === block ? week : past.weeks + 1, day, ex.index, ex.id)
    if (!last) continue
    const sets = last.slot.sets.filter(set => set.done)
    return {
      date: past.sessions[last.key].loggedOn ?? dateFor(past, last.key),
      sets,
      rpe: last.slot.rpe,
      gate: !!sets[0].gateLoad,
    }
  }
}

export function mainPlan(block, id, row, history = [], relief = false, actual) {
  const info = suggest(block.plans[id], row, history)
  const three = id === 'bench' || (id === 'squat' && row > 1)
  const count = row === 8 ? 0 : row === 4 ? 1 : three ? 3 : 2
  return {
    ...info,
    testRange: info.range,
    count: count + 1,
    range: [reps[row - 1]],
    target: targets[row - 1],
    back: count ? backOff(actual ?? info.weight, relief) : null,
  }
}

export function substitute(id) {
  if (['bench', 'tempo', 'incline'].includes(id)) return 'easy neutral-grip / incline DB press'
  if (id === 'squat') return 'easy high-bar squat'
}

function buildSlot(block, week, day, index, planned, session, bench) {
  let slot = session.slots[index] ?? { sets: [] }
  const old = outdated(day, index, slot)
  const ex = old ? formerly(day, index, slot) : planned
  // Weights typed for the old exercise but never lifted don't apply to the new one.
  const tagged = !!replaced[day]?.[index]
  if (tagged && !old && slot.id !== ex.id) slot = { sets: [], id: ex.id }
  const row = ex.id === 'bench' ? bench[week - 1].row : week
  const gate = ex.id === 'bench' && bench[week - 1].mode === 'gate'
  const finished = ex.id === 'bench' && row > 8 && !gate
  const easy = !ex.main && (week === 4 || week === 8 || session.taper)
  const main = ex.main && !gate && !finished && !slot.swap
  const prior = !ex.main && lastLoad(block, week, day, index)
  let plan
  if (finished) plan = { count: 0, range: [] }
  else if (gate) {
    plan = { count: 3, range: [5], target: '5–6', weight: null }
    // A live pain switch removes heavy suggestions. Keep their values available
    // only as the source for an explicit cut, never as a gate prescription.
    if (bench[week - 1].switched && slot.peak >= 4 && row <= 8) {
      const top = mainPlan(
        block,
        ex.id,
        row,
        liftHistory(block, day, week, bench),
        slot.relief,
        slot.sets[0]?.kg,
      )
      plan.cutLoads = [top.weight, top.back, top.back].map((kg, i) => slot.sets[i]?.kg ?? kg)
    }
  } else if (ex.main)
    plan = mainPlan(
      block,
      ex.id,
      row,
      liftHistory(block, day, week, bench),
      slot.relief,
      slot.sets[0]?.gateLoad && !slot.sets[0]?.done ? undefined : slot.sets[0]?.kg,
    )
  else
    plan = {
      count: easy || (ex.id === 'rdl' && session.tired) ? 2 : ex.sets,
      range: easy ? [ex.range[0]] : ex.range,
      target: easy ? 'Easy' : ex.effort.join('–'),
      weight: prior,
    }
  if (old) plan.count = slot.sets.filter(set => set.done).length
  if (slot.swap) plan = { count: plan.count, range: [plan.range[0]], target: 'Easy', weight: null }
  // Completed work survives a shorter prescription, even when logged out of order.
  const length = Math.max(plan.count, slot.sets.findLastIndex(set => set.done) + 1)
  let carry = plan.weight
  const sets = Array.from({ length }, (_, i) => {
    const original = slot.sets[i]
    const sameMode = !!original?.gateLoad === gate
    const saved = sameMode || original?.done ? original : undefined
    if (!main && sameMode && saved?.kg != null && !(saved.done && slot.swap)) carry = saved.kg
    const base = i && main ? plan.back : carry
    return { kg: base, reps: i && main ? 5 : plan.range[0], done: false, ...saved }
  })
  const done = sets.filter(s => s.done).length
  // Preserve original log indices when a later set was checked first.
  let remaining = plan.count - done
  for (const set of sets) if (!set.done && remaining-- <= 0) set.omitted = true
  const complete = !!slot.skip || done >= plan.count
  const increase =
    !ex.main &&
    !easy &&
    !slot.swap &&
    !slot.skip &&
    complete &&
    slot.rpe != null &&
    slot.rpe <= ex.effort.at(-1) &&
    peak(session) <= 3 &&
    sets.every(s => s.reps >= ex.range.at(-1))
  return {
    ...ex,
    ...plan,
    sets,
    row,
    gate,
    index,
    slot,
    main,
    easy,
    finished,
    increase,
    complete,
    done,
    action: main && effort(row, session),
    ...(slot.swap && {
      name: substitute(ex.id),
      bar: ex.id === 'squat',
      db: ex.id !== 'squat',
      cue: 'Only after symptoms settle, only if painless.',
    }),
  }
}

export function workout(block, key, bench = timeline(block)) {
  const [week, day] = key.split('-').map(Number)
  const session = block.sessions[key] ?? { slots: [] }
  const items = slotList(week, day).map((ex, i) =>
    buildSlot(block, week, day, i, ex, session, bench),
  )
  const done = items.reduce((n, ex) => n + ex.done, 0)
  const total = items.reduce(
    (n, ex) => n + (ex.slot.skip ? ex.done : Math.max(ex.done, ex.count)),
    0,
  )
  return {
    key,
    week,
    day,
    session,
    items,
    info: bench[week - 1],
    done,
    total,
    complete: items.length > 0 && items.every(ex => ex.complete),
  }
}
