// App shell. The whole page is re-rendered from state on every change:
//   click on [data-act] → handle() → change() → pure update in js/logic → save → render()
// Nothing here calculates training numbers; that all lives in js/logic.
import { store, key as storeKey } from './store.js'
import { createSync } from './sync.js'
import { supabase } from './config.js'
import { update, rewards } from './logic/actions.js'
import { tick, seconds, clock } from './logic/timers.js'
import { workout, keys } from './logic/program.js'
import { todayKey, monday } from './logic/calendar.js'
import { fresh, rollover } from './logic/rollover.js'
import { importJSON, exportJSON } from './logic/backup.js'
import { lifts } from './logic/data.js'
import { today } from './ui/workout.js'
import { weeks, program, dashboard, settings } from './ui/views.js'
import {
  sheet,
  choices,
  plateInfo,
  warmSheet,
  howSheet,
  goalSheet,
  rollSheet,
  moveSheet,
  signInSheet,
  conflictSheet,
  numeric,
} from './ui/sheets.js'
import { header, footer } from './ui/dock.js'
import { toast, signal, unlockAudio } from './ui/feedback.js'
import { button, esc, cap } from './ui/shared.js'

const $ = selector => document.querySelector(selector)
const dialog = $('dialog')
const localDate = () => {
  const time = new Date()
  return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const db = store(localDate())
const cloud = createSync({
  config: supabase,
  storage: db.storage,
  getState: () => db.state,
  adopt,
  notify: () => showStatus(),
})
// Animated demos hold still for people who have asked their device to reduce motion.
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// View state. None of this is saved; only db.state is.
let lastDate = localDate() // to notice midnight passing while the app is open
let tab = 'Today'
let archive // an archived block being viewed read-only from Settings → History
let incoming // a validated backup waiting for the user's confirmation
let editor // which value the open number sheet is editing
let modal // which kind of sheet is open: 'edit', 'warm' or undefined
let open = new Set([0]) // indexes of the expanded exercise cards
// The session on screen, as "week-day" (day 0 = Monday). Resume one edited earlier today.
let key =
  db.state.resume?.date === localDate()
    ? db.state.resume.key
    : todayKey(db.state.block, localDate())
let week = +key.split('-')[0] // the week shown on the Program tab
const current = () => workout(db.state.block, key)
const unavailable = 'Couldn’t save on this device. Export your backup before closing.'
function save(state) {
  const sync = cloud.changed(db.state, state)
  if (!db.set(state)) $('#warning').textContent = unavailable
  if (sync) syncSoon()
}
// Wait for a pause, so a run of taps or a typed note becomes one upload.
let syncTimer
function syncSoon() {
  clearTimeout(syncTimer)
  syncTimer = setTimeout(cloud.sync, 1500)
}
// Replace the device's log with the cloud's. A rest timer running here carries on.
function adopt(state) {
  const { rest } = db.state.timers
  if (!db.set({ ...state, timers: rest ? { rest } : {} })) $('#warning').textContent = unavailable
  showNewState()
}
// Redraw after the log changed from outside this page.
function showNewState() {
  archive = null
  if (!keys(db.state.block).includes(key)) key = todayKey(db.state.block, localDate())
  week = Math.min(week, db.state.block.weeks)
  render()
}
// The header shows on every tab. Only Settings has more to update, and redrawing the
// others would interrupt someone typing a note.
function showStatus() {
  if (tab === 'Settings') render()
  else drawHeader()
}
function drawHeader() {
  $('header').innerHTML = header(tab, current().week, localDate(), cloud.status)
}
// Apply one action to a session (the one on screen unless `target` says otherwise),
// save, and celebrate anything it unlocked.
function change(action, target = key) {
  const prev = db.state
  const next = update(prev, target, action, Date.now(), localDate())
  if (
    ['warm', 'rest', 'setting', 'start', 'extra', 'move', 'push', 'unmove'].includes(action.type) ||
    action.field === 'notes'
  )
    return save(next)
  const result = rewards(prev, next, target)
  save(result.state)
  if (result.messages.length) toast(result.messages.join(' · '), true)
}

function render() {
  const date = localDate()
  const now = Date.now()
  const state = db.state
  const focused = document.activeElement?.dataset.act
  const w = current()
  const views = {
    Today: () => today(state, key, open, date, now),
    Program: () => program(state.block, week),
    Dashboard: () => dashboard(state, date),
    Settings: () => settings(state, date, !!navigator.share, cloud),
  }
  const content = archive ? program(archive, week, true) : views[tab]()
  drawHeader()
  $('main').innerHTML = content + '<p class="safety">Stop sharp or rising pain at any score.</p>'
  const show = tab === 'Today' && w.items.length > 0
  $('footer').innerHTML = footer(tab, state.timers.rest, show, now)
  document.body.classList.toggle('docked', show || !!state.timers.rest)
  document.body.classList.toggle('unsaved', !!$('#warning').textContent)
  if (focused && !dialog.open)
    document
      .querySelector('[data-act="' + CSS.escape(focused) + '"]')
      ?.focus({ preventScroll: true })
}
function go(k) {
  key = k
  week = current().week
  tab = 'Today'
  archive = null
  open = new Set([current().items.findIndex(ex => !ex.complete)])
  if (open.has(-1)) open = new Set([0])
  window.scrollTo(0, 0)
}
function close() {
  if (dialog.contains($('#toast'))) document.body.append($('#toast'))
  dialog.close()
  modal = editor = null
}
function show(html, type) {
  if (dialog.contains($('#toast'))) document.body.append($('#toast'))
  dialog.innerHTML = html
  modal = type
  dialog.showModal()
  dialog.scrollTop = 0
  const input = $('dialog input')
  if (input) {
    input.focus()
    input.select()
  }
}
function confirm(title, message, action, label) {
  show(
    sheet(
      title,
      `<p>${esc(message)}</p>${button(action, label, 'wide danger')}${button('close', 'Cancel', 'wide')}`,
    ),
  )
}
function replace(state) {
  close()
  save(state)
  go(todayKey(state.block, localDate()))
}
function warmView() {
  const timer = db.state.timers.warm
  show(warmSheet(timer?.key === key ? timer : null, Date.now(), still()), 'warm')
}

function edit(type, index, i) {
  const ex = current().items[index]
  const field = type === 'weight' ? 'kg' : 'reps'
  const value = ex.sets[i][field]
  const bar = type === 'weight' && ex.bar
  const top = bar && ex.main && !i && ex.row !== 8
  editor = { type: 'edit', index, i, field, bar, top }
  show(
    sheet(
      type === 'weight' ? 'Set weight' : 'Repetitions',
      numeric(
        'amount',
        value,
        ex.name + (type === 'weight' ? (ex.db ? ' · kg per hand' : ' · kg') : ''),
        type === 'weight' ? 0.001 : 1,
      ) +
        (top ? '<b class="accent" id="liveBack">Back-offs · ' + ex.back + ' kg</b>' : '') +
        (bar ? '<div id="plates">' + plateInfo(value ?? 0) + '</div>' : '') +
        button('finish', 'Done', 'primary wide'),
    ),
    'edit',
  )
}
function valid(el) {
  return (
    el.value !== '' &&
    el.checkValidity() &&
    (editor?.field !== 'reps' || Number.isInteger(el.valueAsNumber))
  )
}
document.addEventListener('input', event => {
  const el = event.target
  if (el.dataset.input === 'notes') change({ type: 'session', field: 'notes', value: el.value })
  if (modal === 'edit' && el.id === 'amount') {
    if (!valid(el)) return
    change({ ...editor, value: el.valueAsNumber })
    if (editor.bar) $('#plates').innerHTML = plateInfo(el.valueAsNumber)
    if (editor.top)
      $('#liveBack').textContent = 'Back-offs · ' + current().items[editor.index].back + ' kg'
    render()
  }
})

async function backup(share) {
  const date = localDate()
  const file = new File([exportJSON(db.state, date)], 'strength-block-' + date + '.json', {
    type: 'application/json',
  })
  if (share) {
    try {
      if (!navigator.canShare || navigator.canShare({ files: [file] }))
        return await navigator.share({ files: [file] })
    } catch (e) {
      if (e.name === 'AbortError') return
    }
    toast('File sharing unavailable. Downloading instead.')
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
document.addEventListener('change', async event => {
  if (event.target.id !== 'file') return
  const file = event.target.files[0]
  if (!file) return
  event.target.value = ''
  try {
    incoming = importJSON(await file.text())
    const summary = incoming.summary + (cloud.email ? '. Your cloud log is replaced too.' : '')
    confirm('Replace all data?', summary, 'replace', 'Confirm replacement')
  } catch (e) {
    show(sheet('Import failed', esc(e.message) + ' Your data is unchanged.'))
  }
})

// Every button carries data-act="<command> <args…>". The arguments are positional and
// depend on the command; for exercise commands they are the slot index, then the set index.
function handle(action) {
  const [cmd, a, b, c, d] = action.split(' ')
  const state = db.state
  const w = current()
  const index = +a
  const i = +b
  const ex = w.items[index]
  const slot = ex?.slot
  const error = text => ($('#error').textContent = text)
  const amount = () => $('#amount').valueAsNumber
  switch (cmd) {
    case 'close':
      close()
      break
    case 'tab':
      if (a === 'Today' && tab === 'Today') go(todayKey(state.block, localDate()))
      tab = a
      archive = null
      week = current().week
      window.scrollTo(0, 0)
      break
    case 'go':
      go(a)
      break
    case 'days':
      return show(moveSheet(state.block, w))
    case 'move':
    case 'push':
    case 'unmove':
      change({ type: cmd, value: index })
      close()
      toast('Week updated')
      break
    case 'picker':
      return show(sheet('Choose a week', weeks(state.block, w.week)))
    case 'week':
      week = index
      if (dialog.open) {
        close()
        go(index + '-' + (index > 8 ? 0 : w.day))
      }
      break
    case 'extra':
      change({ type: 'extra' })
      week = db.state.block.weeks
      window.scrollTo(0, 0)
      break
    case 'expand':
      if (open.has(index)) open.delete(index)
      else open.add(index)
      break
    case 'session':
      change({ type: cmd, field: a, value: !w.session[a] })
      break
    case 'slot':
      change({ type: cmd, index, field: b, value: !slot[b] })
      break
    case 'swap':
    case 'cut':
      change({ type: cmd, index })
      break
    case 'decision':
      change({ type: 'slot', index, field: 'decision', value: b ?? null })
      break
    case 'weight':
    case 'reps':
      return edit(cmd, index, i)
    case 'step':
      change({ type: 'step', index, i, value: +c })
      break
    case 'check': {
      const set = ex.sets[i]
      if (!set.done && (set.kg == null || set.kg <= 0)) return edit('weight', index, i)
      change({ type: 'check', index, i })
      if (!set.done) {
        if (state.settings.vibrate) navigator.vibrate?.(28)
        if (current().items[index].complete && w.items[index + 1]) open.add(index + 1)
        if (!state.settings.auto && !current().complete)
          toast('Set logged · Rest ' + ex.rest[0] + ' s')
      }
      render()
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const btn = $(`[data-act="check ${a} ${b}"]`)
        btn?.animate(
          [{ transform: 'scale(.8)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }],
          300,
        )
        $('.arc')?.animate(
          [
            { strokeDashoffset: 100 - (100 * w.done) / w.total },
            { strokeDashoffset: 100 - (100 * current().done) / w.total },
          ],
          350,
        )
      }
      return
    }
    case 'rpe':
      return show(
        sheet(
          ex.main ? 'Top-set RPE' : 'Highest working RPE',
          choices(
            'rate ' + a,
            Array.from({ length: ex.gate ? 11 : 9 }, (_, j) => (ex.gate ? 5 : 6) + j * 0.5),
            slot.rpe,
          ),
        ),
      )
    case 'rate':
      change({ type: 'slot', index, field: 'rpe', value: i })
      close()
      break
    case 'pain': {
      const session = state.block.sessions[a]
      const value = b === 'peak' ? session?.slots[c]?.peak : session?.[b]
      return show(
        sheet(
          b === 'am'
            ? 'Next-AM check-in'
            : b === 'before'
              ? 'Elbow pain before training'
              : 'Peak elbow pain',
          '<p>0 · No pain　　 10 · Worst pain</p>' +
            choices(
              'score ' + a + ' ' + b + ' ' + (c ?? 0),
              Array.from({ length: 11 }, (_, j) => j),
              value,
              'pain',
            ) +
            (value != null
              ? button('score ' + a + ' ' + b + ' ' + (c ?? 0) + ' clear', 'Clear score', 'plain')
              : '') +
            (b === 'am' && a.endsWith('-0')
              ? button(
                  'failed ' + a,
                  (session?.failedCheck ? '✓ ' : '') + 'Technique changed or extra stiffness',
                  'wide',
                )
              : ''),
        ),
      )
    }
    case 'failed':
      change(
        { type: 'session', field: 'failedCheck', value: !state.block.sessions[a]?.failedCheck },
        a,
      )
      return handle('pain ' + a + ' am')
    case 'score':
      change(
        {
          type: b === 'peak' ? 'slot' : 'session',
          index: +c,
          field: b,
          value: d === 'clear' ? null : +d,
        },
        a,
      )
      close()
      render()
      if (b === 'peak' && +d > 3) $('#ex' + c)?.scrollIntoView({ block: 'start' })
      return
    case 'rest':
      change({ type: 'rest', value: a === 'stop' ? 0 : a === 'add' ? a : index })
      break
    case 'warmDetails':
      return warmView()
    case 'how':
      return show(howSheet(ex, still()))
    case 'warm':
      change({ type: 'warm', value: a })
      if (db.state.timers.warm) warmView()
      else {
        close()
        toast('Warm-up complete')
        signal(state.settings)
      }
      if (a === 'skip' && db.state.timers.warm) signal(state.settings)
      break
    case 'toggle':
      change({ type: 'setting', field: a, value: !state.settings[a] })
      break
    case 'sex':
      change({
        type: 'setting',
        field: 'sex',
        value: state.settings.sex === 'men' ? 'women' : 'men',
      })
      break
    case 'setting':
    case 'max':
      editor = { type: cmd, field: a }
      return show(
        sheet(
          a === 'bw' ? 'Bodyweight' : 'Current max',
          numeric(
            'amount',
            a === 'bw' ? state.settings.bw : state.block.maxes[a],
            a === 'bw' ? 'Weight (kg)' : cap(a) + ' (kg)',
            20,
          ) + button('finish', 'Done', 'wide primary'),
        ),
        'edit',
      )
    case 'finish':
      if (!valid($('#amount'))) return error('Enter a valid value within the allowed range.')
      close()
      break
    case 'date':
      return show(
        sheet(
          'Block start date',
          `<label>Monday of week 1<input id="start" type="date" value="${state.block.start}"></label>` +
            button('saveDate', 'Save date', 'wide primary'),
        ),
      )
    case 'saveDate': {
      const date = $('#start').value
      if (!date || monday(date) !== date) return error('Choose a Monday.')
      change({ type: 'start', value: date })
      close()
      go(todayKey(db.state.block, localDate()))
      tab = 'Settings'
      break
    }
    case 'goal':
      return show(goalSheet(state.milestones.find(m => m.id === a)))
    case 'saveGoal':
      if (!$('#name').value.trim() || !valid($('#amount')))
        return error('Enter a name and a positive target.')
      change({
        type: 'goal',
        field: a,
        value: { name: $('#name').value.trim(), kg: amount(), id: a || 'goal' + Date.now() },
      })
      close()
      break
    case 'remove':
      return confirm(
        'Delete milestone?',
        'This removes the personal goal.',
        'delete ' + a,
        'Delete',
      )
    case 'delete':
      change({ type: 'goal', field: a })
      close()
      break
    case 'roll':
      return show(rollSheet(state.block))
    case 'confirmRoll':
      if (!lifts.every(id => valid($('#' + id)))) return error('Each max must be at least 20 kg.')
      replace(
        rollover(
          state,
          Object.fromEntries(lifts.map(id => [id, $('#' + id).valueAsNumber])),
          localDate(),
        ),
      )
      break
    case 'history':
      archive = state.history[index]
      week = 1
      window.scrollTo(0, 0)
      break
    case 'backHistory':
      archive = null
      break
    case 'signin':
      return show(signInSheet())
    case 'signout':
      if (cloud.pending)
        return confirm(
          'Sign out before syncing?',
          'Your latest changes are only on this device. They stay here after you sign out.',
          'signoutNow',
          'Sign out',
        )
      cloud.signOut()
      break
    case 'signoutNow':
      close()
      cloud.signOut()
      break
    case 'sync':
      cloud.sync()
      break
    case 'conflict': {
      const row = cloud.conflict
      if (!row) break
      const updated = new Date(row.updated_at).toLocaleString()
      return show(conflictSheet(db.state, row.state, updated))
    }
    case 'keep':
      close()
      cloud.resolve(a)
      break
    case 'export':
    case 'share':
      return backup(cmd === 'share')
    case 'import':
      return $('#file').click()
    case 'replace':
      replace(incoming.state)
      incoming = null
      break
    case 'reset':
      return confirm(
        'Reset all data?',
        'This includes every saved block and milestone.',
        'again',
        'Continue',
      )
    case 'again':
      return confirm(
        'Permanently erase all blocks?',
        cloud.email
          ? 'This also erases your cloud log and every signed-in device. It cannot be undone.'
          : 'This cannot be undone.',
        'erase',
        'Erase all data',
      )
    case 'erase':
      replace(fresh(localDate()))
      break
  }
  render()
}

document.addEventListener('click', event => {
  const btn = event.target.closest('[data-act]')
  if (!btn) return
  if (db.state.settings.sound) unlockAudio()
  handle(btn.dataset.act)
})
dialog.addEventListener('submit', async event => {
  event.preventDefault()
  const submit = $('#signin button')
  submit.disabled = true
  $('#error').textContent = ''
  try {
    await cloud.signIn($('#email').value.trim(), $('#password').value)
    if ($('#signin')) close()
  } catch (e) {
    submit.disabled = false
    if ($('#signin')) $('#error').textContent = e.message
  }
})
dialog.addEventListener('cancel', close)
dialog.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.matches('input') && modal === 'edit') handle('finish')
})
// Runs four times a second: fires timer alerts and updates the visible countdowns
// without re-rendering the page.
function refresh() {
  const now = Date.now()
  const result = tick(db.state, now)
  if (result.alerts.length) {
    save(result.state)
    if (modal === 'warm') {
      if (db.state.timers.warm) warmView()
      else close()
    }
    signal(db.state.settings)
    toast(result.alerts.join(' · '))
    if (document.activeElement?.tagName !== 'TEXTAREA') render()
    else $('footer').innerHTML = footer(tab, db.state.timers.rest, true, now)
  }
  const { rest, warm } = db.state.timers
  if (rest && $('[data-rest]')) $('[data-rest]').textContent = clock(seconds(rest, now))
  if (warm) {
    const left = seconds(warm, now)
    document.querySelectorAll('[data-warm]').forEach(el => (el.textContent = clock(left)))
    if ($('.warmring .arc'))
      $('.warmring .arc').style.strokeDashoffset = 100 - (100 * left) / warm.duration
  }
}
window.addEventListener('pagehide', () => db.save())
window.addEventListener('online', cloud.sync)
window.addEventListener('storage', event => {
  if (event.key !== storeKey) return
  db.reload()
  showNewState()
})
document.addEventListener('visibilitychange', () => {
  db.save()
  cloud.sync() // send the last changes when leaving, and fetch new ones when coming back
  refresh()
  const date = localDate()
  if (!document.hidden && date !== lastDate && !dialog.open) {
    lastDate = date
    if (tab === 'Today' && !db.state.timers.rest && !db.state.timers.warm)
      go(todayKey(db.state.block, date))
    render()
  }
})
if (db.warning) $('#warning').textContent = db.warning
if (!db.save()) $('#warning').textContent = unavailable
render()
refresh()
setInterval(refresh, 250)
cloud.sync()
setInterval(() => cloud.pending && !document.hidden && cloud.sync(), 60000)
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => toast('Offline mode unavailable'))
