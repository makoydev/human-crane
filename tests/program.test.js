import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, rollover } from '../js/logic/rollover.js'
import { mainPlan, workout, keys, lastTime } from '../js/logic/program.js'
import { lifts, training, waves } from '../js/logic/data.js'
import { roundTo2p5, backOff, painCut } from '../js/logic/rounding.js'
import { update } from '../js/logic/actions.js'
import { rampUp } from '../js/logic/plates.js'
import { today } from '../js/ui/workout.js'

const date = '2026-12-14'
const start = () => fresh(date)
const act = (s, key, action) => update(s, key, { index: 0, i: 0, ...action }, 0, date)

test('all main-lift rows including printed back-offs, reps and effort', () => {
  const table = [
    [5, 7, 85, 77.5, 142.5, 127.5, 147.5, 132.5],
    [4, 7.5, 90, 80, 150, 135, 155, 140],
    [3, 8, 95, 85, 157.5, 142.5, 162.5, 147.5],
    [3, 6, 85, 77.5, 142.5, 127.5, 145, 130],
    [5, 7.5, 87.5, 80, 150, 135, 152.5, 137.5],
    [4, 8, 92.5, 82.5, 157.5, 142.5, 160, 145],
    [3, 8.5, 97.5, 87.5, 165, 147.5, 170, 152.5],
    [1, '9–9.5', [112.5, 115], null, [187.5, 192.5], null, [190, 195], null],
  ]
  assert.deepEqual(waves, [
    'First wave',
    'Build',
    'Peak triple',
    'Deload',
    'Second wave',
    'Build',
    'Peak triple',
    'Taper and test',
  ])
  table.forEach(([rep, target, ...loads], r) =>
    lifts.forEach((id, i) => {
      const p = mainPlan(start().block, id, r + 1)
      assert.deepEqual(
        [p.range[0], p.target, p.testRange, p.back],
        [rep, target, r === 7 ? loads[2 * i] : undefined, loads[2 * i + 1]],
      )
      assert.equal(p.weight, r === 7 ? loads[2 * i][0] : loads[2 * i])
      assert.equal(p.count, r === 7 ? 1 : r === 3 ? 2 : i === 0 || (i === 1 && r > 0) ? 4 : 3)
    }),
  )
})

test('half steps and grinder relief round ties upward', () => {
  assert.equal(roundTo2p5(78.75 - 1e-12), 80)
  assert.equal(roundTo2p5(146.25), 147.5)
  assert.equal(roundTo2p5(78.74), 77.5)
  assert.equal(backOff(87.5), 80)
  assert.equal(backOff(162.5), 147.5)
  assert.equal(backOff(90), 80)
  assert.equal(backOff(90, true), 80)
  assert.equal(backOff(100, true), 87.5)
  assert.equal(painCut(25, false), 23)
  assert.equal(painCut(25, true), 22.5)
})
test('week 4 and 8 reduce all 15 slots, including an on-time bench', () => {
  let s = start()
  for (let r = 1; r <= 8; r++) {
    const items = training.flatMap(day => workout(s.block, r + '-' + day).items)
    assert.equal(items.length, 15)
    if (r === 4 || r === 8) {
      const accessories = items.filter(ex => !ex.main)
      assert.deepEqual(
        accessories.map(ex => ex.range[0]),
        [8, 15, 12, 10, 8, 10, 5, 10, 12, 5, 8, 8],
      )
      assert.ok(accessories.every(ex => ex.easy && ex.count === 2 && ex.target === 'Easy'))
      for (const ex of items.filter(ex => ex.main)) {
        assert.deepEqual(
          ex.sets.map(x => x.reps),
          r === 4 ? [3, 5] : [1],
        )
        assert.equal(ex.target, r === 4 ? 6 : '9–9.5')
      }
    }
    s = act(s, r + '-0', { type: 'check' })
  }
  assert.equal(keys(s.block).length, 40)
})

