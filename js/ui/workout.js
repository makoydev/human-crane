// The Today tab: hero, week strip, warm-up, bench gate and the three exercise cards.
// Every function returns an HTML string; main.js handles the clicks via data-act.
import { days, titles, waves, checklist, warmup } from '../logic/data.js'
import { dateFor, pending, weekOrder, weekdayOf } from '../logic/calendar.js'
import { workout, slotList, substitute, lastTime } from '../logic/program.js'
import { seconds, clock } from '../logic/timers.js'
import { peak } from '../logic/gate.js'
import { plates, rampUp } from '../logic/plates.js'
import { icon, button, esc, fmt, pad, ring, toggle, checkIn } from './shared.js'

const when = (condition, html) => (condition ? html : '')
const isPeakWeek = row => row === 3 || row === 7

// ---------- Header ----------

function dayButton(block, week, day, index) {
  const key = week + '-' + index
  const date = dateFor(block, key)
  const rest = !slotList(week, index).length
  const done = !rest && workout(block, key).complete
  const marker = rest ? icon('moon', 14) : done ? icon('check', 16) : '<i></i>'
  const classes = (day === index ? 'selected ' : '') + (rest ? 'off' : '')
  const name = days[weekdayOf(block, key)]
  const label = name + ' ' + fmt(date) + (rest ? ', rest day' : '')
  const content = `<span>${name.slice(0, 3)}</span><b>${+date.slice(-2)}</b>${marker}`
  return button('go ' + key, content, classes, label)
}

function weekStrip(block, week, day) {
  const buttons = weekOrder(block, week).map(index => dayButton(block, week, day, index))
  return `<div class="weekstrip">${buttons.join('')}</div>`
}

function hero(block, w) {
  const { week, day, items, total, key } = w
  const title = week > 8 && !day ? 'Paused bench' : titles[day]
  const date = fmt(dateFor(block, key), { weekday: 'long', month: 'short', day: 'numeric' })
  const exercises = items.length + ' exercise' + (items.length > 1 ? 's' : '')
  const counts = `<span></span>${icon('today', 17)}${exercises}<span></span>${total} sets`
  return `<section class="hero">
    <div class="banner"><div class="intro">
      <div class="eyebrow"><i></i>Week ${week} <span>/</span> ${waves[week - 1] ?? 'Catch-up'}</div>
      <h1>${title}</h1>
      <div class="meta">${icon('program', 17)}${date}${when(items.length, counts)}</div>
    </div></div>
    ${weekStrip(block, week, day)}
    ${when(items.length, button('days', icon('program', 17) + ' Change training days', 'plain movedays'))}
  </section>`
}

// Next-morning check-ins still owed for earlier sessions.
export function reminders(block, date, exclude) {
  return pending(block, date)
    .filter(key => key !== exclude)
    .map(key => {
      const week = key.split('-')[0]
      return `<div class="card reminder">
        <small>Week ${week} · ${days[weekdayOf(block, key)]}</small>
        ${checkIn(key, block.sessions[key])}
      </div>`
    })
    .join('')
}

// ---------- Side cards ----------

function warmCard(w, timer, now) {
  const active = timer?.key === w.key
  const done = w.session.warmDone
  const title = active ? warmup[timer.step][1] : done ? 'Warm-up complete' : '3-minute warm-up'
  const status = active
    ? `<span data-warm>${clock(seconds(timer, now))}</span> · Step ${timer.step + 1}/4`
    : 'Shoulders & elbows · 4 steps'
  const summary = `<span class="symbol">${icon('flame', 23)}</span>
    <span><b>${title}</b><small>${status}</small></span>`
  const action = active || done ? 'warmDetails' : 'warm start'
  const actionIcon = icon(active ? 'timer' : done ? 'check' : 'play')
  const actionLabel = active ? 'Show timer' : done ? 'Review warm-up' : 'Start warm-up'
  return `<div class="card compact warm">
    ${button('warmDetails', summary, 'line')}
    ${button(action, actionIcon, 'primary round', actionLabel)}
  </div>`
}

function progress(block, w) {
  const sessions = days.filter((_, i) => workout(block, w.week + '-' + i).complete).length
  const fraction = w.total ? w.done / w.total : 1
  const segments = w.items.map(ex => {
    const width = ex.complete ? 100 : (100 * ex.done) / ex.count
    return `<div><i style="width:${width}%"></i></div>`
  })
  return `<div class="card progress ${w.complete ? 'complete' : ''}">
    <div class="line">
      ${ring(fraction, `${w.done}<small>/${w.total}</small>`)}
      <div>
        <h3>${w.complete ? 'Session complete' : 'Session progress'}</h3>
        <small>${sessions}/${w.week > 8 ? 1 : 5} this week</small>
      </div>
    </div>
    <div class="segments">${segments.join('')}</div>
  </div>`
}

