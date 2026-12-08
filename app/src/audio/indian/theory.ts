/* Indian classical pitch theory: the 12 swarasthanas (Sa Re Ga Ma Pa Dha Ni with komal and tivra
   variants), just-intonation ratios, the 22 shrutis, and Sa-relative helpers.
   Everything is pure (no Web Audio) so it can be unit-tested and audited. */

export type Intonation = 'just' | 'equal'

/** Semitone index (0..11) above Sa. Komal = flat (Re, Ga, Dha, Ni), tivra = sharp (Ma). */
export interface Swarasthana {
  semi: number
  /** Plain-text name, e.g. "Re(k)" or "Ma(t)". */
  name: string
  /** Base letter name: Sa Re Ga Ma Pa Dha Ni. */
  base: string
  komal: boolean
  tivra: boolean
  /** Just-intonation ratio to Sa (5-limit, the usual Hindustani set). */
  just: number
}

export const SWARASTHANAS: readonly Swarasthana[] = [
  { semi: 0, name: 'Sa', base: 'Sa', komal: false, tivra: false, just: 1 },
  { semi: 1, name: 'Re(k)', base: 'Re', komal: true, tivra: false, just: 16 / 15 },
  { semi: 2, name: 'Re', base: 'Re', komal: false, tivra: false, just: 9 / 8 },
  { semi: 3, name: 'Ga(k)', base: 'Ga', komal: true, tivra: false, just: 6 / 5 },
  { semi: 4, name: 'Ga', base: 'Ga', komal: false, tivra: false, just: 5 / 4 },
  { semi: 5, name: 'Ma', base: 'Ma', komal: false, tivra: false, just: 4 / 3 },
  { semi: 6, name: 'Ma(t)', base: 'Ma', komal: false, tivra: true, just: 45 / 32 },
  { semi: 7, name: 'Pa', base: 'Pa', komal: false, tivra: false, just: 3 / 2 },
  { semi: 8, name: 'Dha(k)', base: 'Dha', komal: true, tivra: false, just: 8 / 5 },
  { semi: 9, name: 'Dha', base: 'Dha', komal: false, tivra: false, just: 5 / 3 },
  { semi: 10, name: 'Ni(k)', base: 'Ni', komal: true, tivra: false, just: 9 / 5 },
  { semi: 11, name: 'Ni', base: 'Ni', komal: false, tivra: false, just: 15 / 8 },
]

/** The 22 shrutis of the octave as just ratios (Pythagorean and 5-limit steps, ascending). */
export const SHRUTI_RATIOS: readonly number[] = [
  1, 256 / 243, 16 / 15, 10 / 9, 9 / 8, 32 / 27, 6 / 5, 5 / 4, 81 / 64, 4 / 3, 27 / 20,
  45 / 32, 729 / 512, 3 / 2, 128 / 81, 8 / 5, 5 / 3, 27 / 16, 16 / 9, 9 / 5, 15 / 8, 243 / 128,
]

/** Which shruti (0 based) each swarasthana sits on in the usual assignment (Sa=1 ... Ni=22). */
export const SWARA_SHRUTI_INDEX: readonly number[] = [0, 2, 4, 6, 7, 9, 11, 13, 15, 16, 18, 20]

export const cents = (ratio: number) => 1200 * Math.log2(ratio)
export const centsBetweenHz = (a: number, b: number) => 1200 * Math.log2(b / a)

const mod12 = (n: number) => ((n % 12) + 12) % 12

/** Frequency ratio to Sa of semitone `semi` above Sa (any integer, octaves wrap). */
export function swaraRatio(semi: number, mode: Intonation = 'just'): number {
  const oct = Math.floor(semi / 12)
  const i = mod12(semi)
  const r = mode === 'just' ? SWARASTHANAS[i].just : Math.pow(2, i / 12)
  return r * Math.pow(2, oct)
}

/** Frequency of semitone `semi` above Sa, given Sa in Hz. */
export function swaraHz(saHz: number, semi: number, mode: Intonation = 'just'): number {
  return saHz * swaraRatio(semi, mode)
}

