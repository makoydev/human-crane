import test from 'node:test'
import assert from 'node:assert/strict'
import { deriveBenchTimeline, timeline } from '../js/logic/gate.js'
import { suggest, effort } from '../js/logic/progression.js'
import { plans } from '../js/logic/data.js'
import { fresh } from '../js/logic/rollover.js'
import { workout } from '../js/logic/program.js'
import { update } from '../js/logic/actions.js'

function monday({ kg = 77.5, rpe = 7, peak = 0, decision, ...fields } = {}) {
  return {
    before: 1,
    am: 1,
    slots: [
      { sets: [{ done: true, kg, reps: 5 }], peak, rpe, decision },
      { sets: [] },
      { sets: [] },
    ],
    ...fields,
  }
}
const rows = arr => deriveBenchTimeline(arr).map(x => (x.mode === 'gate' ? 'G' + x.clean : x.row))
const gate = monday({ manual: true })
const clean = monday()
const flare = monday({ peak: 5 })
test('A. manual gate passes twice, then rows 1 to 6', () => {
  assert.deepEqual(rows([gate, ...Array(7).fill(clean)]), ['G1', 'G2', 1, 2, 3, 4, 5, 6])
})
test('B. pain switches live and resumes last tolerated row after two passes', () => {
  assert.deepEqual(rows([clean, clean, flare, clean, clean, clean, clean, clean]), [
    1,
    2,
    'G0',
    'G1',
    'G2',
    2,
    3,
    4,
  ])
})
test('C. failed check resets clean count, pending AM or absence does not', () => {
  assert.deepEqual(rows([gate, {}, monday({ am: null }), flare, clean]), [
    'G1',
    'G1',
    'G1',
    'G0',
    'G1',
  ])
})
test('D. elevated morning activates gate next Monday, provisionally fine otherwise', () => {
  const result = deriveBenchTimeline([monday({ am: 2 }), {}])
  assert.equal(result[1].mode, 'gate')
  assert.equal(result[1].row, 1)
  assert.deepEqual(rows([monday({ am: null }), {}, clean, clean]), [1, 2, 2, 3])
})
test('E. other 14 slots follow calendar, including Friday and both main lifts', () => {
  const { block } = fresh('2026-01-01')
  const before = [1, 3, 4, 5].map(d => workout(block, '4-' + d).items)
  block.sessions = { '1-0': gate, '2-0': clean, '3-0': clean }
  assert.deepEqual(
    [1, 3, 4, 5].map(d => workout(block, '4-' + d).items),
    before,
  )
  assert.deepEqual(
    workout(block, '4-0').items.map(ex => ex.count),
    [4, 2, 2],
  )
  assert.equal(workout(block, '4-0').items[0].row, 2)
})
test('F. editing an older score recomputes the timeline, including offsets', () => {
  const { block } = fresh('2026-01-01')
  block.sessions = { '1-0': monday({ rpe: 8 }), '2-0': clean, '3-0': clean }
  assert.equal(workout(block, '2-0').items[0].weight, 77.5)
  assert.equal(timeline(block)[3].row, 4)
  block.sessions['1-0'].before = 4
  assert.equal(timeline(block)[3].row, 1)
  assert.equal(workout(block, '4-0').items[0].weight, 77.5)
})
test('catch-up adds a Monday slot only, never compresses or skips a bench row', () => {
  let s = fresh('2026-01-01')
  for (let w = 1; w <= 8; w++) s.block.sessions[w + '-0'] = w === 1 ? gate : clean
  s = update(s, '8-0', { type: 'extra' })
  assert.equal(workout(s.block, '9-0').items.length, 1)
  assert.equal(workout(s.block, '9-0').items[0].row, 7)
  assert.equal(workout(s.block, '9-1').items.length, 0)
})
test('high effort holds 1→2, 2→3, 3→7, 5→6, 6→7 and shifts intervening rows', () => {
  for (const [row, target, kg] of [
    [1, 2, 77.5],
    [2, 3, 82.5],
    [3, 7, 87.5],
    [5, 6, 80],
    [6, 7, 85],
  ]) {
    const history = [{ row, session: monday({ kg, rpe: 9.5 }) }]
    const next = suggest(plans.bench, target, history)
    assert.equal(next.weight, kg)
    assert.match(next.held, /felt RPE/)
    if (row === 3)
      assert.deepEqual(
        [4, 5, 6].map(x => suggest(plans.bench, x, history).weight),
        [75, 77.5, 82.5],
      )
  }
  assert.equal(effort(1, monday({ rpe: 7.5 })), undefined)
  assert.equal(effort(7, monday({ rpe: 10 })), undefined)
})
test('easy only on accept with low pain, rows 4/8 are inert and deload capped', () => {
  const next = (row, details) =>
    suggest(plans.bench, row, [{ row: 1, session: monday({ rpe: 6, ...details }) }]).weight
  assert.equal(next(2, {}), 82.5)
  assert.equal(next(2, { decision: 'dismiss' }), 82.5)
  assert.equal(next(2, { decision: 'accept', peak: 4 }), 82.5)
  assert.equal(next(2, { decision: 'accept', peak: 3 }), 85)
  assert.equal(next(4, { decision: 'accept' }), 77.5)
  assert.equal(next(8, { decision: 'accept' }), 102.5)
  for (const row of [4, 8])
    for (const rpe of [5, 10]) assert.equal(effort(row, monday({ rpe })), undefined)
})
test('a gate Monday needs a recorded baseline to count as clean', () => {
  assert.deepEqual(rows([monday({ manual: true, before: null, am: 0 }), clean, clean]), [
    'G0',
    'G1',
    'G2',
  ])
})
test('accepted offsets accumulate on independent rows and ignore both gate RPEs', () => {
  const { block } = fresh('2026-01-01')
  block.sessions = {
    '1-0': monday({ manual: true, rpe: 6, decision: 'accept' }),
    '2-0': monday({ rpe: 9 }),
    '3-0': monday({ rpe: 6, decision: 'accept' }),
    '4-0': monday({ rpe: 6.5, decision: 'accept' }),
  }
  assert.equal(workout(block, '3-0').items[0].weight, 77.5)
  assert.equal(workout(block, '4-0').items[0].weight, 85)
  assert.equal(workout(block, '5-0').items[0].weight, 92.5)
})
