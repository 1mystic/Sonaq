/* Curated chord data. Guitar strings are listed low E to high e; ukulele strings are re-entrant G C E A.
   Frets: -1 = muted, 0 = open, n = fret number (absolute). Open-position voicings are curated; movable shapes
   are curated "templates" written in open position with a root pitch class and shifted up the neck. */
import type { NoteName } from '@/types'

export type Quality = 'maj' | 'min' | '7' | 'maj7' | 'm7' | 'sus2' | 'sus4' | 'dim' | 'aug' | 'add9'
export const QUALITIES: { id: Quality; label: string; symbol: string; intervals: number[] }[] = [
  { id: 'maj', label: 'maj', symbol: '', intervals: [0, 4, 7] },
  { id: 'min', label: 'min', symbol: 'm', intervals: [0, 3, 7] },
  { id: '7', label: '7', symbol: '7', intervals: [0, 4, 7, 10] },
  { id: 'maj7', label: 'maj7', symbol: 'maj7', intervals: [0, 4, 7, 11] },
  { id: 'm7', label: 'm7', symbol: 'm7', intervals: [0, 3, 7, 10] },
  { id: 'sus2', label: 'sus2', symbol: 'sus2', intervals: [0, 2, 7] },
  { id: 'sus4', label: 'sus4', symbol: 'sus4', intervals: [0, 5, 7] },
  { id: 'dim', label: 'dim', symbol: 'dim', intervals: [0, 3, 6] },
  { id: 'aug', label: 'aug', symbol: 'aug', intervals: [0, 4, 8] },
  { id: 'add9', label: 'add9', symbol: 'add9', intervals: [0, 4, 7, 14] },
]

export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const

export interface Voicing {
  /** One entry per string. */
  frets: number[]
  /** First fret shown in the diagram (1 = nut shown). */
  baseFret: number
  barre?: { fret: number; from: number; to: number }
}

export type InstrumentKind = 'guitar' | 'ukulele'
/** Open-string MIDI notes. */
export const OPEN_MIDI: Record<InstrumentKind, number[]> = {
  guitar: [40, 45, 50, 55, 59, 64],
  ukulele: [67, 60, 64, 69],
}
const OPEN_PC: Record<InstrumentKind, number[]> = {
  guitar: OPEN_MIDI.guitar.map((m) => m % 12),
  ukulele: OPEN_MIDI.ukulele.map((m) => m % 12),
}

const mod12 = (n: number) => ((n % 12) + 12) % 12

/* ---------- Guitar ---------- */
/** Curated open-position voicings that differ from (or beat) the generic shapes. */
const GUITAR_OPEN: Record<string, number[]> = {
  '0:maj': [-1, 3, 2, 0, 1, 0], '0:7': [-1, 3, 2, 3, 1, 0], '0:maj7': [-1, 3, 2, 0, 0, 0], '0:add9': [-1, 3, 2, 0, 3, 0],
  '0:sus2': [-1, 3, 0, 0, 1, 0], '0:sus4': [-1, 3, 3, 0, 1, 1], '0:aug': [-1, 3, 2, 1, 1, 0],
  '2:maj': [-1, -1, 0, 2, 3, 2], '2:min': [-1, -1, 0, 2, 3, 1], '2:7': [-1, -1, 0, 2, 1, 2], '2:maj7': [-1, -1, 0, 2, 2, 2],
  '2:m7': [-1, -1, 0, 2, 1, 1], '2:sus2': [-1, -1, 0, 2, 3, 0], '2:sus4': [-1, -1, 0, 2, 3, 3], '2:add9': [-1, 5, 4, 2, 3, 0],
  '2:dim': [-1, -1, 0, 1, 3, 1], '2:aug': [-1, -1, 0, 3, 3, 2],
  '7:maj': [3, 2, 0, 0, 0, 3], '7:7': [3, 2, 0, 0, 0, 1], '7:maj7': [3, 2, 0, 0, 0, 2], '7:sus2': [3, -1, 0, 2, 3, 3],
  '7:sus4': [3, 3, 0, 0, 1, 3], '7:add9': [3, 2, 0, 2, 0, 3], '7:dim': [-1, -1, 5, 3, 2, 3],
}

interface Tpl { root: number; rel: number[] } // root = string index carrying the root; rel = fret offsets (-1 mute)
const E = (rel: number[]): Tpl => ({ root: 0, rel })
const A = (rel: number[]): Tpl => ({ root: 1, rel })
const D = (rel: number[]): Tpl => ({ root: 2, rel })
const GUITAR_TPL: Record<Quality, Tpl[]> = {
  maj: [E([0, 2, 2, 1, 0, 0]), A([-1, 0, 2, 2, 2, 0])],
  min: [E([0, 2, 2, 0, 0, 0]), A([-1, 0, 2, 2, 1, 0])],
  '7': [E([0, 2, 0, 1, 0, 0]), A([-1, 0, 2, 0, 2, 0])],
  maj7: [E([0, 2, 1, 1, 0, 0]), A([-1, 0, 2, 1, 2, 0])],
  m7: [E([0, 2, 0, 0, 0, 0]), A([-1, 0, 2, 0, 1, 0])],
  sus2: [A([-1, 0, 2, 2, 0, 0])],
  sus4: [E([0, 2, 2, 2, 0, 0]), A([-1, 0, 2, 2, 3, 0])],
  dim: [A([-1, 0, 1, 2, 1, -1]), D([-1, -1, 0, 1, 3, 1])],
  aug: [E([0, 3, 2, 1, 1, 0]), D([-1, -1, 0, 3, 3, 2])],
  add9: [A([-1, 0, 2, 4, 2, 0])],
}

