import { warmup } from './data.js'

export const seconds = (timer, now) =>
  Math.max(0, Math.ceil(((timer.end ?? now + timer.left) - now) / 1000))
export const clock = value => Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0')
export function startRest(duration, now) {
  return { duration, end: now + duration * 1000 }
}
export function warmTimer(step, now, key) {
  return { ...startRest(warmup[step][0], now), step, key }
}
export function changeWarm(timer, action, now) {
  if (action === 'pause') {
    const { end, ...paused } = timer
    return { ...paused, left: Math.max(0, end - now) }
  }
  if (action === 'resume') {
    const { left, ...running } = timer
    return { ...running, end: now + left }
  }
  if (action === 'skip') return timer.step === 3 ? null : warmTimer(timer.step + 1, now, timer.key)
  while (timer && timer.end <= now)
    timer = timer.step === 3 ? null : warmTimer(timer.step + 1, timer.end, timer.key)
  return timer
}

export function tick(state, now) {
  const { warm, rest } = state.timers
  const alerts = []
  const timers = { ...state.timers }
  if (rest?.end <= now) {
    delete timers.rest
    alerts.push('Rest complete')
  }
  let block = state.block
  if (warm?.end <= now) {
    const next = changeWarm(warm, 'tick', now)
    if (next) {
      timers.warm = next
      alerts.push(warmup[next.step][1])
    } else {
      delete timers.warm
      const session = { ...block.sessions[warm.key], warmDone: true }
      block = { ...block, sessions: { ...block.sessions, [warm.key]: session } }
      alerts.push('Warm-up complete')
    }
  }
  return { state: alerts.length ? { ...state, block, timers } : state, alerts }
}
