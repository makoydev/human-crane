import test from 'node:test'
import assert from 'node:assert/strict'
import { schedule, warmup } from '../js/logic/data.js'
import { substitute, workout } from '../js/logic/program.js'
import { demos, warmupDemos, demoId } from '../js/logic/demos.js'
import { animation, solve, mix, length } from '../js/logic/figure.js'
import { fresh } from '../js/logic/rollover.js'
import { update } from '../js/logic/actions.js'
import { howSheet, warmSheet } from '../js/ui/sheets.js'
import { today } from '../js/ui/workout.js'

const exercises = Object.values(schedule).flat()
const all = [...Object.entries(demos), ...warmupDemos.map((demo, i) => ['warm-up ' + i, demo])]
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

test('every exercise, substitute and warm-up step has a demo', () => {
  for (const { id } of exercises) {
    assert.ok(demos[id]?.steps.length, id)
    assert.ok(demos[id].note, id)
    if (substitute(id)) assert.ok(demos[demoId(id, true)], id + ' substitute')
  }
  assert.equal(demoId('squat', true), 'easyHigh')
  assert.equal(demoId('bench', true), 'incline')
  assert.equal(demoId('bench', false), 'bench')
  assert.equal(warmupDemos.length, warmup.length)
  for (const demo of warmupDemos) assert.ok(demo.search)
})

test('every demo animates between paths of the same shape', () => {
  const shape = d => d.replace(/-?\d+(\.\d+)?/g, '#')
  for (const [id, demo] of all) {
    const { layers, keyTimes, duration, turn } = animation(demo)
    const frames = layers[0].values.length
    assert.equal(keyTimes.length, frames, id)
    assert.equal(keyTimes[0], 0, id)
    assert.ok(turn < frames, id)
    if (demo.poses.length > 1) {
      assert.equal(keyTimes.at(-1), 1, id)
      assert.ok(duration >= 1.5 && duration <= 8, id + ' lasts ' + duration)
      assert.ok(
        layers.some(({ values }) => values.some(d => d !== values[0])),
        id + ' moves',
      )
    }
    for (let i = 1; i < frames; i++) assert.ok(keyTimes[i] >= keyTimes[i - 1], id)
    for (const { kind, values } of layers) {
      assert.equal(values.length, frames, id)
      for (const d of values) {
        assert.doesNotMatch(d, /NaN|undefined|Infinity/, id + ' ' + kind)
        assert.equal(shape(d), shape(values[0]), id + ' ' + kind)
      }
    }
  }
})

test('limbs keep their length and never snap between frames', () => {
  for (const [id, demo] of all) {
    if (demo.draw) continue
    for (let i = 1; i < demo.poses.length; i++) {
      let before
      for (let step = 0; step <= 20; step++) {
        const pose = mix(demo.poses[i - 1], demo.poses[i], step / 20)
        const joints = solve(pose)
        const where = `${id} at ${step}/20`
        // A limb reaching slightly past its length is drawn straight; allow a little stretch.
        assert.ok(Math.abs(distance(joints.hip, joints.knee) - length.thigh) < 1.2, where)
        assert.ok(Math.abs(distance(joints.knee, joints.ankle) - length.shin) < 1.2, where)
        if (!pose.press && !pose.straightArm && pose.bar == null) {
          assert.ok(Math.abs(distance(joints.neck, joints.elbow) - length.upper) < 1.2, where)
          assert.ok(Math.abs(distance(joints.elbow, joints.hand) - length.fore) < 1.2, where)
        }
        for (const joint of ['knee', 'elbow', 'hand', 'ankle', 'head']) {
          if (before) assert.ok(distance(before[joint], joints[joint]) < 9, where + ' ' + joint)
        }
        before = joints
      }
    }
  }
})

test('nothing drawn between key frames looks shorter than it is', () => {
  // The browser moves every point in a straight line from one key frame to the next.
  const points = d =>
    d.match(/-?\d+(\.\d+)? -?\d+(\.\d+)?/g).map(pair => pair.split(' ').map(Number))
  const lengths = list => list.slice(1).map((point, i) => distance(point, list[i]))
  for (const [id, demo] of all) {
    const { layers } = animation(demo)
    for (const { kind, values } of layers) {
      if (kind !== 'body' && kind !== 'far') continue
      for (let i = 1; i < values.length; i++) {
        const [from, to] = [points(values[i - 1]), points(values[i])]
        const between = from.map(([x, y], j) => [(x + to[j][0]) / 2, (y + to[j][1]) / 2])
        const expected = lengths(from).map((length, j) => (length + lengths(to)[j]) / 2)
        lengths(between).forEach((length, j) => {
          const where = `${id} ${kind} part ${j} between frames ${i - 1} and ${i}`
          assert.ok(length > expected[j] * 0.96 - 0.3, `${where}: ${length} vs ${expected[j]}`)
        })
      }
    }
  }
})

test('the how-to sheet shows the movement on screen, with steps and a video link', () => {
  const date = '2026-12-19'
  let state = fresh(date)
  for (const key of ['1-0', '1-1', '1-3', '1-4', '1-5']) {
    for (const ex of workout(state.block, key).items) {
      const html = howSheet(ex, false)
      assert.match(html, /<animate /, ex.id)
      assert.match(html, /<ol class="steps"><li>/, ex.id)
      assert.match(html, /href="https:\/\/www\.youtube\.com\/results\?search_query=[^"&]+"/)
      assert.match(html, /rel="noopener noreferrer"/)
      assert.doesNotMatch(html, /undefined|NaN/, ex.id)
      assert.doesNotMatch(howSheet(ex, true), /<animate /, ex.id + ' still')
    }
  }
  const plain = howSheet(workout(state.block, '1-0').items[0], false)
  assert.match(plain, /Paused%20barbell%20bench%20press/)
  state = update(state, '1-0', { type: 'swap', index: 0 }, 0, date)
  const swapped = howSheet(workout(state.block, '1-0').items[0], false)
  assert.match(swapped, /Incline%20dumbbell%20press/)
  assert.match(swapped, /Bench at about 30°/)

  state = update(state, '1-1', { type: 'swap', index: 0 }, 0, date)
  const easySquat = howSheet(workout(state.block, '1-1').items[0], false)
  assert.match(easySquat, /Easy high-bar squat/)
  assert.match(easySquat, /High-bar%20squat%20form/)
  assert.doesNotMatch(easySquat, /pause/i)

  assert.match(today(state, '1-1', new Set([0]), date, 0), /data-act="how 0"/)
})

test('the warm-up sheet shows a figure and a video link for each step', () => {
  const html = warmSheet(null, 0, false)
  assert.equal(html.match(/<svg class="figure"/g).length, warmup.length)
  assert.equal(html.match(/class="video /g).length, warmup.length)
  assert.doesNotMatch(html, /undefined|NaN/)
  assert.doesNotMatch(warmSheet(null, 0, true), /<animate /)
})
