import type { ChordType } from './types'
import { mod12 } from './seq'

export const CHORD_TYPES: ChordType[] = [
  { id: '', name: 'Major', iv: [0, 4, 7] }, { id: 'm', name: 'Minor', iv: [0, 3, 7] }, { id: 'dim', name: 'Diminished', iv: [0, 3, 6] },
  { id: 'aug', name: 'Augmented', iv: [0, 4, 8] }, { id: 'sus2', name: 'Sus 2', iv: [0, 2, 7] }, { id: 'sus4', name: 'Sus 4', iv: [0, 5, 7] },
  { id: '7', name: 'Seventh', iv: [0, 4, 7, 10] }, { id: 'maj7', name: 'Major 7th', iv: [0, 4, 7, 11] }, { id: 'm7', name: 'Minor 7th', iv: [0, 3, 7, 10] },
  { id: '6', name: 'Sixth', iv: [0, 4, 7, 9] }, { id: 'add9', name: 'Add 9', iv: [0, 4, 7, 14] },
]

const LET: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
/** MIDI notes of a chord symbol such as "G7" or "F#m", root placed near `base` (default C3 = 48). */
export function chordMidis(name: string, base = 48): number[] | null {
  const r = /^([A-G])([#b]?)(.*)$/.exec(name.trim())
  if (!r) return null
  const pc = mod12(LET[r[1]] + (r[2] === '#' ? 1 : r[2] === 'b' ? -1 : 0))
  const t = CHORD_TYPES.find((c) => c.id === r[3]) ?? CHORD_TYPES[0]
  return t.iv.map((i) => base + pc + i)
}

export const INTERVALS: [string, number, string][] = [
  ['Minor 2nd', 1, 'Jaws theme'], ['Major 2nd', 2, 'Happy Birthday (first change)'], ['Minor 3rd', 3, 'Greensleeves (first two notes)'], ['Major 3rd', 4, 'When the Saints'],
  ['Perfect 4th', 5, 'Here Comes the Bride'], ['Tritone', 6, 'The Simpsons theme'], ['Perfect 5th', 7, 'Twinkle Twinkle'], ['Minor 6th', 8, ''], ['Major 6th', 9, 'My Bonnie'],
  ['Minor 7th', 10, 'Star Trek (original theme)'], ['Major 7th', 11, ''], ['Octave', 12, 'Somewhere Over the Rainbow'],
]

export const THAATS: [string, number[], string][] = [
  ['Bilawal', [0, 2, 4, 5, 7, 9, 11], 'Major scale (Ionian)'], ['Kalyan', [0, 2, 4, 6, 7, 9, 11], 'Lydian'], ['Khamaj', [0, 2, 4, 5, 7, 9, 10], 'Mixolydian'],
  ['Kafi', [0, 2, 3, 5, 7, 9, 10], 'Dorian'], ['Asavari', [0, 2, 3, 5, 7, 8, 10], 'Natural minor'], ['Bhairavi', [0, 1, 3, 5, 7, 8, 10], 'Phrygian'],
  ['Bhairav', [0, 1, 4, 5, 7, 8, 11], 'Double harmonic'], ['Purvi', [0, 1, 4, 6, 7, 8, 11], 'None'], ['Marwa', [0, 1, 4, 6, 7, 9, 11], 'None'], ['Todi', [0, 1, 3, 6, 7, 8, 11], 'None'],
]

export const SCALES: [string, number[]][] = [
  ['Major (Bilawal)', [0, 2, 4, 5, 7, 9, 11]], ['Natural minor (Asavari)', [0, 2, 3, 5, 7, 8, 10]], ['Harmonic minor', [0, 2, 3, 5, 7, 8, 11]],
  ['Major pentatonic (Raga Bhupali)', [0, 2, 4, 7, 9]], ['Minor pentatonic', [0, 3, 5, 7, 10]], ['Blues', [0, 3, 5, 6, 7, 10]], ['Raga Malkauns', [0, 3, 5, 8, 10]],
  ...THAATS.slice(1).filter((t) => t[0] !== 'Asavari').map((t): [string, number[]] => ['Thaat ' + t[0], t[1]]),
]
