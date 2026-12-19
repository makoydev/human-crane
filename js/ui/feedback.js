let audio, timeout
export function unlockAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  } catch {
    /* WebAudio is optional. */
  }
}
export function signal(settings) {
  if (settings.vibrate) navigator.vibrate?.([120, 70, 120])
  if (settings.sound && audio) {
    const tone = audio.createOscillator(),
      gain = audio.createGain()
    tone.frequency.value = 850
    tone.connect(gain).connect(audio.destination)
    gain.gain.setValueAtTime(0.16, audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35)
    tone.start()
    tone.stop(audio.currentTime + 0.36)
  }
}
export function toast(message, burst = false) {
  clearTimeout(timeout)
  const el = document.querySelector('#toast')
  const dialog = document.querySelector('dialog')
  ;(dialog.open ? dialog : document.body).append(el)
  el.textContent = message
  el.className = 'show'
  if (burst && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let i = 0; i < 28; i++) {
      const chip = document.createElement('i')
      el.append(chip)
      const x = Math.random() * 320 - 160,
        y = Math.random() * 160 - 100
      chip.animate(
        [
          { transform: 'translate(0,0)' },
          { transform: `translate(${x}px,${y}px) rotate(220deg)`, opacity: 0 },
        ],
        { duration: 400, fill: 'forwards' },
      )
    }
  }
  timeout = setTimeout(() => {
    el.className = ''
    el.replaceChildren()
  }, 2600)
}
