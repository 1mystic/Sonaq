/** Self-contained note math for the visuals. */
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "C4" -> 60, "F#3" -> 54, "Bb2" -> 46. Returns 60 for unparsable input. */
export function noteToMidi(note: string): number {
  const m = /^([A-Ga-g])([#b♯♭]?)(-?\d+)$/.exec(note.trim())
  if (!m) return 60
  const acc = m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0
  return (parseInt(m[3], 10) + 1) * 12 + LETTER[m[1].toUpperCase()] + acc
}

/** 61 -> "C#4" (sharps). */
export function midiToNote(midi: number): string {
  const r = Math.round(midi)
  return SHARP[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1)
}

export function isBlack(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(((Math.round(midi) % 12) + 12) % 12)
}

/** Pitch class name without octave, e.g. 61 -> "C#". */
export function pitchClass(midi: number): string {
  return SHARP[((Math.round(midi) % 12) + 12) % 12]
}

/** Diatonic step index (C0 = 0, D0 = 1 ...) from a note name, ignoring accidentals. */
export function diatonicIndex(note: string): number {
  const m = /^([A-Ga-g])([#b♯♭]?)(-?\d+)$/.exec(note.trim())
  if (!m) return 28
  const order = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
  return parseInt(m[3], 10) * 7 + order.indexOf(m[1].toUpperCase())
}

export function accidentalOf(note: string): '#' | 'b' | '' {
  const m = /^[A-Ga-g]([#b♯♭]?)/.exec(note.trim())
  if (!m) return ''
  return m[1] === '#' || m[1] === '♯' ? '#' : m[1] ? 'b' : ''
}

export const SARGAM = ['Sa', 'Re♭', 'Re', 'Ga♭', 'Ga', 'Ma', 'Ma♯', 'Pa', 'Dha♭', 'Dha', 'Ni♭', 'Ni']
export const SOLFEGE = ['Do', 'Di', 'Re', 'Ri', 'Mi', 'Fa', 'Fi', 'Sol', 'Si', 'La', 'Li', 'Ti']

export const INTERVAL_NAMES = [
  'Unison', 'Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Perfect 4th', 'Tritone', 'Perfect 5th',
  'Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th', 'Octave',
  'Minor 9th', 'Major 9th', 'Minor 10th', 'Major 10th', 'Perfect 11th', 'Tritone + octave', 'Perfect 12th',
  'Minor 13th', 'Major 13th', 'Minor 14th', 'Major 14th', 'Double octave',
]

export const CHORD_INTERVALS: Record<string, number[]> = {
  maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7],
}
export const CHORD_SUFFIX: Record<string, string> = {
  maj: '', min: 'm', dim: 'dim', aug: 'aug', '7': '7', maj7: 'maj7', min7: 'm7', sus2: 'sus2', sus4: 'sus4',
}

export type PlayHandler = (notes: string[]) => void