test('manual edits, top weight changes, grinder relief, completed work and undo cut', () => {
  let s = start()
  const key = '1-0',
    edit = (i, value) => (s = act(s, key, { type: 'edit', field: 'kg', i, value }))
  const weights = () => workout(s.block, key).items[0].sets.map(set => set.kg)
  edit(1, 72.5)
  assert.deepEqual(weights(), [85, 72.5, 77.5, 77.5])
  edit(0, 100)
  assert.deepEqual(weights(), [100, 90, 90, 90])
  s = act(s, key, { type: 'check' })
  s = act(s, key, { type: 'slot', field: 'relief', value: true })
  assert.deepEqual(weights(), [100, 87.5, 87.5, 87.5])
  s = act(s, key, { type: 'slot', field: 'relief', value: false })
  edit(1, 85)
  s = act(s, key, { type: 'cut' })
  assert.deepEqual(weights(), [100, 77.5, 80, 80])
  s = act(s, key, { type: 'cut' })
  assert.deepEqual(weights(), [100, 85, 90, 90])
})
test('RDL fatigue and reversible Saturday mini-taper', () => {
  for (const r of [3, 7]) {
    const key = r + '-5'
    let s = start()
    const sets = () => workout(s.block, key).items.map(x => x.count)
    assert.deepEqual(sets(), [4, 3, 3])
    s = act(s, key, { type: 'session', field: 'tired', value: true })
    assert.deepEqual(sets(), [4, 2, 3])
    if (r === 7) {
      s = act(s, key, { type: 'session', field: 'taper', value: true })
      assert.deepEqual(sets(), [2, 2, 2])
      assert.ok(workout(s.block, key).items.every(x => x.easy))
      s = act(s, key, { type: 'session', field: 'taper', value: false })
      assert.deepEqual(sets(), [4, 2, 3])
    }
  }
})
test('accessories carry last logged loads and suggest increases only after meeting targets', () => {
  let s = start()
  assert.deepEqual(
    workout(s.block, '1-5').items.map(ex => ex.weight),
    [115, 110, 28],
  )
  const key = '1-0'
  s = act(s, key, { type: 'edit', field: 'kg', index: 1, value: 55 })
  for (let i = 0; i < 4; i++) {
    s = act(s, key, { type: 'edit', field: 'reps', index: 1, i, value: 10 })
    s = act(s, key, { type: 'check', index: 1, i })
  }
  s = act(s, key, { type: 'slot', field: 'rpe', index: 1, value: 8 })
  assert.equal(workout(s.block, key).items[1].increase, true)
  assert.deepEqual(
    workout(s.block, '2-0').items[1].sets.map(x => x.kg),
    [55, 55, 55, 55],
  )
  s = act(s, key, { type: 'slot', field: 'peak', index: 1, value: 4 })
  assert.equal(workout(s.block, key).items[1].increase, false)
  assert.equal(workout(s.block, key).items[0].gate, true)
})

