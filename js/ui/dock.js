// The fixed chrome around every tab: top header, rest-timer dock and bottom tab bar.
import { button, icon, fmt } from './shared.js'
import { seconds, clock } from '../logic/timers.js'

const logo = `<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
  <path fill="currentColor" d="M6 3h29l-4 7H11l-1 3h18l-4 7H0zM4 23h19l1-2h8l-4 12H0l3-7h18l1-2H4z"/>
</svg>`
const restPresets = [60, 90, 120, 180, 240, 300]
const tabs = ['Today', 'Program', 'Dashboard', 'Settings']

const saved = {
  off: 'Saved locally',
  busy: 'Syncing…',
  synced: 'Synced',
  waiting: 'Saved locally · will sync',
  conflict: 'Choose a copy',
  signin: 'Sign in to sync',
  error: 'Sync problem',
}

export function header(tab, week, date, status = 'off') {
  const weekPicker = button('picker', `${icon('program', 18)} Week ${week}${icon('down', 16)}`)
  return `<div class="brand">${logo}Strength Block</div>
    <div class="line">
      <span class="saved">${icon('shield', 16)} ${
        ['conflict', 'signin', 'error'].includes(status)
          ? button('tab Settings', saved[status], 'plain')
          : saved[status]
      }</span>
      ${tab === 'Today' ? weekPicker : fmt(date)}
    </div>`
}

function restDock(rest, now) {
  const presets = restPresets.map(time => {
    const label = time < 120 ? time + 's' : time / 60 + 'm'
    return button('rest ' + time, label, rest?.duration === time ? 'selected' : '')
  })
  const stop = button('rest stop', icon('stop', 15) + '<span>Stop</span>', '', 'Stop rest timer')
  return `<div class="dock"><div class="dockrow">
    <div class="restlabel">
      ${icon('timer', 22)} <span>Rest timer</span>
      <strong data-rest>${rest ? clock(seconds(rest, now)) : '0:00'}</strong>
    </div>
    <div class="presets">${presets.join('')}</div>
    <div class="restbuttons">${button('rest add', '+30s')}${stop}</div>
  </div></div>`
}

// `show` keeps the dock visible while logging even when no timer is running.
export function footer(tab, rest, show, now) {
  const links = tabs.map(name =>
    button('tab ' + name, icon(name.toLowerCase(), 22) + name, tab === name ? 'active' : ''),
  )
  return `${show || rest ? restDock(rest, now) : ''}<nav>${links.join('')}</nav>`
}
