/** Estimates the recording offset against the reference melody. Pure. */
import type { ReferenceContour } from '@/songs/types'

/** Returns ms to ADD to recStartSec so sung frames line up with the reference (0 when unsure). */
export function autoAlign(midi: (number | null)[], hz: number, recStartSec: number, ref: ReferenceContour | undefined, transposeSemis: number): number {
  if (!ref || !ref.track.length) return 0
  const idx: number[] = []
  for (let i = 0; i < midi.length; i += 2) if (midi[i] !== null) idx.push(i)
  if (idx.length < 30) return 0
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
  if (best < 0.12 || best < mean * 1.25) return 0
  let sw = 0
  let sd = 0
  for (let i = Math.max(0, bi - 6); i <= Math.min(scores.length - 1, bi + 6); i++) {
    if (scores[i] >= best * 0.97) { sw += 1; sd += offs[i] }
  }
  return Math.round(sd / sw)
}

function mod12(d: number): number {
  return ((((d + 6) % 12) + 12) % 12) - 6
}
