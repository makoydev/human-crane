const dayMs = 86400000
export function shift(date, days) {
  return new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10)
}
export const monday = date => shift(date, -((new Date(date).getUTCDay() + 6) % 7))
export function dateFor(block, key) {
  const [week, day] = key.split('-').map(Number)
  return shift(block.start, 7 * (week - 1) + day)
}
export function todayKey(block, date) {
  const elapsed = Math.max(
    0,
    Math.min((Date.parse(date) - Date.parse(block.start)) / dayMs, block.weeks * 7 - 1),
  )
  return Math.floor(elapsed / 7) + 1 + '-' + (elapsed % 7)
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
