/** Estimates the recording offset against the reference melody. Pure. */
import type { ReferenceContour } from '@/songs/types'

/** Returns ms to ADD to recStartSec so sung frames line up with the reference (0 when unsure). */
export function autoAlign(midi: (number | null)[], hz: number, recStartSec: number, ref: ReferenceContour | undefined, transposeSemis: number): number {
  return autoAlignInfo(midi, hz, recStartSec, ref, transposeSemis).ms
}

export interface AlignInfo {
  ms: number
  /** Peak score and the best score at least 150 ms away from it. */
  best: number
  runnerUp: number
}

export function autoAlignInfo(midi: (number | null)[], hz: number, recStartSec: number, ref: ReferenceContour | undefined, transposeSemis: number): AlignInfo {
  const none: AlignInfo = { ms: 0, best: 0, runnerUp: 0 }
  if (!ref || !ref.track.length) return none
  const idx: number[] = []
  for (let i = 0; i < midi.length; i += 2) if (midi[i] !== null) idx.push(i)
  if (idx.length < 30) return none
  const scores: number[] = []
  const offs: number[] = []
  for (let d = -600; d <= 600; d += 10) {
    let s = 0
    for (const i of idx) {
      const t = recStartSec + d / 1000 + i / hz
      const fi = Math.round(t * ref.hz)
      if (fi < 0 || fi >= ref.track.length) continue
      const r = ref.track[fi]
      if (r === null) continue
      const diff = mod12((midi[i] as number) - (r + transposeSemis))
      s += Math.exp(-(diff * diff) / 2)
    }
    scores.push(s / idx.length)
    offs.push(d)
  }
  let bi = 0
  for (let i = 1; i < scores.length; i++) if (scores[i] > scores[bi]) bi = i
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length
  const best = scores[bi]
  let runnerUp = 0
  for (let i = 0; i < scores.length; i++) if (Math.abs(offs[i] - offs[bi]) >= 150 && scores[i] > runnerUp) runnerUp = scores[i]
  if (best < 0.12 || best < mean * 1.25) return { ms: 0, best, runnerUp }
  let sw = 0
  let sd = 0
  for (let i = Math.max(0, bi - 6); i <= Math.min(scores.length - 1, bi + 6); i++) {
    if (scores[i] >= best * 0.97) { sw += 1; sd += offs[i] }
  }
  return { ms: Math.round(sd / sw), best, runnerUp }
}

function mod12(d: number): number {
  return ((((d + 6) % 12) + 12) % 12) - 6
}
