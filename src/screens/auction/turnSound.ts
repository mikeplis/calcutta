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

/** Wakes the audio while the person is touching the page, which is the only time a browser allows it. */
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
 * What counts as the person touching the page. A browser lets a page start
 * making sound only while one of these is being handled, and for a finger
 * that is the end of the touch and the click after it, not its start.
 */
const TOUCHES = ['pointerup', 'touchend', 'click', 'keydown'] as const

/**
 * Lets this device make the turn sound later, from the first time the person
 * touches the page. Everything at an auction's link uses it, the lobby
 * included, so the tap that joined or chose a player is enough: a player who
 * then only watches still hears their first turn.
 */
export function useSoundArmedByTouch() {
  useEffect(() => {
    for (const touch of TOUCHES) window.addEventListener(touch, wake)
    return () => {
      for (const touch of TOUCHES) window.removeEventListener(touch, wake)
    }
  }, [])
}

/**
 * Plays a sound on this device when its player's turn begins. `turn` names
 * the turn while it is this device's player's, and is null while it is not.
 * It must differ from one turn to the next, so two turns in a row both sound.
 * Silent until `useSoundArmedByTouch` has seen a touch.
 */
export function useTurnSound(turn: string | null) {
  useEffect(() => {
    if (turn !== null) ding()
  }, [turn])
}