/* ---------- Ukulele (open-position shapes with their root pitch class; shifted up as movable shapes) ---------- */
interface UTpl { root: number; frets: number[] }
const U = (root: number, frets: number[]): UTpl => ({ root, frets })
const UKE_TPL: Record<Quality, UTpl[]> = {
  maj: [U(0, [0, 0, 0, 3]), U(9, [2, 1, 0, 0]), U(5, [2, 0, 1, 0]), U(7, [0, 2, 3, 2]), U(2, [2, 2, 2, 0])],
  min: [U(0, [0, 3, 3, 3]), U(9, [2, 0, 0, 0]), U(2, [2, 2, 1, 0]), U(4, [0, 4, 3, 2]), U(7, [0, 2, 3, 1]), U(5, [1, 0, 1, 3])],
  '7': [U(0, [0, 0, 0, 1]), U(7, [0, 2, 1, 2]), U(9, [0, 1, 0, 0]), U(2, [2, 0, 2, 0]), U(4, [1, 2, 0, 2])],
  maj7: [U(0, [0, 0, 0, 2]), U(9, [1, 1, 0, 0]), U(7, [0, 2, 2, 2]), U(2, [2, 2, 2, 4])],
  m7: [U(0, [3, 3, 3, 3]), U(9, [0, 0, 0, 0]), U(2, [2, 2, 1, 3]), U(4, [0, 2, 0, 2])],
  sus2: [U(0, [0, 2, 3, 3]), U(2, [2, 2, 0, 0])],
  sus4: [U(0, [0, 0, 1, 3]), U(2, [2, 2, 3, 0]), U(9, [2, 2, 0, 0]), U(7, [0, 2, 3, 3])],
  dim: [0, 3, 6, 9].map((r) => U(r, [2, 3, 2, 3])), // dim7 voicing (symmetrical)
  aug: [0, 4, 8].map((r) => U(r, [1, 0, 0, 3])),
  add9: [U(0, [0, 2, 0, 3])],
}

function finish(frets: number[]): Voicing {
  const fretted = frets.filter((f) => f > 0)
  const max = fretted.length ? Math.max(...fretted) : 0
  const min = fretted.length ? Math.min(...fretted) : 1
  const baseFret = max <= 5 ? 1 : min
  // Barre: lowest fret appears 2+ times, and no open strings are played.
  let barre: Voicing['barre']
  const played = frets.filter((f) => f >= 0)
  if (min > 0 && played.length && !played.includes(0)) {
    const idx = frets.map((f, i) => (f === min ? i : -1)).filter((i) => i >= 0)
    if (idx.length >= 2) barre = { fret: min, from: idx[0], to: idx[idx.length - 1] }
  }
  return { frets, baseFret, barre }
}

/** Chord shape for a root pitch class (0 = C) and quality on guitar or ukulele. */
export function voicingFor(kind: InstrumentKind, pc: number, q: Quality): Voicing {
  if (kind === 'guitar') {
    const open = GUITAR_OPEN[`${pc}:${q}`]
    if (open) return finish(open)
    let best: { f: number; tpl: Tpl } | null = null
    for (const tpl of GUITAR_TPL[q]) {
      const f = mod12(pc - OPEN_PC.guitar[tpl.root])
      if (!best || f < best.f) best = { f, tpl }
    }
    const { f, tpl } = best!
    return finish(tpl.rel.map((r) => (r < 0 ? -1 : r + f)))
  }
  let best: { f: number; tpl: UTpl } | null = null
  for (const tpl of UKE_TPL[q]) {
    const f = mod12(pc - tpl.root)
    if (!best || f < best.f) best = { f, tpl }
  }
  const { f, tpl } = best!
  return finish(tpl.frets.map((r) => r + f))
}

/** MIDI notes sounding for a voicing (low string first), with optional capo. */
export function voicingMidi(kind: InstrumentKind, v: Voicing, capo = 0): number[] {
  const out: number[] = []
  v.frets.forEach((f, i) => { if (f >= 0) out.push(OPEN_MIDI[kind][i] + f + capo) })
  return out
}

const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
export const pcName = (pc: number, flats = false) => (flats ? FLAT : SHARP)[mod12(pc)]
export const pcOfRoot = (r: string) => SHARP.indexOf(r) >= 0 ? SHARP.indexOf(r) : FLAT.indexOf(r)

/** Piano voicing: note names starting from the root in octave 3 (stacked upward). */
export function pianoNotes(pc: number, q: Quality, octave = 3): NoteName[] {
  const base = 12 * (octave + 1) + pc
  const flats = [1, 3, 5, 6, 8, 10].includes(pc) && pcName(pc, true).includes('b')
  const names = flats ? FLAT : SHARP
  return QUALITIES.find((x) => x.id === q)!.intervals.map((i) => {
    const m = base + i
    return `${names[mod12(m)]}${Math.floor(m / 12) - 1}` as NoteName
  })
}