/** Sa in Hz from a MIDI note and the A4 reference (default 440). */
export function saHzFromMidi(saMidi: number, a4 = 440): number {
  return a4 * Math.pow(2, (saMidi - 69) / 12)
}

/** Sa (madhya) MIDI note used by the tools for a pitch class 0..11 (C3..B3). */
export const saMidiFor = (pc: number) => 48 + mod12(pc)

export type Octave = 'mandra' | 'madhya' | 'tar'
export const octaveOf = (semi: number): Octave => {
  const o = Math.floor(semi / 12)
  return o < 0 ? 'mandra' : o > 0 ? 'tar' : 'madhya'
}

/** Plain-text swara name. Octave: lower "," and upper "'" marks are appended for display. */
export function swaraName(semi: number, withOctave = false): string {
  const n = SWARASTHANAS[mod12(semi)].name
  if (!withOctave) return n
  const o = Math.floor(semi / 12)
  return o === 0 ? n : o < 0 ? `${n}${','.repeat(-o)}` : `${n}${"'".repeat(o)}`
}

export interface SwaraMatch {
  /** Semitone above Sa within the octave, 0..11. */
  semi: number
  /** Whole octaves above (+) or below (-) the madhya Sa. */
  octave: number
  /** Absolute semitone offset from Sa (semi + 12 * octave). */
  abs: number
  /** Signed cents of the input above the matched swara's pitch in the chosen intonation. */
  cents: number
  name: string
  hz: number
}

/** Name the swara nearest to `hz`, relative to Sa, in the chosen intonation. */
export function nameFromFreq(hz: number, saHz: number, mode: Intonation = 'just'): SwaraMatch {
  const rel = 1200 * Math.log2(hz / saHz) // cents above Sa
  const oct0 = Math.floor(rel / 1200)
  let best = { abs: 0, d: Infinity }
  for (let o = oct0 - 1; o <= oct0 + 1; o++) {
    for (let i = 0; i < 12; i++) {
      const abs = i + 12 * o
      const d = rel - cents(swaraRatio(abs, mode))
      if (Math.abs(d) < Math.abs(best.d)) best = { abs, d }
    }
  }
  const semi = mod12(best.abs)
  return {
    semi,
    octave: Math.floor(best.abs / 12),
    abs: best.abs,
    cents: best.d,
    name: SWARASTHANAS[semi].name,
    hz: swaraHz(saHz, best.abs, mode),
  }
}

/** Name the swara of a MIDI note (equal-tempered semitone) relative to Sa as a MIDI note. */
export function nameFromMidi(midi: number, saMidi: number): { semi: number; octave: number; abs: number; name: string } {
  const abs = Math.round(midi) - saMidi
  const semi = mod12(abs)
  return { semi, octave: Math.floor(abs / 12), abs, name: SWARASTHANAS[semi].name }
}

/** Tala-free helper: Sa names for the 12 Sa choices, with the Western pitch class. */
export const SA_CHOICES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

/** Compact swara notation parser used by the raga data: S r R g G m M P d D n N, "'" = upper octave, "," = lower. */
const NOTATION: Record<string, number> = { S: 0, r: 1, R: 2, g: 3, G: 4, m: 5, M: 6, P: 7, d: 8, D: 9, n: 10, N: 11 }
export function parseSwaras(src: string): number[] {
  const out: number[] = []
  for (const tok of src.trim().split(/\s+/)) {
    if (!tok) continue
    const base = NOTATION[tok[0]]
    if (base === undefined) throw new Error(`Bad swara token "${tok}"`)
    let semi = base
    for (const ch of tok.slice(1)) semi += ch === "'" ? 12 : ch === ',' ? -12 : 0
    out.push(semi)
  }
  return out
}

/** Pakad phrases are separated by "/" in the data. */
export function parsePhrases(src: string): number[][] {
  return src.split('/').map(parseSwaras).filter((p) => p.length)
}
