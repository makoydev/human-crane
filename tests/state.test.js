import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, defaults, rollover } from '../js/logic/rollover.js'
import { migrate, exportJSON, importJSON } from '../js/logic/backup.js'
import { update, rewards } from '../js/logic/actions.js'
import { scores, points, e1rm, recordTotal } from '../js/logic/scores.js'
import { moveSheet } from '../js/ui/sheets.js'
import { today } from '../js/ui/workout.js'
import { program } from '../js/ui/views.js'
import { plates } from '../js/logic/plates.js'
import { dateFor, todayKey, canRoll, pending } from '../js/logic/calendar.js'
import { tick, seconds } from '../js/logic/timers.js'
import { workout } from '../js/logic/program.js'
import { plans, maxes, guidePlans } from '../js/logic/data.js'
import { load, backupKey, key } from '../js/store.js'

const date = '2026-12-19'
const start = () => fresh(date)
const act = (s, key, action, now = 0) => update(s, key, { index: 0, i: 0, ...action }, now, date)
test('per-side greedy loading, closest remainder, bare bar and below', () => {
  assert.deepEqual(plates(187.5), { side: [25, 25, 25, 5, 2.5, 1.25], load: 187.5, remainder: 0 })
  assert.deepEqual(plates(115).side, [25, 20, 2.5])
  assert.deepEqual(plates(21.25), { load: 22.5, side: [1.25], remainder: -1.25 })
  assert.deepEqual(plates(81), { load: 80, side: [25, 5], remainder: 1 })
  assert.deepEqual(plates(20), { load: 20, side: [], remainder: 0 })
  assert.deepEqual(plates(15), { load: 20, side: [], remainder: -5 })
})
test('Brzycki with RIR and both clamps, sex-specific scoring and record', () => {
  assert.equal(e1rm(180, 1, 10), 180)
  assert.equal(e1rm(100, 5, 8), 120)
  assert.equal(e1rm(100, 0, 10), 100)
  assert.equal(e1rm(100, 25, 6), 144)
  assert.equal(recordTotal, 928.5)
  const { total } = scores(start().block)
  assert.equal(total, 482.5)
  for (const [sex, dots, gl] of [
    ['men', 331.655, 67.598],
    ['women', 451.522, 92.101],
  ]) {
    const p = points(470, 77, sex)
    assert.ok(Math.abs(p.dots - dots) < 0.001 && Math.abs(p.gl - gl) < 0.001)
  }
})
test('single PR, latest estimate, block total and celebration only once', () => {
  let s = act(start(), '8-1', { type: 'edit', field: 'kg', value: 215 })
  const after = act(s, '8-1', { type: 'check' })
  const win = rewards(s, after, '8-1')
  assert.deepEqual(win.messages, ['New squat PR · 215 kg!', '500 kg reached!'])
  s = act(win.state, '8-1', { type: 'slot', field: 'rpe', value: 9 })
  const { total, results } = scores(s.block)
  assert.equal(results.squat.tested, 215)
  assert.equal(results.squat.latest, e1rm(215, 1, 9))
  assert.equal(total, 300 + results.squat.latest)
  assert.deepEqual(rewards(win.state, s, '8-1').messages, [])
})
test('rollover scales from original maxes, carries starter loads, archives and clears gate', () => {
  let s = act(start(), '1-0', { type: 'session', field: 'manual', value: true })
  s = act(s, '8-1', { type: 'check' })
  s = act(s, '8-5', { type: 'edit', field: 'kg', value: 120 })
  s = act(s, '8-5', { type: 'check' })
  s = act(s, '2-3', { type: 'check' })
  s = act(s, '2-3', { type: 'slot', field: 'rpe', value: 8 })
  assert.deepEqual(defaults(s.block), { bench: 110, squat: 187.5, deadlift: 190 })
  const r = rollover(s, { bench: 120, squat: 190, deadlift: 200 }, '2027-02-08')
  assert.equal(r.block.number, 2)
  assert.equal(r.block.weeks, 8)
  assert.equal(r.block.start, '2027-02-08')
  assert.equal(r.block.starts.high, 120)
  assert.equal(r.block.plans.bench[0], 92.5)
  assert.deepEqual(r.block.plans.bench[7], [122.5, 125.0])
  assert.deepEqual(r.block.plans.squat[7], [195, 200])
  assert.equal(r.block.plans.deadlift[6], 180)
  assert.deepEqual(r.history, [s.block])
  assert.equal(workout(r.block, '1-0').info.mode, 'row')
  assert.deepEqual(r.timers, {})
  assert.deepEqual(importJSON(exportJSON(r, date)).state, r)
})
test('a block starts next Monday; calendar picks today, tracks next morning and unlocks rollover after week 8', () => {
  assert.equal(start().block.start, '2026-12-21')
  assert.equal(fresh('2026-12-21').block.start, '2026-12-21')
  assert.equal(todayKey(start().block, date), '1-0')
  let s = act(start(), '1-0', { type: 'start', value: '2026-12-14' })
  s = act(s, '1-5', { type: 'check' })
  assert.equal(todayKey(s.block, date), '1-5')
  assert.equal(dateFor(s.block, '2-0'), '2026-12-21')
  assert.equal(canRoll(s.block, date), false)
  assert.equal(canRoll(s.block, '2027-02-08'), true)
  assert.deepEqual(pending(s.block, date), [])
  assert.deepEqual(pending(s.block, '2026-12-20'), ['1-5'])
})
test('JSON round trip includes timers, sessions and summary, rejects bad nested state', () => {
  let s = act(start(), '1-0', { type: 'check' })
  s = act(s, '1-0', { type: 'warm', value: 'start' })
  const result = importJSON(exportJSON(s, date))
  assert.deepEqual(result.state, s)
  assert.match(result.summary, /Block 1, 1 session logged, exported 2026-12-19/)
  for (const bad of [
    'no',
    '{}',
    'null',
    exportJSON({ ...s, schemaVersion: 5 }, date),
    exportJSON({ ...s, history: [{}] }, date),
  ])
    assert.throws(() => importJSON(bad))
  s.block.sessions['1-0'].slots[0].sets[0].kg = '85'
  assert.throws(() => importJSON(exportJSON(s, date)))
})
test('migration, missing state and preservation of unreadable raw storage', () => {
  const s = start()
  assert.throws(() => migrate({ ...s, schemaVersion: 0 }), /Unsupported/)
  const data = new Map()
  const fake = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  assert.deepEqual(load(fake, date).state, s)
  for (const raw of ['{', '', '{"schemaVersion":1}', 'null']) {
    data.set(key, raw)
    assert.deepEqual(load(fake, date).state, s)
    assert.equal(data.get(backupKey), raw)
  }
  assert.equal(load(undefined, date).locked, true)
})
test('timers resume through reload, skip, pause and elapsed background time', () => {
  let s = act(start(), '1-1', { type: 'warm', value: 'start' })
  s = act(s, '1-1', { type: 'check' })
  s = importJSON(exportJSON(s, date)).state
  assert.equal(seconds(s.timers.rest, 10000), 170)
  s = act(s, '1-1', { type: 'warm', value: 'pause' }, 10000)
  assert.equal(seconds(s.timers.warm, 80000), 30)
  s = act(s, '1-1', { type: 'warm', value: 'resume' }, 80000)
  s = tick(s, 111000).state
  assert.equal(s.timers.warm.step, 1)
  assert.equal(seconds(s.timers.warm, 111000), 39)
  s = act(s, '1-1', { type: 'warm', value: 'skip' }, 113000)
  assert.equal(s.timers.warm.step, 2)
  s = tick(s, 250000).state
  assert.deepEqual(s.timers, {})
  assert.equal(s.block.sessions['1-1'].warmDone, true)
})
test('a saved block on the guide loads moves to the new ones and keeps its log', () => {
  const old = start()
  Object.assign(old.block.plans, structuredClone(guidePlans))
  Object.assign(old.block.maxes, { squat: 180, deadlift: 180 })
  let s = act(old, '1-0', { type: 'edit', field: 'kg', value: 90 })
  s = act(s, '1-0', { type: 'check' })
  s = act(s, '1-0', { type: 'slot', field: 'rpe', value: 9 })
  s = act(s, '1-0', { type: 'slot', field: 'peak', value: 2 })
  const sessions = structuredClone(s.block.sessions)
  const moved = migrate(structuredClone(s)).block
  assert.deepEqual([moved.plans, moved.maxes, moved.sessions], [plans, maxes, sessions])
  assert.equal(workout(moved, '1-3').items[0].weight, 147.5)
  assert.equal(workout(moved, '2-0').items[0].weight, 90)
  const custom = structuredClone(s)
  custom.block.plans.deadlift[0] = 150
  assert.equal(migrate(custom).block.plans.deadlift[0], 150)
  assert.equal(custom.block.maxes.deadlift, 180)
})
test('a week can be pushed back a day, rearranged and put back, and only that week changes', () => {
  const monday = '2026-12-21'
  const dates = s => ['1-0', '1-1', '1-3', '1-4', '1-5'].map(k => +dateFor(s.block, k).slice(-2))
  const s = act(act(start(), '1-0', { type: 'check' }), '1-0', { type: 'start', value: monday })
  assert.deepEqual(dates(s), [21, 22, 24, 25, 26])

  const pushed = act(s, '1-1', { type: 'push' })
  assert.deepEqual(dates(pushed), [21, 23, 25, 26, 27])
  assert.equal(todayKey(pushed.block, '2026-12-22'), '1-6')
  assert.equal(todayKey(pushed.block, '2026-12-23'), '1-1')
  assert.equal(todayKey(pushed.block, '2026-12-29'), '2-1')
  assert.deepEqual(pushed.block.sessions, s.block.sessions)
  assert.deepEqual(importJSON(exportJSON(pushed, date)).state, pushed)
  // Thursday's rest is used next, then nothing is left to push into.
  const twice = act(pushed, '1-1', { type: 'push' })
  assert.deepEqual(dates(twice), [21, 24, 25, 26, 27])
  assert.deepEqual(dates(act(twice, '1-1', { type: 'push' })), dates(twice))

  // Onto a rest day, then onto another session, which takes its place.
  const moved = act(s, '1-1', { type: 'move', value: 2 })
  assert.deepEqual(dates(moved), [21, 23, 24, 25, 26])
  assert.deepEqual(dates(act(moved, '1-1', { type: 'move', value: 4 })), [21, 25, 24, 23, 26])
  assert.deepEqual(dates(act(moved, '1-1', { type: 'unmove' })), dates(s))

  const bad = structuredClone(moved)
  bad.block.order[1] = [0, 0, 1, 2, 3, 4, 5]
  assert.throws(() => migrate(bad))
})
test('the day sheet offers a push and swaps, and keeps logged days in place', () => {
  let s = act(start(), '1-0', { type: 'check' })
  const html = key => moveSheet(s.block, workout(s.block, key))
  assert.match(html('1-1'), /Rest on Tuesday and push the week back/)
  assert.doesNotMatch(html('1-1'), /data-act="move 0"|data-act="unmove"/)
  assert.match(html('1-1'), /data-act="move 2"/)
  s = act(s, '1-4', { type: 'check' })
  assert.doesNotMatch(html('1-1'), /data-act="push"/)
  s = act(s, '1-1', { type: 'move', value: 2 })
  assert.match(html('1-1'), /now on Wednesday[^]*data-act="unmove"/)
  const page = today(s, '1-1', new Set([0]), date, 0)
  assert.match(page, /Wednesday, Dec 23/)
  assert.match(page, /Tuesday Dec 22, rest day/)
  assert.match(program(s.block, 1), /Wednesday · Heavy low-bar squat/)
})
