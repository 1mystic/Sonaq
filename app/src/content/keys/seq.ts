import type { SeqItem } from './types'

/* Note helpers + the sequence format: space separated tokens, "C4:2" = C4 for 2 beats, "R:1" = rest, "+" joins chord notes. */

export const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
export const SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'Ma′', 'Pa', 'dha', 'Dha', 'ni', 'Ni']
const LET: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const DIA: Record<string, number> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 }
const NRE = /^([A-G])(#|b)?(-?\d)$/

export const mod12 = (m: number) => ((m % 12) + 12) % 12
export const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(mod12(m))
export const pcName = (m: number) => SHARP[mod12(m)]
export const pretty = (s: string) => s.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭')
export const nameOf = (m: number) => pcName(m) + (Math.floor(m / 12) - 1)

export function toMidi(n: string): number | null {
  const r = NRE.exec(n)
  if (!r) return null
  return (+r[3] + 1) * 12 + LET[r[1]] + (r[2] === '#' ? 1 : r[2] === 'b' ? -1 : 0)
}
/** Diatonic position (octave*7 + letter index), used for staff placement. */
export function dia(n: string): number {
  const r = NRE.exec(n)
  return r ? +r[3] * 7 + DIA[r[1]] : 0
}
export function accidental(n: string): '#' | 'b' | '' {
  const r = NRE.exec(n)
  return (r?.[2] as '#' | 'b' | undefined) ?? ''
}

export function sargamOf(m: number): string { return SARGAM[mod12(m)] }
export function labelOf(m: number, mode: 'none' | 'names' | 'sargam'): string {
  return mode === 'sargam' ? sargamOf(m) : mode === 'names' ? pretty(pcName(m)) : ''
}

/** Parse "C4 D4:2 R:1 | E4" into items. Bar lines ("|") are ignored. */
export function parseSeq(str: string): SeqItem[] {
  return str.trim().split(/\s+/).filter((t) => t && t !== '|').map((t) => {
    const [n, d] = t.split(':')
    return { n, d: d ? parseFloat(d) : 1, m: n === 'R' ? null : toMidi(n) }
  })
}

export interface Step { notes: number[]; text: string; finger?: string }
/** Parse a play-task sequence ("C4+E4+G4 A3") into steps of one or more simultaneous MIDI notes. */
export function parseSteps(str: string, fingers?: string): Step[] {
  const fs = fingers ? fingers.split(/\s+/) : []
  return str.trim().split(/\s+/).filter(Boolean).map((t, i) => {
    const parts = t.split('+')
    return { notes: parts.map((p) => toMidi(p) ?? 60), text: parts.map((p) => pretty(p.replace(/-?\d+$/, ''))).join('·'), finger: fs[i] }
  })
}

/** Bar bookkeeping: which items start a bar, and the bar index (for chord symbols). */
export function barInfo(items: SeqItem[], time: [number, number] | undefined, pickup?: number): { start: boolean; bar: number }[] {
  if (!time) return items.map(() => ({ start: false, bar: -1 }))
  const len = (time[0] * 4) / time[1]
  let acc = pickup ? len - pickup : 0
  let bar = pickup ? -1 : 0
  let starting = !pickup
  return items.map((it) => {
    const o = { start: starting, bar }
    starting = false
    acc += it.d
    if (acc >= len - 1e-6) { acc = Math.max(0, acc - len); bar++; starting = true }
    return o
  })
}

/** Smallest whole-octave key range containing all notes (at least minSpan semitones). */
export function rangeFor(midis: number[], minSpan = 24): { lo: number; hi: number } {
  const lo = Math.min(...midis), hi = Math.max(...midis)
  const s = Math.floor(lo / 12) * 12
  let e = Math.ceil((hi + 1) / 12) * 12
  if (e - s < minSpan) e = s + minSpan
  return { lo: s, hi: e }
}
