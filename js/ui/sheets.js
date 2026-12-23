// Bottom-sheet contents shown in the <dialog>: pickers, the plate calculator and forms.
import { button, icon, esc, ring, cap, count, videoLink } from './shared.js'
import { exerciseFigure, warmupFigure } from './demo.js'
import { plates } from '../logic/plates.js'
import { warmup, lifts, schedule, replaced, days, titles } from '../logic/data.js'
import { weekOrder, pushSessions } from '../logic/calendar.js'
import { slotList } from '../logic/program.js'
import { logged } from '../logic/gate.js'
import { demos, demoId, warmupDemos } from '../logic/demos.js'
import { seconds, clock } from '../logic/timers.js'
import { defaults } from '../logic/rollover.js'
import { countLogged } from '../logic/backup.js'

export function sheet(title, body) {
  return `<div class="line sheethead">
      <h2 id="sheet-title">${title}</h2>
      ${button('close', icon('close'), 'plain', 'Close')}
    </div>
    ${body}
    <p id="error" role="alert"></p>`
}

const painColor = score => (score >= 6 ? 'red' : score >= 4 ? 'amber' : 'green')

// A grid of one-tap values. `cls` "pain" colours them as the 0–3 / 4–5 / 6+ traffic light.
export function choices(action, list, current, cls = '') {
  const buttons = list.map(value => {
    const classes =
      (value === current ? 'selected ' : '') + (cls === 'pain' ? painColor(value) : '')
    return button(action + ' ' + value, value, classes)
  })
  return `<div class="choices ${cls}">${buttons.join('')}</div>`
}

export const numeric = (id, value, label, minimum = 0) =>
  `<label>${label}
    <input type="number" inputmode="decimal" id="${id}" min="${minimum}" max="9999" step="any"
      value="${value ?? ''}">
  </label>`

const plateColors = {
  25: '#0b7a64',
  20: '#3b7ea6',
  15: '#e0a93b',
  10: '#58b79d',
  5: '#8fa3b5',
  2.5: '#172b40',
  1.25: '#c3cdd6',
}

export function plateInfo(kg) {
  const { side, load, remainder } = plates(kg)
  const stack = side
    .map((plate, i) => {
      const style = `background:${plateColors[plate]};height:${22 + plate * 3}px;
        animation-delay:${Math.min(i, 4) * 40}ms`
      return `<i style="${style}"></i>`
    })
    .join('')
  const perSide =
    kg < 20
      ? 'Bar only / not loadable'
      : side.length
        ? `Per side · ${side.join(' + ')} kg`
        : 'Bar only'
  const closest = `<p>Closest load · ${load} kg. Remainder ${remainder} kg.</p>`
  return `<div class="bar"><div>${stack}</div><span></span><div>${stack}</div></div>
    <h3>${load} kg · 20 kg bar</h3>
    <p>${perSide}</p>
    ${remainder ? closest : ''}`
}

// Rearrange the week around the session on screen. Days with logged sets stay put.
export function moveSheet(block, w) {
  const { week, day } = w
  const order = weekOrder(block, week)
  const from = order.indexOf(day)
  const isLogged = other => !!block.sessions[week + '-' + other]?.slots.some(logged)
  const title = other => (slotList(week, other).length ? titles[other] : 'Rest day')
  const pushed = pushSessions(block, week, day)
  // Everything that would change place, apart from the session on screen.
  const blocked = pushed?.some((other, i) => other !== day && order[i] !== other && isLogged(other))
  const push =
    pushed && !blocked
      ? `<p><b>Need a rest day on ${days[from]}?</b> This session and the later ones each move a
          day later.</p>
        ${button('push', 'Rest on ' + days[from] + ' and push the week back', 'wide primary')}`
      : ''
  const choices = order.map((other, weekday) => {
    if (other === day) return ''
    const note = isLogged(other) ? ' · logged' : slotList(week, other).length ? ' · swap' : ''
    const text = `<b>${days[weekday]}</b><span>${title(other)}${note}</span>`
    return isLogged(other)
      ? `<div class="line dayoption">${text}</div>`
      : button('move ' + weekday, text, 'line plain dayoption')
  })
  const moved = order.some((other, i) => other !== i)
  return sheet(
    'Change training days',
    `${push}
    <p><b>Or move only ${titles[day].toLowerCase()}</b>, now on ${days[from]}, to:</p>
    ${choices.join('')}
    <small>Aim for a day between squats, deadlifts and the squat and hinge session. This changes
      week ${week} only.</small>
    ${moved ? button('unmove', 'Put week ' + week + ' back to normal', 'wide') : ''}`,
  )
}

