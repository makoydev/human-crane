// Keeps the log in step with one Supabase row. The device's own copy is always saved
// first, so logging works with no signal and the cloud catches up later.
//
// Every save to the cloud gets a new random save_id. A device remembers the last one it
// saw (`base`) and only overwrites the row while it still has that id, so a device that
// was offline can't silently replace newer work from another one.
import { migrate } from './logic/backup.js'

export const syncKey = 'strength-block.sync'
export const replacedKey = 'strength-block.v1.replaced'

class SignedOut extends Error {}
class Refused extends Error {}

// Running timers and the open session belong to one device, so they stay out of the cloud.
export const shared = ({ timers, resume, ...log }) => ({ ...log, timers: {} })

// Postgres reorders the keys of stored JSON, so compare with the keys sorted.
const sorted = (_, value) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value
export const same = (a, b) =>
  JSON.stringify(shared(a), sorted) === JSON.stringify(shared(b), sorted)

const unused = ({ block, history, milestones }) =>
  !Object.keys(block.sessions).length && !history.length && !milestones.length

// `getState` returns the device's log and `adopt` replaces it with the cloud's.
// `notify` runs whenever `status` changes.
export function createSync({
  config,
  storage,
  getState,
  adopt,
  notify = () => {},
  fetch = (...args) => globalThis.fetch(...args),
  now = Date.now,
}) {
  const enabled = !!(config.url && config.key)
  const table = '/rest/v1/training_logs'
  let status = 'off' // off, busy, synced, waiting, conflict, signin or error
  let message = ''
  let conflict = null // the cloud's row, while the user chooses which copy to keep
  let running = null
  let again = false

  // Read from storage every time, because another tab may have changed it.
  //   session: tokens and user · base: save_id last seen · sent: save_ids not yet confirmed
  //   dirty: this device has changes the cloud lacks
  function read() {
    try {
      return JSON.parse(storage.getItem(syncKey)) ?? {}
    } catch {
      return {}
    }
  }
  const write = changes => storage.setItem(syncKey, JSON.stringify({ ...read(), ...changes }))
  function report(next, text = '') {
    if (status === next && message === text) return
    status = next
    message = text
    notify()
  }

  async function request(path, { token, ...options } = {}) {
    const response = await fetch(config.url.replace(/\/+$/, '') + path, {
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
      ...options,
      headers: {
        apikey: config.key,
        'content-type': 'application/json',
        ...(token && { authorization: 'Bearer ' + token }),
        ...options.headers,
      },
    })
    const body = await response.json().catch(() => null)
    return { ok: response.ok, status: response.status, body }
  }
  async function authorize(grant, credentials) {
    const result = await request('/auth/v1/token?grant_type=' + grant, {
      method: 'POST',
      body: JSON.stringify(credentials),
    })
    return { ...result, ok: result.ok && !!result.body?.user }
  }
  const toSession = body => ({
    access: body.access_token,
    refresh: body.refresh_token,
    expires: now() + body.expires_in * 1000,
    user: body.user.id,
    email: body.user.email,
  })

  async function token(force) {
    const { session } = read()
    if (!session) throw new SignedOut()
    if (!force && session.expires - now() > 60000) return session.access
    const {
      ok,
      status: code,
      body,
    } = await authorize('refresh_token', {
      refresh_token: session.refresh,
    })
    if (ok) {
      // Signing out while this was in flight wins.
      if (!read().session) throw new SignedOut()
      write({ session: toSession(body) })
      return body.access_token
    }
    if ([400, 401, 403].includes(code)) throw new SignedOut()
    throw new Error('Sign-in service unavailable')
  }
  async function rows(query, options) {
    let result = await request(table + query, { ...options, token: await token() })
    if (result.status === 401)
      result = await request(table + query, { ...options, token: await token(true) })
    if (Array.isArray(result.body) && result.ok) return result.body
    if (result.status === 401) throw new SignedOut()
    if (result.status === 409) return [] // another device created the row first
    // A 200 without rows is something in between, such as a gym's Wi-Fi sign-in page.
    if (result.ok || result.status >= 500 || result.status === 429)
      throw new Error('Supabase unavailable')
    throw new Refused(result.body?.message ?? 'Supabase refused the request.')
  }

  async function push(base) {
    const state = shared(getState())
    const id = crypto.randomUUID()
    // Remember the id first. If the reply gets lost, the save is still recognised as ours.
    write({ sent: [...(read().sent ?? []), id].slice(-20) })
    const saved = await rows(base ? '?select=save_id&save_id=eq.' + base : '?select=save_id', {
      method: base ? 'PATCH' : 'POST',
      headers: { prefer: 'return=representation' },
      body: JSON.stringify({ state, save_id: id, updated_at: new Date(now()).toISOString() }),
    })
    if (!saved.length) return false
    write({ base: id, sent: [], dirty: !same(state, getState()) })
    return true
  }
  // Throws on anything this version can't read, before either copy changes.
  function readable(row) {
    try {
      return migrate(structuredClone(row.state))
    } catch {
      throw new Refused('This version of the app can’t read the cloud copy. Reopen it to update.')
    }
  }
  // Returns whether the cloud is now up to date: migrating can change what was saved.
  function take(row) {
    const state = readable(row)
    adopt(state)
    const dirty = !same(state, row.state)
    write({ base: row.save_id, sent: [], dirty })
    return !dirty
  }
  const stash = state => {
    try {
      storage.setItem(replacedKey, JSON.stringify(state))
    } catch {
      /* A full disk shouldn't block the choice the user just made. */
    }
  }

  // One pass. Returns false when the cloud moved meanwhile and it should run again.
  async function pass() {
    const [head] = await rows('?select=save_id')
    let { base = null, sent = [], dirty = true } = read()
    const id = head?.save_id ?? null
    if (id && id !== base && sent.includes(id)) {
      base = id
      write({ base })
    }
    if (!id) return push(null)
    if (id === base) return dirty ? push(base) : true

    const [row] = await rows('?select=state,save_id,updated_at')
    if (!row) return false
    dirty = read().dirty ?? true // an edit may have landed while this was loading
    if (!dirty || (!base && unused(getState()))) return take(row)
    readable(row)
    if (same(row.state, getState())) write({ base: row.save_id, sent: [], dirty: false })
    else if (!base && unused(row.state)) return push(row.save_id)
    else conflict = row
    return true
  }
  async function run() {
    if (!read().session) return report(read().expired ? 'signin' : 'off')
    if (conflict) return
    report('busy')
    try {
      let done = false
      for (let tries = 0; !done && tries < 4; tries++) done = await pass()
      if (conflict) report('conflict')
      else if (!done || read().dirty) report('waiting')
      else report('synced')
    } catch (e) {
      if (e instanceof SignedOut) {
        const wasIn = read().session
        write({ session: null, expired: !!wasIn || !!read().expired })
        report(read().expired ? 'signin' : 'off')
      } else if (e instanceof Refused) report('error', e.message)
      else report('waiting') // offline, timed out or Supabase is down: try again later
    }
  }
  // Calls made during a run share it, then one more run picks up anything they missed.
  function sync() {
    if (!enabled) return Promise.resolve()
    if (running) {
      again = true
      return running
    }
    const locked = () =>
      globalThis.navigator?.locks ? navigator.locks.request(syncKey, run) : run()
    running = (async () => {
      do {
        again = false
        await locked()
      } while (again)
    })().finally(() => (running = null))
    return running
  }

  return {
    enabled,
    sync,
    get status() {
      return status
    },
    get message() {
      return message
    },
    get email() {
      return read().session?.email
    },
    get conflict() {
      return conflict
    },
    get pending() {
      const { session, dirty = true } = read()
      return !!session && dirty
    },
    // Call before saving a change on the device. Returns whether the cloud needs it.
    changed(prev, next) {
      if (!enabled || same(prev, next)) return false
      try {
        if (Object.keys(read()).length) write({ dirty: true })
      } catch {
        /* Storage is full. Saving the log fails too, and the app warns about that. */
      }
      return !!read().session
    },
    async signIn(email, password) {
      let result
      try {
        result = await authorize('password', { email, password })
      } catch {
        throw new Error('Couldn’t reach Supabase. Check your connection and try again.')
      }
      const { ok, status: code, body } = result
      if (!ok)
        throw new Error(
          code === 400
            ? 'Wrong email or password.'
            : (body?.msg ?? body?.message ?? 'Sign-in failed. Try again shortly.'),
        )
      const session = toSession(body)
      // A different account has its own row, so nothing seen before applies to it.
      const known = read().user === session.user
      write({
        session,
        user: session.user,
        expired: false,
        ...(!known && { base: null, sent: [], dirty: true }),
      })
      conflict = null
      return sync()
    },
    async signOut() {
      const { session } = read()
      write({ session: null, expired: false })
      conflict = null
      report('off')
      if (session)
        await request('/auth/v1/logout?scope=local', {
          method: 'POST',
          token: session.access,
        }).catch(() => {})
    },
    // Settle a conflict. The copy that loses is kept on this device under `replacedKey`.
    resolve(keep) {
      const row = conflict
      if (!row) return Promise.resolve()
      conflict = null
      if (keep === 'cloud') {
        stash(getState())
        take(row)
      } else {
        stash(row.state)
        write({ base: row.save_id, dirty: true })
      }
      return sync()
    },
  }
}
