import { workout, slotList } from './program.js'
import { painCut } from './rounding.js'
import { startRest, warmTimer, changeWarm } from './timers.js'
import { scores, milestones } from './scores.js'
import { timeline } from './gate.js'
import { lifts } from './data.js'
import { moveSession, pushSessions, weekOrder } from './calendar.js'

function updateSlot(session, ex, action) {
  if (action.type === 'step') {
    const weight = ex.sets[action.i].kg ?? 0
    const value = Math.min(9999, Math.max(0, weight + action.value * 2.5))
    action = { ...action, type: 'edit', field: 'kg', value }
  }
  const { type, field, value, i } = action
  const slot = session.slots[ex.index]
  if (type === 'slot') slot[field] = value
  if (type === 'swap') {
    slot.swap = !slot.swap
    slot.skip = false
    slot.cut = false
    slot.sets = slot.sets.map(s => (s.done ? s : {}))
  }
  if (type === 'cut') {
    slot.cut = !slot.cut
    slot.sets = ex.sets.map(({ done, kg }, j) => {
      const saved = slot.sets[j] ?? {}
      const source = kg ?? ex.cutLoads?.[j]
      if (slot.cut && !done && source != null)
        return {
          ...saved,
          priorKg: saved.kg ?? null,
          priorGate: !!saved.gateLoad,
          kg: painCut(source, ex.bar),
          gateLoad: ex.gate,
        }
      if (!slot.cut && !done && 'priorKg' in saved) {
        if (saved.priorKg == null) delete saved.kg
        else saved.kg = saved.priorKg
        saved.gateLoad = saved.priorGate
      }
      delete saved.priorKg
      delete saved.priorGate
      return saved
    })
  }
  if (type === 'edit' || type === 'check') {
    while (slot.sets.length <= i) slot.sets.push({})
    const set = slot.sets[i]
    if (type === 'check') {
      const { kg, reps, done } = ex.sets[i]
      slot.sets[i] = { ...set, kg, reps, done: !done, gateLoad: ex.gate }
    } else {
      set[field] = value
      if (field === 'kg') set.gateLoad = ex.gate
    }
  }
  if (field === 'relief' || (field === 'kg' && i === 0 && ex.main)) {
    for (const set of slot.sets.slice(1)) if (!set.done) delete set.kg
  }
}

// Copy only the session being edited. Never snapshot suggestions as actuals until checked.
export function update(state, key, action, now, date) {
  const { type, field, value, index } = action
  const block = { ...state.block }
  const timers = { ...state.timers }
  const next = { ...state, block, timers }
  if (type === 'setting') next.settings = { ...state.settings, [field]: value }
  else if (type === 'start') {
    block.start = value
    next.resume = null
  } else if (type === 'move' || type === 'push' || type === 'unmove') {
    const [week, day] = key.split('-').map(Number)
    const order = { ...block.order }
    delete order[week]
    if (type === 'move') order[week] = moveSession(block, week, day, value)
    if (type === 'push') order[week] = pushSessions(block, week, day) ?? weekOrder(block, week)
    block.order = order
    next.resume = null
  } else if (type === 'max') block.maxes = { ...block.maxes, [field]: value }
  else if (type === 'extra') {
    const last = timeline(block).at(-1)
    if (last.nextRow <= 8 || last.active) block.weeks++
  } else if (type === 'goal') {
    next.milestones = state.milestones.filter(m => m.id !== field)
    if (value) next.milestones.push(value)
  } else if (type === 'rest') {
    if (!value) delete timers.rest
    else if (value === 'add' && timers.rest)
      timers.rest = { end: timers.rest.end + 30000, duration: timers.rest.duration + 30 }
    else timers.rest = startRest(value === 'add' ? 30 : value, now)
  } else {
    const slots = slotList(...key.split('-').map(Number)).map(() => ({ sets: [] }))
    const session = structuredClone(block.sessions[key] ?? { slots })
    block.sessions = { ...block.sessions, [key]: session }
    if (field !== 'am' && field !== 'failedCheck') next.resume = { date, key }
    if (type === 'warm') {
      const warm = value === 'start' ? warmTimer(0, now, key) : changeWarm(timers.warm, value, now)
      if (warm) timers.warm = warm
      else delete timers.warm
      session.warmDone = !warm
    } else if (type === 'session') session[field] = value
    else {
      const ex = workout(state.block, key).items[index]
      session.slots[index] = structuredClone(ex.slot)
      updateSlot(session, ex, action)
      if (type === 'check' && !ex.sets[action.i].done) {
        session.loggedOn ??= date
        if (state.settings.auto) timers.rest = startRest(ex.rest[0], now)
      }
    }
  }
  return next
}

export function rewards(prev, next, key) {
  const messages = []
  const before = workout(prev.block, key),
    after = workout(next.block, key)
  if (after.complete && !before.complete && after.done) messages.push('Session complete!')
  if (after.info.clean === 2 && before.info.clean !== 2) messages.push('Bench unlocked!')
  const { total, results } = scores(next.block)
  const old = scores(prev.block).results
  for (const id of lifts) {
    if (results[id].tested > old[id].tested && prev.block.maxes[id] === next.block.maxes[id])
      messages.push(`New ${id} PR · ${results[id].tested} kg!`)
  }
  const celebrated = [...next.celebrated]
  for (const m of milestones(next.milestones)) {
    if (total >= m.kg && !celebrated.includes(m.id)) {
      celebrated.push(m.id)
      messages.push((m.name || m.kg + ' kg') + ' reached!')
    }
  }
  return { state: { ...next, celebrated }, messages }
}
