export const logged = slot => !!slot?.sets?.some(set => set.done)
export const peak = session => Math.max(0, ...(session?.slots ?? []).map(slot => slot.peak ?? 0))

// Each entry represents one Monday, including empty weeks.
export function deriveBenchTimeline(sessions) {
  let active = false,
    clean = 0,
    nextRow = 1,
    lastCleanRow = 0
  return Array.from(sessions, (session = {}) => {
    const before = session.before
    const painFail = before > 3 || peak(session) > 3
    const amFail = before != null && session.am != null && session.am > before
    const completed = logged(session.slots?.[0])
    const startedInGate = active || session.manual
    const gate = startedInGate || painFail
    const row = nextRow
    let reason
    if (!active) clean = 0
    if (gate) {
      active = true
      if (painFail || amFail || session.failedCheck) {
        clean = 0
        if (!startedInGate) nextRow = Math.max(1, lastCleanRow)
        reason = painFail
          ? 'Pain above 3/10. Stop heavy work.'
          : amFail
            ? 'Next morning above baseline.'
            : 'Technique changed or extra stiffness.'
      } else if (completed && before != null && session.am != null && session.am <= before) {
        clean++
        active = clean < 2
        reason = active
          ? 'One more clean Monday to go.'
          : 'Unlocked! Resume bench week ' + nextRow + ' next Monday.'
      } else {
        reason =
          before == null
            ? 'Enter your before-training baseline.'
            : completed
              ? 'Check again Tuesday morning.'
              : 'Complete light sets only if comfortable.'
      }
    } else if (amFail || session.failedCheck) {
      active = true
      nextRow = Math.max(1, lastCleanRow)
      reason = amFail
        ? 'Above baseline next morning. Gate next Monday.'
        : 'Failed check. Gate next Monday.'
    } else if (completed) {
      lastCleanRow = row
      nextRow++
      reason = session.am == null ? 'Pending next morning.' : 'Row complete.'
    } else reason = 'Waiting for a logged set.'
    return {
      mode: gate ? 'gate' : 'row',
      row,
      clean,
      active,
      reason,
      nextRow,
      switched: !startedInGate && painFail,
    }
  })
}

export function timeline(block) {
  return deriveBenchTimeline(
    Array.from({ length: block.weeks }, (_, i) => block.sessions[i + 1 + '-0']),
  )
}