function elbowCheck(w) {
  const content = `<span class="symbol">${icon('pulse', 23)}</span>
    <span><b>Elbow check</b><small>Before training</small></span>
    <strong>${w.session.before ?? '—'}/10</strong>${icon('right', 16)}`
  return `<div class="card compact">${button('pain ' + w.key + ' before', content, 'line')}</div>`
}

// Monday only: bench week versus calendar week, and the clean-Monday counter.
function gateStatus(w) {
  if (w.day !== 0) return ''
  const { session, info, week } = w
  const state =
    info.clean === 2 ? 'Unlocked!' : info.mode === 'gate' ? 'Gate Mode' : 'Next Monday · Gate Mode'
  const dots = [1, 2].map(n => `<div><i style="width:${info.clean >= n ? 100 : 0}%"></i></div>`)
  const counter = `<div class="notice">
    <b>${state}</b>
    <p>${info.reason}</p>
    <b>Clean Mondays: ${info.clean}/2</b>
    <div class="segments">${dots.join('')}</div>
    <p>Light work only if settled. No extra sets. Two clean Mondays with normal technique
      and no extra morning stiffness unlock bench.</p>
  </div>`
  return `<div class="card gate">
    <h3>${icon('shield')} Bench readiness</h3>
    <p>Calendar week ${week} · Bench week ${Math.min(8, info.row)}</p>
    ${toggle('session manual', 'Start in Gate Mode', session.manual)}
    ${when(info.mode === 'gate' || info.active, counter)}
  </div>`
}

// ---------- Exercise card ----------

// The pain traffic light: 4–5 offers a cut, 6+ stops the lift and offers a swap or skip.
function painControls(ex) {
  const { peak: pain, swap, cut, skip } = ex.slot
  const i = ex.index
  const skipButton = (cls = '') => button('slot ' + i + ' skip', 'Skip slot', cls)
  if (skip) {
    return `<div class="notice">Slot skipped ${button('slot ' + i + ' skip', 'Undo skip')}</div>`
  }
  if (swap) {
    return `<div class="notice">Only after symptoms settle, only if painless.
      ${button('swap ' + i, 'Undo swap')}${skipButton()}
    </div>`
  }
  if (pain >= 6) {
    const alternative = substitute(ex.id)
    const swapOffer = `<p>Only after symptoms settle, only if painless.</p>
      ${button('swap ' + i, 'Swap to ' + alternative, 'wide')}`
    return `<div class="danger notice">
      <b>Stop the painful lift.</b>
      ${when(alternative, swapOffer)}
      ${skipButton('wide')}
    </div>`
  }
  if (pain >= 4 || cut) {
    const label = cut ? '3 s tempo · Undo pain cut' : 'Apply Pain Cut (−10% + 3 s tempo)'
    return `<div class="caution notice">
      <b>Stop the set.</b> Continue only if pain returns to 0–3.
      ${button('cut ' + i, label, 'wide')}
    </div>`
  }
  return ''
}

function setRow(ex, set, i) {
  if (set.omitted) return ''
  const id = ex.index + ' ' + i
  const number = i + 1
  const current = !set.done && ex.sets.findIndex(s => !s.done) === i
  const state = current ? 'current' : set.done ? 'checked' : ''
  const blocked = ex.slot.peak >= 6 && !ex.slot.swap && !set.done
  const weightLabel =
    `Set ${number} weight ${set.kg ?? 'unset'} kg` + (ex.bar ? ', plate calculator' : '')
  return `<div class="set ${state}">
    <b>${ex.main && !i ? 'Top' : number}</b>
    <div class="stepper">
      ${button(`step ${id} -1`, icon('minus', 17), '', `Decrease set ${number} by 2.5 kg`)}
      ${button('weight ' + id, set.kg ?? '—', 'kg', weightLabel)}
      ${button(`step ${id} 1`, icon('plus', 17), '', `Increase set ${number} by 2.5 kg`)}
    </div>
    ${button('reps ' + id, set.reps, 'reps', `Set ${number} reps, ${set.reps}`)}
    <button type="button" class="confirm" data-act="check ${id}"
      aria-label="${set.done ? 'Undo' : 'Complete'} set ${number}"
      aria-pressed="${set.done}" ${blocked ? 'disabled' : ''}>${icon('check', 23)}</button>
  </div>`
}

