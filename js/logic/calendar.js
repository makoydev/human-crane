const dayMs = 86400000
export function shift(date, days) {
  return new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10)
}
export const monday = date => shift(date, -((new Date(date).getUTCDay() + 6) % 7))
// Sessions and rest days are named by their usual weekday (0 = Monday), and `block.order`
// lists them in the order a rearranged week follows: week 1 as [0, 2, 1, …] rests on
// Tuesday and squats on Wednesday. Weeks that aren't in it run as planned.
const usual = [0, 1, 2, 3, 4, 5, 6]
export const weekOrder = (block, week) => block.order?.[week] ?? usual
export const validOrder = order =>
  Array.isArray(order) && order.length === 7 && usual.every(day => order.includes(day))
export const weekdayOf = (block, key) => {
  const [week, day] = key.split('-').map(Number)
  return weekOrder(block, week).indexOf(day)
}
export function dateFor(block, key) {
  return shift(block.start, 7 * (key.split('-')[0] - 1) + weekdayOf(block, key))
}
// Trade places with whatever is on the chosen weekday, a rest day or another session.
export function moveSession(block, week, day, weekday) {
  const order = [...weekOrder(block, week)]
  order[order.indexOf(day)] = order[weekday]
  order[weekday] = day
  return order
}
// Rest on this session's day and do it and the later ones a day later each, using up the
// last rest day of the week. Returns nothing when no rest day is left to use.
export function pushSessions(block, week, day) {
  const order = [...weekOrder(block, week)]
  const from = order.indexOf(day)
  const rest = order.findLastIndex(day => day === 2 || day === 6)
  if (rest < from) return
  order.splice(from, 0, ...order.splice(rest, 1))
  return order
}
export function todayKey(block, date) {
  const elapsed = Math.max(
    0,
    Math.min((Date.parse(date) - Date.parse(block.start)) / dayMs, block.weeks * 7 - 1),
  )
  const week = Math.floor(elapsed / 7) + 1
  return week + '-' + weekOrder(block, week)[elapsed % 7]
}
export function pending(block, date) {
  return Object.keys(block.sessions)
    .filter(key => {
      const s = block.sessions[key]
      return (
        s.am == null &&
        s.slots.some(slot => slot.sets.some(set => set.done)) &&
        (dateFor(block, key) < date || s.loggedOn < date)
      )
    })
    .sort((a, b) => dateFor(block, b).localeCompare(dateFor(block, a)))
}
export const canRoll = (block, date) =>
  date >= shift(block.start, 56) ||
  block.sessions['8-5']?.slots.every(s => s.skip || s.sets.filter(set => set.done).length >= 2) ===
    true
