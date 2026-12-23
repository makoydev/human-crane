import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../js/logic/rollover.js'
import { update } from '../js/logic/actions.js'
import { createSync, replacedKey, shared, same } from '../js/sync.js'

const date = '2026-12-21'
const check = (state, key = '1-0') => update(state, key, { type: 'check', index: 0, i: 0 }, 0, date)
const reply = (status, body) => ({
  ok: status < 300,
  status,
  json: async () => structuredClone(body),
})

// One account's row behind the same rules as the real table.
function server() {
  const s = { row: null, online: true, loseReply: false, tokenOk: true, saves: 0 }
  s.fetch = async (url, { method = 'GET', body, headers }) => {
    if (!s.online) throw new TypeError('offline')
    const { pathname, searchParams } = new URL(url)
    const data = body && JSON.parse(body)
    if (pathname === '/auth/v1/token') {
      const good = data.password ? data.password === 'right' : s.tokenOk
      if (!good) return reply(400, { msg: 'Invalid' })
      const user = { id: 'u1', email: data.email ?? 'a@example.test' }
      return reply(200, { access_token: 't', refresh_token: 'r', expires_in: 3600, user })
    }
    if (pathname === '/auth/v1/logout') return reply(204, null)
    if (headers.authorization !== 'Bearer t' || !s.tokenOk) return reply(401, {})
    if (method === 'GET') return reply(200, s.row ? [s.row] : [])
    if (method === 'POST' && s.row) return reply(409, {})
    if (method === 'PATCH' && searchParams.get('save_id') !== 'eq.' + s.row?.save_id)
      return reply(200, [])
    s.row = data
    s.saves++
    if (s.loseReply) {
      s.loseReply = false
      throw new TypeError('connection lost')
    }
    return reply(200, [{ save_id: data.save_id }])
  }
  return s
}
function device(cloud, state = fresh(date)) {
  const data = new Map()
  const d = { state, data }
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  const boot = () =>
    (d.sync = createSync({
      config: { url: 'https://db.example.test', key: 'k' },
      storage,
      getState: () => d.state,
      adopt: next => (d.state = next),
      fetch: cloud.fetch,
    }))
  d.edit = next => {
    d.sync.changed(d.state, next)
    d.state = next
  }
  d.signIn = () => d.sync.signIn('a@example.test', 'right')
  d.boot = boot
  boot()
  return d
}

test('the first device uploads its log and a new device receives it', async () => {
  const cloud = server()
  const phone = device(cloud, check(fresh(date)))
  await phone.signIn()
  assert.equal(phone.sync.status, 'synced')
  const laptop = device(cloud)
  await laptop.signIn()
  assert.equal(same(laptop.state, phone.state), true)
  assert.deepEqual(cloud.row.state.timers, {})
  assert.equal('resume' in cloud.row.state, false)
  laptop.edit(check(laptop.state, '1-1'))
  await laptop.sync.sync()
  await phone.sync.sync()
  assert.ok(phone.state.block.sessions['1-1'])
  assert.equal(cloud.saves, 2)
})
test('an existing log replaces an unused cloud copy without asking', async () => {
  const cloud = server()
  await device(cloud).signIn()
  const phone = device(cloud, check(fresh(date)))
  await phone.signIn()
  assert.equal(phone.sync.status, 'synced')
  assert.ok(cloud.row.state.block.sessions['1-0'])
})
test('changes made offline upload later, including after a restart', async () => {
  const cloud = server()
  const phone = device(cloud)
  await phone.signIn()
  cloud.online = false
  phone.edit(check(phone.state))
  await phone.sync.sync()
  assert.equal(phone.sync.status, 'waiting')
  phone.boot()
  cloud.online = true
  await phone.sync.sync()
  assert.equal(phone.sync.status, 'synced')
  assert.ok(cloud.row.state.block.sessions['1-0'])
})
test('changes on two devices are never overwritten without a choice', async () => {
  for (const keep of ['device', 'cloud']) {
    const cloud = server()
    const phone = device(cloud)
    const laptop = device(cloud)
    await phone.signIn()
    await laptop.signIn()
    laptop.edit(check(laptop.state, '1-1'))
    await laptop.sync.sync()
    phone.edit(check(phone.state, '1-0'))
    await phone.sync.sync()
    assert.equal(phone.sync.status, 'conflict')
    assert.deepEqual(Object.keys(cloud.row.state.block.sessions), ['1-1'])
    await phone.sync.resolve(keep)
    const kept = keep === 'device' ? '1-0' : '1-1'
    const lost = keep === 'device' ? '1-1' : '1-0'
    assert.equal(phone.sync.status, 'synced')
    assert.deepEqual(Object.keys(cloud.row.state.block.sessions), [kept])
    assert.deepEqual(Object.keys(phone.state.block.sessions), [kept])
    const replaced = JSON.parse(phone.data.get(replacedKey))
    assert.deepEqual(Object.keys(replaced.block.sessions), [lost])
  }
})
test('a save whose reply was lost is recognised, even with newer edits on top', async () => {
  const cloud = server()
  const phone = device(cloud)
  await phone.signIn()
  phone.edit(check(phone.state))
  cloud.loseReply = true
  await phone.sync.sync()
  assert.equal(phone.sync.status, 'waiting')
  phone.edit(check(phone.state, '1-1'))
  await phone.sync.sync()
  assert.equal(phone.sync.status, 'synced')
  assert.deepEqual(Object.keys(cloud.row.state.block.sessions).sort(), ['1-0', '1-1'])
})
test('an unreadable cloud copy is left alone', async () => {
  const cloud = server()
  const phone = device(cloud, check(fresh(date)))
  await phone.signIn()
  cloud.row = { ...cloud.row, save_id: 'newer', state: { ...cloud.row.state, schemaVersion: 2 } }
  for (const next of [phone.state, check(phone.state, '1-1')]) {
    phone.edit(next)
    await phone.sync.sync()
    assert.equal(phone.sync.status, 'error')
    assert.equal(cloud.row.save_id, 'newer')
    assert.equal(phone.state, next)
  }
})
test('wrong passwords, expired sign-ins and signing out keep the log', async () => {
  const cloud = server()
  const phone = device(cloud, check(fresh(date)))
  await assert.rejects(phone.sync.signIn('a@example.test', 'wrong'), /Wrong email or password/)
  await phone.signIn()
  cloud.tokenOk = false
  await phone.sync.sync()
  assert.equal(phone.sync.status, 'signin')
  phone.edit(check(phone.state, '1-1'))
  cloud.tokenOk = true
  await phone.signIn()
  assert.equal(phone.sync.status, 'synced')
  assert.ok(cloud.row.state.block.sessions['1-1'])
  await phone.sync.signOut()
  assert.equal(phone.sync.status, 'off')
  assert.ok(phone.state.block.sessions['1-1'])
})
test('timers and the open session stay on the device', () => {
  const state = check(fresh(date))
  assert.ok(state.timers.rest)
  assert.equal(same(state, { ...state, timers: {}, resume: null }), true)
  assert.deepEqual(shared(state).timers, {})
})
test('with no project set, nothing is stored or sent', async () => {
  const sync = createSync({ config: { url: '', key: '' }, fetch: () => assert.fail() })
  await sync.sync()
  assert.equal(sync.changed(fresh(date), check(fresh(date))), false)
  assert.equal(sync.status, 'off')
})