function prescription(ex) {
  if (ex.finished) return 'All bench rows complete'
  if (ex.main && ex.row === 8) return `1 × 1 @ RPE 9–9.5 · ${ex.testRange.join('–')} kg if ready`
  if (ex.main) return `1 × ${ex.range[0]} @ RPE ${ex.target} + ${ex.count - 1} × 5 back-offs`
  const effort = ex.target === 'Easy' ? ' · Easy · 3+ reps left' : ' @ RPE ' + ex.target
  return `${ex.count} × ${ex.range.join('–')}${effort}`
}

function testNotice(ex, w) {
  const advice =
    ex.index === 0 && !w.day
      ? 'Only test with a settled elbow and pain-free warm-ups.'
      : 'If fatigued, use an easy triple and stop.'
  return `<div class="notice">
    Use spotters or safeties. Build with easy singles. One heavy single only if ready.
    Stop lighter if the next jump would exceed RPE 9.5. Skip the test if symptoms return.
    ${advice}
    ${button('slot ' + ex.index + ' skip', ex.slot.skip ? 'Restore test' : 'Skip test', 'wide')}
  </div>`
}

function backOffs(ex) {
  const peakWeek = isPeakWeek(ex.row)
  return `<div class="backoff ${peakWeek ? 'highlight' : ''}">
    <small>${peakWeek ? 'Sets of 5 feeling grindy? ' : ''}Back-offs · ${ex.back} kg</small>
    ${toggle('slot ' + ex.index + ' relief', '−12.5% Grinder Relief', ex.slot.relief)}
  </div>`
}

// Lighter sets to do before the day's first barbell lift. They follow the weight typed for
// the first set, aren't logged, and disappear once a set is done or the elbow hurts.
function rampSets(ex, isTest) {
  const { kg } = ex.sets[0] ?? {}
  const hurts = ex.slot.peak >= 4
  if (ex.index || !ex.bar || !kg || ex.done || ex.slot.skip || hurts) return ''
  const sets = rampUp(kg, { fromFloor: ex.id === 'deadlift', test: isTest })
  if (!sets.length) return ''
  const steps = sets.map(set => {
    const side = plates(set.kg).side.join(' + ')
    return `<li><b>${set.kg}</b> × ${set.reps}<small>${side || 'Bar'}</small></li>`
  })
  return `<div class="ramp">
    <small>Ramp-up to ${kg} kg · plates per side</small>
    <ol>${steps.join('')}</ol>
  </div>`
}

// The sets logged last time, with neighbouring sets at the same weight grouped together.
function lastSets(ex, last) {
  if (!last || ex.slot.skip || ex.slot.swap) return ''
  const groups = []
  for (const { kg, reps } of last.sets) {
    const group = groups.at(-1)
    if (group?.kg === kg) group.reps.push(reps)
    else groups.push({ kg, reps: [reps] })
  }
  const sets = groups.map(({ kg, reps }) => `<b>${kg ?? '—'}</b> × ${reps.join(', ')}`)
  const effort = last.rpe == null ? '' : ` · ${ex.main ? 'Top RPE' : 'RPE'} ${last.rpe}`
  return `<div class="last">
    <small>Last time · ${fmt(last.date)}${last.gate ? ' · Gate Mode' : ''}${effort}</small>
    <p>${sets.join('<span>/</span>')}</p>
  </div>`
}

function setTable(ex, isTest) {
  return `<div class="set columns">
      <span>Set</span>
      <span>Weight (kg${ex.db ? '/hand' : ''})</span>
      <span>Reps</span>
      <span>Done</span>
    </div>
    ${ex.sets.map((set, i) => setRow(ex, set, i)).join('')}
    ${when(ex.main && !isTest, backOffs(ex))}`
}

// "Moved well, add 2.5 kg?" after an easy top set, with the decision remembered.
function easySuggestion(ex) {
  const i = ex.index
  const { decision } = ex.slot
  if (!decision) {
    return `<div class="notice">Moved well — add 2.5 kg next time?
      <div class="pair">
        ${button(`decision ${i} accept`, 'Accept', 'primary')}
        ${button(`decision ${i} dismiss`, 'Dismiss')}
      </div>
    </div>`
  }
  const outcome = decision === 'accept' ? '+2.5 kg accepted' : 'Suggestion dismissed'
  return `<div class="notice">${outcome}${button('decision ' + i, 'Undo', 'plain')}</div>`
}

function measures(ex, w) {
  const { rpe, peak: pain } = ex.slot
  const painClass = pain >= 6 ? 'danger' : pain >= 4 ? 'caution' : ''
  const down = icon('down', 16)
  const rpeLabel = `${ex.main ? 'Top RPE' : 'RPE'} <b>${rpe ?? '—'}</b>${down}`
  const painLabel = `Peak pain <b>${pain ?? '—'}</b>${down}`
  return `<div class="measure">
    ${button('rpe ' + ex.index, rpeLabel)}
    ${button(`pain ${w.key} peak ${ex.index}`, painLabel, painClass)}
  </div>`
}

