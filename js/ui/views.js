// The Program, Dashboard and Settings tabs. Every function returns an HTML string.
import { days, waves, lifts, titles } from '../logic/data.js'
import { dateFor, canRoll, weekdayOf } from '../logic/calendar.js'
import { countLogged } from '../logic/backup.js'
import { timeline, peak } from '../logic/gate.js'
import { workout, keys, mainPlan } from '../logic/program.js'
import { milestones, scores, points, record, recordTotal } from '../logic/scores.js'
import { icon, button, num, esc, heading, fmt, toggle, cap, count } from './shared.js'
import { reminders } from './workout.js'

const when = (condition, html) => (condition ? html : '')

// ---------- Program ----------

export function weeks(block, week) {
  const buttons = Array.from({ length: block.weeks }, (_, i) => {
    const n = i + 1
    return button('week ' + n, n, week === n ? 'selected' : '', 'Week ' + n)
  })
  return `<div class="weeks">${buttons.join('')}</div>`
}

// The block's table of main-lift loads, with any holds and accepted increases applied.
function plannedTable(block) {
  const cell = (id, row) => {
    const plan = mainPlan(block, id, row)
    return plan.testRange ? plan.testRange.join('–') : plan.weight + ' / ' + plan.back
  }
  const rows = waves.map((_, i) => {
    const cells = lifts.map(id => `<td>${cell(id, i + 1)}</td>`)
    return `<tr><th scope="row">${i + 1}</th>${cells.join('')}</tr>`
  })
  return `<details class="planned">
    <summary>${icon('list')} All eight main-lift rows ${icon('down', 16)}</summary>
    <small>Planned top / back-off in kg. Monday bench follows its own row.</small>
    <div class="scroll"><table>
      <thead><tr><th>Row</th><th>Bench</th><th>Squat</th><th>Deadlift</th></tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table></div>
  </details>`
}

function planLine(ex) {
  if (ex.slot.skip) return 'Skipped'
  if (ex.finished) return 'Complete'
  if (ex.main && ex.row === 8) return ex.testRange.join('–') + ' kg if ready'
  if (ex.main) return `${ex.weight} kg × ${ex.range[0]} + ${ex.count - 1} × 5 at ${ex.back} kg`
  const load = ex.weight != null ? ex.weight + ' kg · ' : ''
  return `${ex.count} × ${ex.range.join('–')} · ${load}RPE ${ex.target}`
}

function exerciseSummary(ex, history) {
  const logged = ex.sets.filter(set => set.done).map(set => set.kg + ' kg × ' + set.reps)
  const log = `<p>${logged.join(', ') || 'No sets logged'}<br>
    RPE ${ex.slot.rpe ?? '—'} · Peak ${ex.slot.peak ?? '—'}</p>`
  return `<div class="summary">
    <b>${ex.name}</b>
    <small>${planLine(ex)}</small>
    ${when(ex.held, `<small>Held due to high RPE · ${ex.held}</small>`)}
    ${when(history, log)}
  </div>`
}

function sessionCard(block, w, history) {
  const { day, info, session, week } = w
  const title = `${days[weekdayOf(block, w.key)]} · ${week > 8 ? 'Bench catch-up' : titles[day]}`
  const open = `<h3>${title}</h3>${icon(w.complete ? 'check' : 'right')}`
  const benchState =
    info.mode === 'gate' ? `Gate · ${info.clean}/2` : 'Bench week ' + Math.min(info.row, 8)
  const pain = `<p>Before ${session.before ?? '—'} · Next AM ${session.am ?? '—'}</p>
    <p>${esc(session.notes ?? '')}</p>`
  return `<article class="card">
    ${history ? `<h3>${title}</h3>` : button('go ' + w.key, open, 'line plain')}
    ${when(!day, `<small>${benchState} · ${info.reason}</small>`)}
    ${w.items.map(ex => exerciseSummary(ex, history)).join('')}
    ${when(history, pain)}
  </article>`
}

