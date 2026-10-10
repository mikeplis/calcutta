import { useEffect } from 'react'

// One audio context for the page, made the first time it is needed. A browser
// keeps it silent until the person has touched the page.
let context: AudioContext | null = null

function audio(): AudioContext | null {
  if (context !== null) return context
  if (typeof AudioContext === 'undefined') return null
  context = new AudioContext()
  return context
}

/** Wakes the audio on a touch, which is the only time a browser allows it. */
function wake() {
  try {
    const waking = audio()
    if (waking !== null && waking.state !== 'running') void waking.resume()
  } catch {
    // No sound on this device. The page says whose turn it is all the same.
  }
}

/** A short two-note ding. Silent if the browser has not let the page make sound yet. */
function ding() {
  try {
    const playing = audio()
    // A note queued on a sleeping context would sound whenever it woke, long after the turn began.
    if (playing === null || playing.state !== 'running') return
    const now = playing.currentTime
    for (const [frequency, delay] of [
      [880, 0],
      [1320, 0.14],
    ]) {
      const start = now + delay
      const oscillator = playing.createOscillator()
      const gain = playing.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.3, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5)
      oscillator.connect(gain).connect(playing.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.55)
    }
  } catch {
    // No sound on this device.
  }
}

/**
 * Plays a sound on this device when its player's turn begins. `turn` names
 * the turn while it is this device's player's, and is null while it is not.
 * It must differ from one turn to the next, so two turns in a row both sound.
 */
export function useTurnSound(turn: string | null) {
  useEffect(() => {
    window.addEventListener('pointerdown', wake)
    return () => window.removeEventListener('pointerdown', wake)
  }, [])

  useEffect(() => {
    if (turn !== null) ding()
  }, [turn])
}
