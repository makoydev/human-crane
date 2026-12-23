// Offline shell. Pages are always answered from the live cache, so the app opens
// instantly with no signal. Each launch also downloads a complete fresh copy into
// a staging cache, and the next launch swaps it in before the page loads. A new
// version therefore arrives one launch late, but old and new files never mix.
const live = 'strength-block-shell-live'
const staged = 'strength-block-shell-staged'
const shell = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './css/base.css',
  './css/workout.css',
  './css/views.css',
  './js/main.js',
  './js/config.js',
  './js/store.js',
  './js/sync.js',
  ...[
    'actions',
    'backup',
    'calendar',
    'data',
    'demos',
    'figure',
    'gate',
    'plates',
    'program',
    'progression',
    'rollover',
    'rounding',
    'scores',
    'timers',
  ].map(name => './js/logic/' + name + '.js'),
  ...['demo', 'dock', 'feedback', 'shared', 'sheets', 'views', 'workout'].map(
    name => './js/ui/' + name + '.js',
  ),
]

// All-or-nothing: nothing is written unless every file downloaded.
async function download(name) {
  const responses = await Promise.all(shell.map(url => fetch(url, { cache: 'no-cache' })))
  if (!responses.every(response => response.ok)) throw new Error('Shell download failed')
  await caches.delete(name)
  const cache = await caches.open(name)
  await Promise.all(shell.map((url, i) => cache.put(url, responses[i])))
}

// Replace the live shell with the staged one, but only if staging finished.
async function promote() {
  const next = await caches.open(staged)
  const requests = await next.keys()
  if (requests.length < shell.length) return
  const cache = await caches.open(live)
  await Promise.all(requests.map(async request => cache.put(request, await next.match(request))))
  await caches.delete(staged)
}

self.addEventListener('install', event => {
  event.waitUntil(
    download(staged)
      .then(async () => {
        if (!(await caches.has(live))) await promote()
      })
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(names =>
        Promise.all(
          names
            .filter(
              name => name.startsWith('strength-block-shell-') && name !== live && name !== staged,
            )
            .map(name => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const page = request.mode === 'navigate'
  const ready = page ? promote().catch(() => {}) : Promise.resolve()
  event.respondWith(
    ready.then(async () => {
      const cache = await caches.open(live)
      return (await cache.match(request, { ignoreSearch: true })) || fetch(request)
    }),
  )
  if (page) event.waitUntil(ready.then(() => download(staged)).catch(() => {}))
})
