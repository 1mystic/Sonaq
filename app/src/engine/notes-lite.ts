import type { NoteName } from '../types'

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/** "C4" -> 60. Accepts sharps "#" and flats "b". Throws on bad input. */
export function noteToMidi(n: NoteName): number {
  const m = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(n.trim())
  if (!m) throw new Error(`Bad note name: ${n}`)
  const base = SEMI[m[1].toUpperCase()]
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0
  return (parseInt(m[3], 10) + 1) * 12 + base + acc
}

/** 60 -> "C4" (sharps). Rounds fractional input. */
export function midiToNote(midi: number): NoteName {
  const m = Math.round(midi)
  return `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`
}