test('pain trigger replaces work in place, preserves completed sets and cuts the remainder', () => {
  let s = start()
  const key = '1-0'
  s = act(s, key, { type: 'check' })
  s = act(s, key, { type: 'slot', field: 'peak', value: 5 })
  assert.equal(workout(s.block, key).items[0].count, 3)
  s = act(s, key, { type: 'cut' })
  assert.deepEqual(
    workout(s.block, key).items[0].sets.map(x => x.kg),
    [85, 70, 70],
  )
  s = act(s, key, { type: 'slot', field: 'peak', value: 7 })
  s = act(s, key, { type: 'swap' })
  const w = workout(s.block, key)
  assert.equal(w.items.length, 3)
  assert.equal(w.items[0].db, true)
  assert.equal(w.items[0].sets[0].done, true)
  assert.equal(w.items[0].sets[1].kg, null)
  s = act(s, key, { type: 'slot', field: 'skip', value: true })
  assert.equal(workout(s.block, key).items[0].complete, true)
})
test('multi-digit edits flow through to untouched accessory sets only', () => {
  let s = start()
  for (const value of [3, 32, 32.5])
    s = act(s, '1-0', { type: 'edit', index: 1, field: 'kg', value })
  assert.deepEqual(
    workout(s.block, '1-0').items[1].sets.map(x => x.kg),
    [32.5, 32.5, 32.5, 32.5],
  )
})
test('a live gate never offers a fourth set even after an out-of-order check', () => {
  const key = '1-0'
  let s = act(start(), key, { type: 'check', i: 3 })
  s = act(s, key, { type: 'slot', field: 'peak', value: 5 })
  const visible = workout(s.block, key).items[0].sets.filter(set => !set.omitted)
  assert.equal(visible.length, 3)
  assert.equal(visible.filter(set => set.done).length, 1)
})
test('gate does not silently prescribe an unlogged heavy weight, undo restores the prior mode', () => {
  const key = '1-0'
  let s = act(start(), key, { type: 'edit', field: 'kg', value: 100 })
  s = act(s, key, { type: 'slot', field: 'peak', value: 4 })
  assert.equal(workout(s.block, key).items[0].sets[0].kg, null)
  s = act(s, key, { type: 'cut' })
  assert.deepEqual(
    workout(s.block, key).items[0].sets.map(x => x.kg),
    [90, 80, 80],
  )
  s = act(s, key, { type: 'cut' })
  assert.equal(workout(s.block, key).items[0].sets[0].kg, null)
  s = act(s, key, { type: 'slot', field: 'peak', value: 2 })
  assert.equal(workout(s.block, key).items[0].sets[0].kg, 100)
})
test('new squat-day accessories never take over sets logged for the old ones', () => {
  const key = '1-1'
  const ids = s => workout(s.block, key).items.map(ex => ex.id)
  let s = act(start(), key, { type: 'check' })
  assert.deepEqual(ids(s), ['squat', 'lateral', 'biceps'])
  // The same three slots as before, so other app versions can still read a synced log.
  assert.equal(s.block.sessions[key].slots.length, 3)

  // Logged before the change: a leg press set, and a leg curl weight that was never lifted.
  const old = structuredClone(s)
  old.block.sessions[key].slots[1].sets = [{ kg: 120, reps: 10, done: true }]
  old.block.sessions[key].slots[2].sets = [{ kg: 40 }]
  assert.deepEqual(ids(old), ['squat', 'leg', 'biceps'])
  const [, leg, biceps] = workout(old.block, key).items
  assert.deepEqual([leg.sets[0].kg, leg.complete, biceps.sets[0].kg], [120, true, null])
  assert.equal(workout(old.block, '2-1').items[1].weight, null)
  const edited = act(old, key, { type: 'slot', index: 1, field: 'rpe', value: 8 })
  assert.deepEqual(ids(edited), ['squat', 'leg', 'biceps'])

  s = act(old, key, { type: 'edit', index: 2, field: 'kg', value: 30 })
  s = act(s, key, { type: 'check', index: 2 })
  assert.deepEqual(ids(s), ['squat', 'leg', 'biceps'])
  assert.equal(workout(s.block, '2-1').items[2].weight, 30)

  // Cable crunches filled the slot for a while, and were logged with their id.
  const abs = structuredClone(old)
  abs.block.sessions[key].slots[2] = { id: 'crunch', sets: [{ kg: 45, reps: 12, done: true }] }
  assert.deepEqual(ids(abs), ['squat', 'leg', 'crunch'])
  assert.equal(workout(abs.block, '2-1').items[2].id, 'biceps')
  assert.equal(workout(abs.block, '2-1').items[2].weight, null)
  const typed = structuredClone(abs)
  typed.block.sessions[key].slots[2].sets[0].done = false
  assert.equal(workout(typed.block, key).items[2].sets[0].kg, null)
})

