import { fresh } from './logic/rollover.js'
import { migrate } from './logic/backup.js'

export const key = 'strength-block.v1'
export const backupKey = key + '.unreadable'
export function load(storage, date) {
  let raw
  try {
    raw = storage.getItem(key)
    if (raw === null) return { state: fresh(date) }
    return { state: migrate(JSON.parse(raw)) }
  } catch {
    if (raw != null) {
      try {
        storage.setItem(backupKey, raw)
        return {
          state: fresh(date),
          warning: 'Couldn’t read the saved block. The original is kept under ' + backupKey + '.',
        }
      } catch {
        /* Keep the original key intact if backup fails. */
      }
    }
    return {
      state: fresh(date),
      locked: true,
      warning: 'Storage unavailable. Export a backup before leaving.',
    }
  }
}
export function store(date) {
  let storage
  try {
    storage = window.localStorage
  } catch {
    /* handled by load */
  }
  const initial = load(storage, date)
  let state = initial.state,
    dirty = true
  function save() {
    if (!dirty) return true
    try {
      if (initial.locked) return false
      storage.setItem(key, JSON.stringify(state))
      dirty = false
      return true
    } catch {
      return false
    }
  }
  return {
    get state() {
      return state
    },
    storage,
    warning: initial.warning,
    set(value) {
      state = value
      dirty = true
      return save()
    },
    // Pick up what another tab saved, so this one doesn't overwrite it.
    reload() {
      const saved = load(storage, date)
      if (!saved.warning) state = saved.state
    },
    save,
  }
}