// `history` renders an archived block read-only, with the logged sets shown.
export function program(block, week, history = false) {
  const bench = timeline(block)
  const last = bench.at(-1)
  const sessions = keys(block)
    .filter(key => key.startsWith(week + '-'))
    .sort((a, b) => weekdayOf(block, a) - weekdayOf(block, b))
    .map(key => workout(block, key, bench))
  const title = history ? 'Block ' + block.number : 'Program'
  const subtitle = history ? 'History · Read only' : `Block ${block.number} · ${block.weeks} weeks`
  const range = fmt(dateFor(block, week + '-0')) + ' – ' + fmt(dateFor(block, week + '-6'))
  const benchRowsLeft = last.nextRow <= 8 || last.active
  const canExtend = !history && week === block.weeks && benchRowsLeft
  return `${heading(title, subtitle)}
    ${when(history, button('backHistory', icon('left') + ' Back to settings', 'plain'))}
    <div class="card">
      ${weeks(block, week)}
      <h2>Week ${week} · ${waves[week - 1] ?? 'Bench catch-up'}</h2>
      <p>${range} · ${sessions.length} sessions</p>
      ${plannedTable(block)}
    </div>
    <div class="overview">${sessions.map(w => sessionCard(block, w, history)).join('')}</div>
    ${when(canExtend, button('extra', 'Add bench catch-up week', 'wide'))}`
}

// ---------- Dashboard ----------

