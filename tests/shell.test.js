import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { today } from '../js/ui/workout.js'
import { dashboard, program, settings } from '../js/ui/views.js'
import { fresh } from '../js/logic/rollover.js'
import { update } from '../js/logic/actions.js'
import { keys } from '../js/logic/program.js'

test('all 40 workouts render, as do test week, dashboard, history, and rest days', () => {
  const date = '2026-12-19'
  let s = fresh(date)
  for (const key of keys(s.block)) {
    const html = today(s, key, new Set([0, 1, 2]), date, 0)
    assert.equal(html.match(/<article/g).length, key.endsWith('-1') ? 1 : 3)
    assert.doesNotMatch(html, /undefined|NaN/)
    if (key === '8-0') assert.match(html, /112.5–115 kg if ready/)
    if (key.endsWith('-0')) s = update(s, key, { type: 'check', index: 0, i: 0 }, 0, date)
  }
  for (const html of [
    program(s.block, 8),
    program(s.block, 8, true),
    dashboard(s, date),
    settings(s, date, true),
    today(s, '1-2', new Set(), date, 0),
  ])
    assert.doesNotMatch(html, /undefined|NaN/)
})

// A minimal Cache Storage and network stand-in that serves files from disk.
function swHarness() {
  const scope = 'https://example.invalid/strength-block/'
  const stores = new Map(),
    handlers = {},
    network = { online: true, version: 'v1' }
  const href = request => new URL(typeof request === 'string' ? request : request.url, scope).href
  const open = name => {
    if (!stores.has(name)) stores.set(name, new Map())
    const map = stores.get(name)
    return {
      put: async (request, response) => {
        map.set(href(request), response)
      },
      match: async request => map.get(href(request)),
      keys: async () => [...map.keys()].map(url => ({ url })),
    }
  }
  const caches = {
    open: async name => open(name),
    has: async name => stores.has(name),
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
  }
  const fetch = async url => {
    if (!network.online) throw new Error('offline')
    const path = href(url).slice(scope.length) || 'index.html'
    return { ok: true, body: network.version + ':' + readFileSync(path, 'utf8') }
  }
  const self = {
    addEventListener: (name, fn) => (handlers[name] = fn),
    skipWaiting() {},
    clients: { claim() {} },
  }
  runInNewContext(readFileSync('sw.js', 'utf8'), { self, caches, fetch, URL })
  // Resolves with the response once both the response and any background work settle.
  const run = async (name, props = {}) => {
    let response, background
    handlers[name]({ ...props, respondWith: p => (response = p), waitUntil: p => (background = p) })
    await background
    return response
  }
  const visit = () => run('fetch', { request: { method: 'GET', mode: 'navigate', url: scope } })
  return { scope, stores, network, run, visit }
}

test('service worker caches every local file relative to its scope and removes old caches', async () => {
  const { scope, stores, run } = swHarness()
  stores.set('unrelated', new Map())
  stores.set('strength-block-shell-v1', new Map())
  await run('install')
  await run('activate')
  assert.deepEqual([...stores.keys()].sort(), ['strength-block-shell-live', 'unrelated'])
  const live = stores.get('strength-block-shell-live')
  for (const dir of ['js', 'css', 'icons']) {
    for (const file of readdirSync(dir, { recursive: true, withFileTypes: true }).filter(x =>
      x.isFile(),
    )) {
      const path = file.parentPath + '/' + file.name
      assert.equal(live.has(scope + path), true, path)
    }
  }
  assert.equal(live.has(scope), true)
})

test('service worker answers offline, and a new version arrives whole on the launch after it is staged', async () => {
  const { scope, network, run, visit } = swHarness()
  await run('install')
  const script = { method: 'GET', mode: 'cors', url: scope + 'js/main.js' }
  network.version = 'v2'
  assert.match((await visit()).body, /^v1:/) // this launch still shows v1 and stages v2
  assert.match((await run('fetch', { request: script })).body, /^v1:/)
  network.online = false
  assert.match((await visit()).body, /^v2:/) // next launch swaps v2 in, even offline
  assert.match((await run('fetch', { request: script })).body, /^v2:/)
  assert.match((await visit()).body, /^v2:/) // a failed refresh leaves the live shell intact
})
