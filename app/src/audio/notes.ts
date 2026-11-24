import type { NoteName } from '../types'

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** Parse "C#4", "Db4", "B#3", "E-1" → MIDI number (C4 = 60). Throws on bad input. */
export function noteToMidi(n: NoteName): number {
  const m = /^([A-Ga-g])([#b♯♭]*)(-?\d+)$/.exec(n.trim())
  if (!m) throw new Error(`Invalid note name: ${n}`)
  let pc = LETTER_PC[m[1].toUpperCase()]
  for (const ch of m[2]) pc += ch === '#' || ch === '♯' ? 1 : -1
  return pc + (parseInt(m[3], 10) + 1) * 12
}

/** MIDI (rounded) → note name. Sharps by default, `{flats:true}` for flats. */
export function midiToNote(m: number, opts?: { flats?: boolean }): NoteName {
  const r = Math.round(m)
  const names = opts?.flats ? FLATS : SHARPS
  return `${names[((r % 12) + 12) % 12]}${Math.floor(r / 12) - 1}`
}

export function midiToHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12)
}

export function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440)
}

export function transpose(n: NoteName, semis: number, opts?: { flats?: boolean }): NoteName {
  return midiToNote(noteToMidi(n) + semis, opts)
}

/** Inclusive chromatic range. */
export function noteRange(low: NoteName, high: NoteName): NoteName[] {
  const a = noteToMidi(low)
  const b = noteToMidi(high)
  const out: NoteName[] = []
  for (let m = a; m <= b; m++) out.push(midiToNote(m))
  return out
}

/** Signed cents from `a` to `b` (positive if b is higher). Accepts Hz-free midi numbers or note names. */
export function centsBetween(a: NoteName | number, b: NoteName | number): number {
  const ma = typeof a === 'number' ? a : noteToMidi(a)
  const mb = typeof b === 'number' ? b : noteToMidi(b)
  return (mb - ma) * 100
}

export type LabelSystem = 'note' | 'sargam' | 'solfege'

const SARGAM = ['Sa', 'Re♭', 'Re', 'Ga♭', 'Ga', 'Ma', 'Ma♯', 'Pa', 'Dha♭', 'Dha', 'Ni♭', 'Ni']
const SOLFEGE = ['Do', 'Di', 'Re', 'Ri', 'Mi', 'Fa', 'Fi', 'Sol', 'Si', 'La', 'Li', 'Ti']

/**
 * Label a note. 'note' → letter name without octave (e.g. "C#"); 'sargam' / 'solfege' are movable,
 * relative to `root` (Sa / Do = root). Sargam: komal (♭) Re Ga Dha Ni, tivra (♯) Ma.
 */
export function labelFor(n: NoteName, root: NoteName, system: LabelSystem): string {
  const m = noteToMidi(n)
  if (system === 'note') return midiToNote(m).replace(/-?\d+$/, '')
  const d = (((m - noteToMidi(root)) % 12) + 12) % 12
  return system === 'sargam' ? SARGAM[d] : SOLFEGE[d]
}

const INTERVALS = [
  'Unison', 'Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Perfect 4th', 'Tritone',
  'Perfect 5th', 'Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th', 'Octave',
]

export function intervalName(semitones: number): string {
  const s = Math.abs(Math.round(semitones))
  if (s <= 12) return INTERVALS[s]
  const oct = Math.floor(s / 12)
  const rem = s % 12
  if (rem === 0) return `${oct + 1} octaves`
  return `${INTERVALS[rem]} + ${oct} octave${oct > 1 ? 's' : ''}`
}

export type ChordQuality = 'maj' | 'min' | 'dim' | 'aug' | '7' | 'maj7' | 'min7' | 'sus2' | 'sus4'

const CHORDS: Record<ChordQuality, number[]> = {
  maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8],
  '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10],
  sus2: [0, 2, 7], sus4: [0, 5, 7],
}

export function chordNotes(root: NoteName, quality: ChordQuality): NoteName[] {
  return CHORDS[quality].map((s) => transpose(root, s))
}