function spark(values) {
  if (!values.length) return '<small>No top sets yet</small>'
  const min = Math.min(...values)
  const range = Math.max(1, Math.max(...values) - min)
  const step = 88 / Math.max(1, values.length - 1)
  const coords = values.map((v, i) => [4 + step * i, 26 - (20 * (v - min)) / range])
  const dots = coords.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`)
  return `<svg width="96" height="32" aria-label="Estimated max trend">
    <polyline fill="none" stroke="currentColor" stroke-width="2" points="${coords.join(' ')}"/>
    ${dots.join('')}
  </svg>`
}

// Monday Before / Peak / Next AM across the block, with the 3/10 gate threshold.
function trend(block) {
  const bench = timeline(block)
  const series = [
    { name: 'Before', color: '#8fa3b5' },
    { name: 'Peak', color: '#172b40' },
    { name: 'Next AM', color: '#0b7a64' },
  ]
  const data = bench.map((_, i) => {
    const session = block.sessions[i + 1 + '-0']
    const hasPeak = session?.slots.some(slot => slot.peak != null)
    return [session?.before, hasPeak ? peak(session) : null, session?.am]
  })
  const x = week => 28 + week * 32
  const y = score => 132 - 12 * score
  const width = x(data.length)

  const legend = series.map(s => `<span style="color:${s.color}">● ${s.name}　</span>`)
  const weekLabels = bench.map((info, i) => {
    const shade = `<rect x="${x(i) - 12}" y="4" width="24" height="136" rx="4" fill="#fff3da"/>`
    return `${when(info.mode === 'gate', shade)}<text x="${x(i)}" y="155">W${i + 1}</text>`
  })
  const gridLines = [0, 3, 5, 10].map(score => {
    const threshold = score === 3
    return `<text x="7" y="${y(score) + 4}">${score}</text>
      <path d="M16 ${y(score)}H${width}" stroke="${threshold ? '#c98a1b' : '#e1e8e6'}"
        stroke-dasharray="${threshold ? '4 3' : '0'}"/>`
  })
  const lines = series.map(({ color }, j) =>
    data
      .map((scores, i) => {
        const value = scores[j]
        const previous = data[i - 1]?.[j]
        if (value == null) return ''
        const dot = `<circle cx="${x(i)}" cy="${y(value)}" r="3" fill="${color}"/>`
        if (previous == null) return dot
        return `<path d="M${x(i - 1)} ${y(previous)}L${x(i)} ${y(value)}"
          stroke="${color}" stroke-width="2"/>${dot}`
      })
      .join(''),
  )
  const hasData = data.flat().some(score => score != null)
  const caption = hasData
    ? 'Dashed line · 3/10 threshold. Shaded weeks · Gate Mode.'
    : 'Log a Monday pain score to start your trend.'

  return `<h2>Monday elbow pain</h2>
    <p>${legend.join('')}</p>
    <div class="scroll">
      <svg viewBox="0 0 ${width} 162" style="min-width:${data.length * 30}px" role="img"
        aria-label="Monday pain scores, dashed threshold at 3">
        ${weekLabels.join('')}
        ${gridLines.join('')}
        ${lines.join('')}
      </svg>
    </div>
    <small>${caption}</small>`
}

// Progress bar as a share of the highest milestone (the record), one tick per milestone.
function road(total, list) {
  const at = kg => Math.min(100, (100 * kg) / list.at(-1).kg)
  const next = list.find(m => m.kg > total)
  const ticks = list.slice(0, -1).map(m => `<span style="left:${at(m.kg)}%"></span>`)
  const nextName = next?.name ? esc(next.name) + ' · ' : ''
  const status = next
    ? `Next · ${nextName}${next.kg} kg · ${num(next.kg - total)} kg to go`
    : 'Record reached'
  return `<div class="road">
    <div class="roadbar"><i style="width:${at(total)}%"></i>${ticks.join('')}</div>
    <div class="line"><b>${num(total)} kg</b><small>${status}</small></div>
  </div>`
}

function milestoneRow(milestone, total) {
  const hit = total >= milestone.kg
  const editLabel = `${esc(milestone.name ?? '')} · ${milestone.kg} kg ${icon('edit', 16)}`
  // Only personal milestones have a name, and only those can be edited.
  const label = milestone.name
    ? button('goal ' + milestone.id, editLabel, 'plain')
    : milestone.kg + ' kg'
  return `<div class="line ${hit ? 'hit' : ''}"><i>${when(hit, icon('check', 15))}</i>${label}</div>`
}

function totalCard(total, settings) {
  const { dots, gl } = points(total, settings.bw, settings.sex)
  const lifter = `${settings.bw} kg · ${cap(settings.sex)}’s scoring ${icon('edit', 16)}`
  return `<div class="card stats">
    <h3>Current Total</h3>
    <strong>${num(total)} <small>kg</small></strong>
    <p>Higher of tested max or best estimated 1RM per lift this block.</p>
    <div class="pair">
      <div>DOTS <b>${dots.toFixed(1)}</b></div>
      <div>IPF GL <b>${gl.toFixed(1)}</b></div>
    </div>
    ${button('setting bw', lifter, 'plain')}
  </div>`
}

function liftRow(id, { tested, latest, estimates }) {
  return `<div class="line lift">
    <div><b>${cap(id)}</b><small>Tested ${tested} kg · e1RM ${num(latest)}</small></div>
    ${spark(estimates)}
  </div>`
}

export function dashboard(state, date) {
  const { block, settings } = state
  const { total, results } = scores(block)
  const goals = milestones(state.milestones)
  const subtitle = `Block ${block.number} · ${count(countLogged(block), 'session')} logged`
  return `${heading('Dashboard', subtitle)}
    ${reminders(block, date)}
    <div class="overview">
      ${totalCard(total, settings)}
      <div class="card">
        <h2>Lifts</h2>
        ${lifts.map(id => liftRow(id, results[id])).join('')}
      </div>
      <div class="card">${trend(block)}</div>
      <div class="card">
        <h2>Road to Austin Perkins (−74 kg)</h2>
        <p>${recordTotal} kg · ${record.squat} squat / ${record.bench} bench /
          ${record.deadlift} deadlift</p>
        ${road(total, goals)}
        <div class="track">${goals.map(goal => milestoneRow(goal, total)).join('')}</div>
        ${button('goal', icon('plus') + ' Add milestone', 'wide')}
      </div>
    </div>`
}

// ---------- Settings ----------

// One tappable "Name ............ value >" row.
const row = (action, name, value) =>
  button(action, `${name} <span>${value} ${icon('right', 16)}</span>`, 'line plain')

function lifterCard(settings, block) {
  const { results } = scores(block)
  return `<div class="card">
    <h2>Lifter</h2>
    ${row('setting bw', 'Bodyweight', settings.bw + ' kg')}
    ${row('sex', 'Scoring (DOTS / IPF GL)', cap(settings.sex))}
    ${row('date', 'Block starts', block.start)}
    <h3>Current maxes</h3>
    ${lifts.map(id => row('max ' + id, cap(id), results[id].tested + ' kg')).join('')}
    <small>Training loads change on rollover. A heavier logged single takes precedence.</small>
  </div>`
}

const syncText = {
  busy: 'Syncing…',
  synced: 'Up to date in the cloud.',
  waiting: 'Saved on this device. It will sync when Supabase is reachable.',
  conflict: 'This device and the cloud both have new changes.',
  error: 'Saved on this device, but not in the cloud.',
}

// `sync` is { enabled, status, message, email }. The card is hidden until a Supabase
// project is set in js/config.js.
function syncCard({ enabled, status, message, email }) {
  if (!enabled) return ''
  if (!email)
    return `<div class="card">
      <h2>Cloud sync</h2>
      <p>${
        status === 'signin'
          ? 'You’ve been signed out. Your log is still saved on this device.'
          : 'Sign in to keep your log in the cloud and use it on any device.'
      }</p>
      ${button('signin', 'Sign in', 'primary wide')}
    </div>`
  return `<div class="card">
    <h2>Cloud sync</h2>
    <p>${syncText[status] ?? ''} ${esc(message)}</p>
    <small>Signed in as ${esc(email)}</small>
    ${
      status === 'conflict'
        ? button('conflict', 'Choose which log to keep', 'primary wide')
        : button('sync', 'Sync now', 'wide')
    }
    ${button('signout', 'Sign out', 'wide')}
  </div>`
}

function deviceCard(settings, canShare, synced) {
  return `<div class="card">
    <h2>Timers & feedback</h2>
    ${toggle('toggle auto', 'Auto-start rest timer', settings.auto)}
    ${toggle('toggle sound', 'Sound', settings.sound)}
    ${toggle('toggle vibrate', 'Vibration', settings.vibrate)}
    <h2>Backup</h2>
    <p>${
      synced
        ? 'Stored on this device and in the cloud. Export a copy now and then too.'
        : 'Stored in this browser on this device. Export regularly and before clearing browser data.'
    }</p>
    ${button('export', icon('download') + ' Export Backup (JSON)', 'wide')}
    ${when(canShare, button('share', icon('share') + ' Share backup', 'wide'))}
    ${button('import', 'Import Backup (JSON)', 'wide')}
    <input type="file" accept=".json,application/json" id="file" hidden>
  </div>`
}

function blocksCard(state, date) {
  const { block, history } = state
  const ready = canRoll(block, date)
  const archived = history.map((old, i) =>
    row('history ' + i, 'Block ' + old.number, count(countLogged(old), 'session')),
  )
  return `<div class="card">
    <h2>Training blocks</h2>
    <button class="primary wide" data-act="roll" ${ready ? '' : 'disabled'}>
      Roll Over to Block ${block.number + 1}
    </button>
    <p>${
      ready
        ? 'Archive this block and scale the next eight weeks.'
        : 'Available after week 8 or when its Saturday session is complete.'
    }</p>
    <h3>History</h3>
    ${archived.join('') || '<p>Completed blocks will appear here.</p>'}
  </div>`
}

const helpCard = `<div class="card">
  <h2>When to get help</h2>
  <p>Recurring heavy-bench pain deserves a sports physiotherapy or sports medicine
    assessment. Seek urgent care for new numbness, sudden weakness, a snap with loss of
    function, severe pain with difficulty moving, or a hot swollen elbow with fever.</p>
  ${button('reset', 'Reset all data', 'danger wide')}
</div>`

export function settings(state, date, canShare, sync = { enabled: false }) {
  return `${heading('Settings', 'Block ' + state.block.number)}
    <div class="overview">
      ${lifterCard(state.settings, state.block)}
      ${syncCard(sync)}
      ${deviceCard(state.settings, canShare, !!sync.email)}
      ${blocksCard(state, date)}
      ${helpCard}
    </div>`
}