const exerciseNames = Object.fromEntries(
  [...Object.values(schedule).flat(), ...Object.values(replaced).flatMap(Object.values).flat()].map(
    exercise => [exercise.id, exercise.name],
  ),
)

// What the movement in this slot looks like: an animated figure, the key steps and a
// link to real videos. A swapped slot shows its substitute.
export function howSheet(ex, still) {
  const id = demoId(ex.id, ex.slot.swap)
  const demo = demos[id]
  const steps = demo.steps.map(step => `<li>${step}</li>`)
  const search = demo.search ?? exerciseNames[id]
  return sheet(
    cap(ex.name),
    `<div class="stage">${exerciseFigure(id, ex.name, still)}</div>
    <small class="caption">${demo.view ?? 'Side view'} · ${demo.note}</small>
    <ol class="steps">${steps.join('')}</ol>
    ${videoLink(search + ' form', 'Watch real demos on YouTube', 'wide')}`,
  )
}

export function warmSheet(timer, now, still) {
  const step = timer?.step ?? 0
  const remaining = timer ? seconds(timer, now) : warmup[0][0]
  const running = !!timer?.end
  const controls = timer
    ? button('warm ' + (running ? 'pause' : 'resume'), running ? 'Pause' : 'Resume', 'primary') +
      button('warm skip', icon('skip') + ' Skip step')
    : button('warm start', icon('play') + ' Start', 'primary')
  const steps = warmup.map(
    ([duration, title, cue], i) =>
      `<div class="warmstep ${step === i ? 'accent' : ''}">
        ${warmupFigure(i, title, still)}
        <div>
          <b>${clock(duration)} · ${title}</b>
          <p>${cue}</p>
          ${videoLink(warmupDemos[i].search, 'Watch a video')}
        </div>
      </div>`,
  )
  const countdown = `<span data-warm>${clock(remaining)}</span>`
  return sheet(
    '3-minute warm-up',
    `<div class="warmring">${ring(remaining / warmup[step][0], countdown)}</div>
    <div class="pair">${controls}</div>
    ${steps.join('')}`,
  )
}

export const signInSheet = email =>
  sheet(
    'Sign in to sync',
    `<form id="signin">
      <label>Email
        <input id="email" type="email" autocomplete="username" value="${esc(email ?? '')}" required>
      </label>
      <label>Password
        <input id="password" type="password" autocomplete="current-password" required>
      </label>
      <button class="primary wide">Sign in</button>
    </form>`,
  )

export function conflictSheet(local, cloud, updated) {
  const describe = state =>
    `Block ${state.block.number} · ${count(countLogged(state.block), 'session')} logged`
  return sheet(
    'Which log do you want to keep?',
    `<p>This device and the cloud both have changes the other doesn’t. The one you keep
      replaces the other everywhere.</p>
    <p><b>This device</b><br>${describe(local)}</p>
    <p><b>Cloud</b><br>${describe(cloud)}, saved ${esc(updated)}</p>
    ${button('keep device', 'Keep this device’s log', 'wide')}
    ${button('keep cloud', 'Keep the cloud log', 'wide')}
    ${button('export', icon('download') + ' Export this device’s log first', 'wide')}`,
  )
}

export function goalSheet(goal) {
  return sheet(
    goal ? 'Edit milestone' : 'New milestone',
    `<label>Name
      <input id="name" maxlength="64" value="${esc(goal?.name ?? '')}" placeholder="First local meet">
    </label>
    ${numeric('amount', goal?.kg, 'Total (kg)', 1)}
    ${button('saveGoal ' + (goal?.id ?? ''), 'Save milestone', 'primary wide')}
    ${goal ? button('remove ' + goal.id, 'Delete milestone', 'wide danger') : ''}`,
  )
}

export function rollSheet(block) {
  const values = defaults(block)
  const inputs = lifts.map(id => numeric(id, values[id], cap(id) + ' (kg)', 20))
  return sheet(
    'Roll over to Block ' + (block.number + 1),
    `<p>Confirm the new tested maxes in kg. The current block will be archived and the bench
      gate reset.</p>
    ${inputs.join('')}
    ${button('confirmRoll', 'Confirm & start new block', 'primary wide')}`,
  )
}