function detail(ex, w, last) {
  const { slot } = ex
  const isTest = ex.main && ex.row === 8
  const accessory = !ex.main && !ex.gate
  const held = `<div class="notice"><b>Held due to high RPE</b><p>${ex.held}</p></div>`
  const backTired = ex.id === 'rdl' && isPeakWeek(w.week) && !w.session.taper
  const repsFirst = accessory && !ex.easy && !slot.swap && ex.range.length > 1
  const how = button('how ' + ex.index, icon('play', 14) + ' See how to do it', 'plain how')
  return `<div class="body">
    ${how}
    ${when(ex.held, held)}
    ${when(isTest, testNotice(ex, w))}
    ${when(backTired, toggle('session tired', 'Lower back tired from deadlifts?', w.session.tired))}
    ${painControls(ex)}
    ${when(repsFirst, '<small>Add reps before load.</small>')}
    ${lastSets(ex, last)}
    ${rampSets(ex, isTest)}
    ${when(!slot.skip, setTable(ex, isTest))}
    ${measures(ex, w)}
    ${when(ex.action === 'easy', easySuggestion(ex))}
    ${when(ex.increase, '<p class="accent">Target reached. Add the smallest increment next time.</p>')}
    <details>
      <summary>${icon('bulb', 17)} Coaching cue ${icon('down', 16)}</summary>
      <p>${ex.cue}</p>
      ${when(accessory && ex.range.length === 1, '<p>Increase only after a comfortable session.</p>')}
    </details>
  </div>`
}

function restRange(rest) {
  const inMinutes = rest[0] >= 120
  return rest.map(n => (inMinutes ? n / 60 : n)).join('–') + (inMinutes ? ' min' : ' s')
}

function exerciseCard(ex, w, open, last) {
  const header = `<span class="badge">${ex.complete ? icon('check') : pad(ex.index + 1)}</span>
    <div>
      <h2>${ex.name}</h2>
      <div class="sub">${prescription(ex)} <span>${icon('time', 14)}${restRange(ex.rest)}</span></div>
    </div>
    ${icon('down')}`
  return `<article class="card exercise ${open ? 'expanded' : ''}" id="ex${ex.index}">
    ${button('expand ' + ex.index, header, 'line title')}
    ${open && !ex.finished ? detail(ex, w, last) : ''}
  </article>`
}

// ---------- Session-level cards ----------

function preFlight(session) {
  const boxes = checklist.map((text, i) => toggle('session check' + i, text, session['check' + i]))
  return `<div class="card"><h3>Low-bar pre-flight</h3>${boxes.join('')}</div>`
}

function miniTaper(session) {
  return `<div class="card">
    <h3>Mini-Taper Before Test Week</h3>
    ${toggle('session taper', '2 easy sets for all three lifts', session.taper)}
  </div>`
}

function notesCard(w) {
  const s = w.session
  const sessionPeak = s.slots.some(slot => slot.peak != null) ? peak(s) : '—'
  const stiffness = toggle(
    'session failedCheck',
    'Technique changed or extra stiffness',
    s.failedCheck,
  )
  return `<div class="card notes">
    <label>Session notes
      <textarea data-input="notes" rows="2" placeholder="How did the session feel?">${esc(s.notes ?? '')}</textarea>
    </label>
    <small>Session peak · ${sessionPeak}/10</small>
    ${checkIn(w.key, s)}
    ${when(!w.day, stiffness)}
  </div>`
}

const restDay = `<div class="card empty">
  ${icon('moon', 36)}
  <h2>Time to recover</h2>
  <p>Pick another day above to view a workout.</p>
</div>`

export function today(state, key, open, date, now) {
  const { block, timers } = state
  const w = workout(block, key)
  const top = hero(block, w) + reminders(block, date, key)
  if (!w.items.length) return top + restDay
  return `${top}
    <div class="layout">
      <aside>
        ${progress(block, w)}
        ${warmCard(w, timers.warm, now)}
        ${elbowCheck(w)}
        ${gateStatus(w)}
      </aside>
      <div class="lifts">
        ${when(w.day === 1, preFlight(w.session))}
        ${when(w.week === 7 && w.day === 5, miniTaper(w.session))}
        ${w.items.map(ex => exerciseCard(ex, w, open.has(ex.index), lastTime(state, key, ex))).join('')}
        ${notesCard(w)}
      </div>
    </div>`
}
