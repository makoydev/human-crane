// Small HTML-string helpers shared by every view.

// 24 × 24 line-icon path data, drawn with a stroke unless noted in `icon`.
const paths = {
  today: 'M5 5h3v14H5zM16 5h3v14h-3zM2 9v6m20-6v6M8 12h8',
  program:
    'M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2zM7 2v4m10-4v4M3 9h18M8 13h1m3 0h1m3 0h1M8 17h1m3 0h1',
  dashboard: 'M4 20v-7m5 7V8m6 12V4m5 16V10',
  settings:
    'M10 2h4l.7 2.6 2.2 1.3 2.6-.7 2 3.5-1.9 1.9v2.8l1.9 1.9-2 3.5-2.6-.7-2.2 1.3L14 22h-4l-.7-2.6-2.2-1.3-2.6.7-2-3.5 1.9-1.9v-2.8L2.5 8.7l2-3.5 2.6.7 2.2-1.3zM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0',
  check: 'M5 12l4.5 4.5L19 7',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  close: 'M6 6l12 12M6 18L18 6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  timer: 'M20 13.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 0v3m0 8.5 3-3M18 7l2-2',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  flame:
    'M12 2c.5 6-7 7-7 13a7 7 0 0 0 14 0c0-2-1-5-2-6 0 2-1 3-2 3 1-4-1-8-3-10ZM9 21c-1-3 1-5 3-7 0 2 4 4 2 7',
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  play: 'M7 4l13 8-13 8z',
  skip: 'M5 5l11 7-11 7zM19 5v14',
  list: 'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
  bulb: 'M9 18v-2a7 7 0 1 1 6 0v2zM10 21h4',
  shield: 'M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8.5 11.5l2.5 2.5 4.5-5',
  moon: 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11',
  stop: 'M6 6h12v12H6z',
  edit: 'M4 16L16 4l4 4L8 20H4zM14 6l4 4',
  share: 'M12 15V2M7 7l5-5 5 5M5 11H3v10h18V11h-2',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  external: 'M14 4h6v6M20 4l-9 9M18 13v6H5V6h6',
}
const filled = ['play', 'stop']
export const icon = (name, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"
    fill="${filled.includes(name) ? 'currentColor' : 'none'}" stroke="currentColor"
    stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`

export const esc = value =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
    .replaceAll('>', '&gt;')

// Every control is a button whose data-act is "<command> <args…>"; main.js dispatches on it.
export function button(action, content, cls = '', label = '') {
  const aria = label ? `aria-label="${esc(label)}"` : ''
  return `<button type="button" class="${cls}" data-act="${action}" ${aria}>${content}</button>`
}

export const num = n => (n == null ? '—' : +n.toFixed(1))
export const pad = n => String(n).padStart(2, '0')
export const cap = text => text[0].toUpperCase() + text.slice(1)
export const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's')

// Dates are stored as YYYY-MM-DD and treated as UTC so the weekday never shifts.
export const fmt = (date, options = { month: 'short', day: 'numeric' }) =>
  new Date(date).toLocaleDateString('en-US', { timeZone: 'UTC', ...options })

// Circular progress: `fraction` from 0 to 1, `content` in the middle.
export const ring = (fraction, content) =>
  `<div class="ring">
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="35"/>
      <circle class="arc" cx="40" cy="40" r="35" pathLength="100" stroke-dasharray="100"
        stroke-dashoffset="${100 - 100 * fraction}"/>
    </svg>
    <strong>${content}</strong>
  </div>`

export function toggle(action, text, on) {
  const content = `${text}<span class="switch ${on ? 'on' : ''}"></span>`
  return button(action, content, 'toggle', text + (on ? ', on' : ', off'))
}

// Opens a YouTube search in the browser. Only the movement's name is sent.
export function videoLink(search, label, cls = '') {
  const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(search)
  return `<a class="video ${cls}" href="${url}" target="_blank" rel="noopener noreferrer">
    ${label} ${icon('external', 16)}
  </a>`
}

export const heading = (title, sub) =>
  `<div class="heading"><div class="eyebrow">${sub}</div><h1>${title}</h1></div>`

export function checkIn(key, session) {
  const content = `${icon('pulse')}
    <div><b>Next-AM check-in</b><small>Before · ${session.before ?? '—'}/10</small></div>
    <strong>${session.am ?? '—'}/10</strong>${icon('right', 16)}`
  return button('pain ' + key + ' am', content, 'line checkin')
}
