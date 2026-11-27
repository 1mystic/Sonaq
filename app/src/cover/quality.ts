/** Take quality gate and lead clean-up (de-ess, gentle compressor). Pure. */
import type { ReferenceContour } from '@/songs/types'
import type { TakeQuality } from './types'
import type { AlignInfo } from './align'

const median = (v: number[]) => (v.length ? v.slice().sort((a, b) => a - b)[v.length >> 1] : 0)
const fold12 = (d: number) => ((((d + 6) % 12) + 12) % 12) - 6

export function assessTake(
  midi: (number | null)[],
  rms: number[],
  notes: (number | null)[],
  hz: number,
  startSec: number,
  ref: ReferenceContour | undefined,
  transposeSemis: number,
  align: AlignInfo,
): TakeQuality {
  const issues: string[] = []
  const voiced: number[] = []
  for (let i = 0; i < midi.length; i++) if (midi[i] !== null) voiced.push(i)
  const voicedPct = midi.length ? Math.round((voiced.length / midi.length) * 100) : 0
  const rmsMed = median(voiced.map((i) => rms[i] ?? 0))
  const levelDb = rmsMed > 0 ? 20 * Math.log10(rmsMed) : -120
  let level: TakeQuality['level'] = 'ok'
  if (voiced.length < 20 || levelDb < -46 || voicedPct < 6) level = 'very-low'
  else if (levelDb < -38 || voicedPct < 15) level = 'low'
  if (level === 'very-low') issues.push('Your voice is very quiet. Move closer to the mic or sing louder, then record again.')
  else if (level === 'low') issues.push('Your voice is a little quiet. Moving closer to the mic gives cleaner tuning.')

  const cents: number[] = []
  for (const i of voiced) {
    const t = notes[i]
    if (t !== null && t !== undefined) cents.push(Math.abs((midi[i] as number) - t) * 100)
  }
  const medianCents = Math.round(median(cents))

  let sync: TakeQuality['sync'] = 'ok'
  let nearRefPct = 100
  if (ref && ref.track.length && voiced.length >= 20) {
    let n = 0
    let near = 0
    let g = 0
    for (const i of voiced) {
      const fi = Math.round((startSec + i / hz) * ref.hz)
      const r = fi >= 0 && fi < ref.track.length ? ref.track[fi] : null
      if (r === null || r === undefined) continue
      const d = fold12((midi[i] as number) - (r + transposeSemis))
      n++
      if (Math.abs(d) <= 3) near++
      g += Math.exp(-(d * d) / 2)
    }
    if (n >= 15) {
      nearRefPct = Math.round((near / n) * 100)
      const gauss = g / n
      const ambiguous = align.best > 0 && align.best < align.runnerUp * 1.08
      if (gauss < 0.3 && near / n < 0.75) sync = 'off'
      else if ((gauss < 0.45 && near / n < 0.85) || (ambiguous && gauss < 0.55)) sync = 'loose'
    }
  }
  if (sync === 'off') issues.push('Your take drifts from the song timing. Try the sync nudge, or record again with headphones.')
  else if (sync === 'loose') issues.push('Your timing is a little loose against the song. The sync nudge can help.')
  return { level, voicedPct, levelDb: Math.round(levelDb), sync, medianCents, nearRefPct, limited: false, issues }
}

/** Light de-esser: attenuates the high band only when it dominates the full-band level. */
export function deEss(x: Float32Array, sr: number): Float32Array {
  const out = new Float32Array(x.length)
  const a = 1 - Math.exp((-2 * Math.PI * 5500) / sr)
  const ea = 1 - Math.exp(-1 / (0.003 * sr))
  const er = 1 - Math.exp(-1 / (0.04 * sr))
  let lp = 0
  let es = 0
  let ef = 0
  let g = 1
  for (let i = 0; i < x.length; i++) {
    const v = x[i]
    lp += a * (v - lp)
    const hp = v - lp
    const ps = hp * hp
    const pf = v * v
    es += (ps > es ? ea : er) * (ps - es)
    ef += (pf > ef ? ea : er) * (pf - ef)
    const r = es / (ef + 1e-10)
    const want = r > 0.35 && ef > 1e-6 ? Math.max(0.5, Math.pow(0.35 / r, 0.5)) : 1
    g += (want < g ? 0.2 : 0.01) * (want - g)
    out[i] = lp + hp * g
  }
  return out
}

/** Gentle feed-forward compressor (2:1 above -26 dB) with capped make-up so quiet phrases come up. */
export function gentleCompress(x: Float32Array, sr: number): Float32Array {
  const out = new Float32Array(x.length)
  const ca = 1 - Math.exp(-1 / (0.012 * sr))
  const cr = 1 - Math.exp(-1 / (0.18 * sr))
  const thr = -26
  const ratio = 2
  const makeup = Math.pow(10, 3 / 20)
  let env = 0
  let g = 1
  for (let i = 0; i < x.length; i++) {
    const p = x[i] * x[i]
    env += (p > env ? ca : cr) * (p - env)
    const db = 10 * Math.log10(env + 1e-12)
    const over = db - thr
    const gdb = over > 0 ? -over * (1 - 1 / ratio) : 0
    const want = Math.pow(10, gdb / 20)
    g += (want < g ? 0.02 : 0.002) * (want - g)
    out[i] = x[i] * g * makeup
  }
  return out
}