test('ramp-up sets climb to just under the first working set', () => {
  const list = (kg, options) => rampUp(kg, options).map(set => set.kg + 'x' + set.reps)
  assert.deepEqual(list(142.5), ['20x8', '55x5', '85x3', '105x2', '130x1'])
  assert.deepEqual(list(147.5, { fromFloor: true }), ['60x5', '90x3', '110x2', '135x1'])
  assert.deepEqual(list(190, { fromFloor: true, test: true }), [
    '75x5',
    '105x3',
    '135x2',
    '150x1',
    '170x1',
  ])
  assert.deepEqual(list(20), [])
  for (let kg = 20; kg <= 300; kg += 2.5)
    for (const options of [{}, { fromFloor: true }, { test: true }]) {
      const loads = rampUp(kg, options).map(set => set.kg)
      assert.ok(loads.every((load, i) => load < kg && load > (loads[i - 1] ?? 0)))
    }
})

test('ramp-up sets show for the first barbell lift until it is started or hurts', () => {
  const shown = (s, key) =>
    today(s, key, new Set([0, 1, 2]), date, 0).match(/Ramp-up to [\d.]+ kg/g) ?? []
  const s = start()
  assert.deepEqual(shown(s, '1-3'), ['Ramp-up to 147.5 kg'])
  assert.deepEqual(shown(s, '1-5'), ['Ramp-up to 115 kg'])
  const lighter = act(s, '1-3', { type: 'edit', field: 'kg', value: 140 })
  assert.deepEqual(shown(lighter, '1-3'), ['Ramp-up to 140 kg'])
  assert.deepEqual(shown(act(s, '1-3', { type: 'check' }), '1-3'), [])
  assert.deepEqual(shown(act(s, '1-0', { type: 'slot', field: 'peak', value: 4 }), '1-0'), [])
  assert.deepEqual(
    shown(act(s, '1-0', { type: 'session', field: 'manual', value: true }), '1-0'),
    [],
  )
})

test('last time shows the latest earlier log of the same exercise', () => {
  const view = (s, key) => today(s, key, new Set([0, 1, 2]), date, 0)
  const last = (s, key, index = 0) => lastTime(s, key, workout(s.block, key).items[index])
  let s = start()
  assert.equal(last(s, '2-3'), undefined)
  assert.doesNotMatch(view(s, '2-3'), /Last time/)

  for (const i of [0, 1, 2]) s = act(s, '1-3', { type: 'check', i })
  s = act(s, '1-3', { type: 'slot', field: 'rpe', value: 7 })
  // The session itself has no earlier log; week 3 skips the empty week 2.
  assert.equal(last(s, '1-3'), undefined)
  assert.deepEqual(
    last(s, '3-3').sets.map(set => [set.kg, set.reps]),
    [
      [147.5, 5],
      [132.5, 5],
      [132.5, 5],
    ],
  )
  const html = view(s, '3-3')
  assert.match(html, /Last time · Dec 14 · Top RPE 7/)
  assert.match(html, /<b>147.5<\/b> × 5<span>\/<\/span><b>132.5<\/b> × 5, 5/)

  // A new block looks back into the archived one, but its own logs come first.
  s = rollover(s, s.block.maxes, date)
  assert.equal(last(s, '1-3').sets[0].kg, 147.5)
  s = act(s, '1-3', { type: 'edit', field: 'kg', value: 150 })
  s = act(s, '1-3', { type: 'check' })
  assert.equal(last(s, '2-3').sets[0].kg, 150)
  assert.equal(last(s, '1-3').sets[0].kg, 147.5)
})

test('last time ignores swapped lifts and exercises that used to fill the slot', () => {
  const last = (s, key, index) => lastTime(s, key, workout(s.block, key).items[index])
  let s = start()
  s.block.sessions['1-1'] = {
    slots: [
      { sets: [{ kg: 60, reps: 5, done: true }], swap: true },
      { sets: [{ kg: 200, reps: 12, done: true }] },
      { sets: [] },
    ],
  }
  assert.equal(last(s, '2-1', 0), undefined)
  assert.equal(last(s, '2-1', 1), undefined)
})
