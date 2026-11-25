/** Target-pitch construction for the vocal corrector. Pure. */
import type { ReferenceContour } from '@/songs/types'
import type { CoverSettings } from './types'

export interface KeyInfo {
  tonic: number
  mode: 'major' | 'minor'
}

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const MINOR = [0, 2, 3, 5, 7, 8, 10]
const mod = (a: number, n: number) => ((a % n) + n) % n

/** Accepts "C major", "A# minor", "Bb", "F#m", "Am"... Defaults to C major. */
export function parseKey(keyGuess: string | undefined | null): KeyInfo {
  const m = /^\s*([A-Ga-g])\s*([#b♯♭]?)\s*(.*)$/.exec(keyGuess ?? '')
  if (!m) return { tonic: 0, mode: 'major' }
  let t = NAMES[m[1].toUpperCase()]
  if (m[2] === '#' || m[2] === '♯') t += 1
  else if (m[2]) t -= 1
  const rest = m[3].trim().toLowerCase()
  const minor = rest.startsWith('min') || (rest.startsWith('m') && !rest.startsWith('maj'))
  return { tonic: mod(t, 12), mode: minor ? 'minor' : 'major' }
}

export const asKey = (k: string | KeyInfo): KeyInfo => (typeof k === 'string' ? parseKey(k) : k)
export const transposeKey = (k: KeyInfo, semis: number): KeyInfo => ({ tonic: mod(k.tonic + Math.round(semis), 12), mode: k.mode })

const scaleOf = (k: KeyInfo) => (k.mode === 'minor' ? MINOR : MAJOR)
/** Pitch of a position on the infinite scale ladder (7 degrees per octave, MIDI note numbers, C-based pitch classes). */
function ladderPitch(L: number, k: KeyInfo): number {
  const s = scaleOf(k)
  return k.tonic + 12 * Math.floor(L / 7) + s[mod(L, 7)]
}
/** Ladder index nearest to a fractional MIDI value. */
function nearestLadder(m: number, k: KeyInfo): number {
  const base = Math.floor((m - k.tonic) / 12) * 7
  let best = base
  let bd = Infinity
  for (let L = base - 1; L <= base + 14; L++) {
    const d = Math.abs(ladderPitch(L, k) - m)
    if (d < bd) { bd = d; best = L }
  }
  return best
}
export const nearestScaleNote = (m: number, key: string | KeyInfo) => ladderPitch(nearestLadder(m, asKey(key)), asKey(key))

/** Diatonic harmony: shifts the (corrected) target by `steps` scale degrees in key. Keeps small deviations (vibrato). */
export function harmonyTargets(target: (number | null)[], steps: number, key: string | KeyInfo): (number | null)[] {
  const k = asKey(key)
  return target.map((t) => {
    if (t === null) return null
    const L = nearestLadder(t, k)
    const dev = Math.max(-0.5, Math.min(0.5, t - ladderPitch(L, k)))
    return ladderPitch(L + steps, k) + dev
  })
}

/** Share (0..100) of frames where both are voiced and within `tol` semitones. */
export function inTunePct(a: (number | null)[], b: (number | null)[], tol = 0.5): number {
  let n = 0
  let ok = 0
  for (let i = 0; i < a.length; i++) {
    const x = a[i]
    const y = b[i]
    if (x === null || y === null || x === undefined || y === undefined) continue
    n++
    if (Math.abs(x - y) <= tol) ok++
  }
  return n ? Math.round((ok / n) * 100) : 0
}

export interface TuneResult {
  /** Raw note targets per frame (before strength / speed / vibrato rules). */
  notes: (number | null)[]
  /** Final desired pitch per frame (what the corrected voice should sound at). */
  final: (number | null)[]
}

/** Zero-phase two-pass one-pole lowpass over a voiced run. */
function lowpass(v: number[], fc: number, hz: number): number[] {
  const a = 1 - Math.exp((-2 * Math.PI * fc) / hz)
  const o = v.slice()
  for (let i = 1; i < o.length; i++) o[i] = o[i - 1] + a * (o[i] - o[i - 1])
  for (let i = o.length - 2; i >= 0; i--) o[i] = o[i + 1] + a * (o[i] - o[i + 1])
  return o
}

export function tuneCurve(
  midi: (number | null)[],
  hz: number,
  songStartSec: number,
  settings: CoverSettings,
  ref: ReferenceContour | undefined,
  transposeSemis: number,
  key: string | KeyInfo,
): TuneResult {
  // key is the song's ORIGINAL key; it is transposed by transposeSemis here.
  const k = transposeKey(asKey(key), transposeSemis)
  const n = midi.length
  const notes: (number | null)[] = new Array(n).fill(null)
  let cur: number | null = null
  let gap = 99
  for (let i = 0; i < n; i++) {
    const m = midi[i]
    if (m === null) {
      gap++
      if (gap > 4) cur = null
      continue
    }
    if (gap > 4) cur = null
    gap = 0
    let snap: number
    const nearest = (): number => {
      if (settings.target === 'chromatic') return Math.round(m)
      return ladderPitch(nearestLadder(m, k), k)
    }
    let note: number | null = null
    if (settings.target === 'melody' && ref) {
      const t = songStartSec + i / hz
      const fi = Math.round(t * ref.hz)
      const r = fi >= 0 && fi < ref.track.length ? ref.track[fi] : null
      if (r !== null && r !== undefined) {
        const rt = Math.round(r + transposeSemis)
        const oct = rt + 12 * Math.round((m - rt) / 12)
        if (Math.abs(m - oct) <= 2.5) note = oct
      }
    }
    if (note === null) {
      snap = nearest()
      if (cur !== null && snap !== cur && Math.abs(m - cur) - Math.abs(m - snap) < 0.3) snap = cur
      note = snap
    }
    cur = note
    notes[i] = note
  }

  const strength = Math.max(0, Math.min(1, settings.strength))
  const final: (number | null)[] = new Array(n).fill(null)
  const keep = Math.max(0, settings.keepVibratoCents) / 100
  const tau = settings.speedMs / 1000
  const beta = tau <= 0 ? 1 : 1 - Math.exp(-1 / (hz * tau))
  let i = 0
  while (i < n) {
    if (midi[i] === null) { i++; continue }
    let j = i
    while (j < n && midi[j] !== null) j++
    const run = midi.slice(i, j) as number[]
    const slow = lowpass(run, 4, hz)
    let cs = 0
    for (let q = 0; q < run.length; q++) {
      const m = run[q]
      const note = notes[i + q] as number
      const fast = m - slow[q]
      const excess = fast - Math.max(-keep, Math.min(keep, fast))
      const want = strength * (note - slow[q])
      cs = q === 0 ? want : cs + beta * (want - cs)
      final[i + q] = m + cs - strength * excess
    }
    i = j
  }
  return { notes, final }
}

export function buildTargets(
  midi: (number | null)[],
  hz: number,
  songStartSec: number,
  settings: CoverSettings,
  ref: ReferenceContour | undefined,
  transposeSemis: number,
  key: string | KeyInfo,
): (number | null)[] {
  return tuneCurve(midi, hz, songStartSec, settings, ref, transposeSemis, key).final
}

/** Per-frame shift ratios (2^((target - midi)/12)); 1 where unvoiced. */
export function ratiosFromTargets(midi: (number | null)[], target: (number | null)[]): Float32Array {
  const r = new Float32Array(midi.length).fill(1)
  for (let i = 0; i < midi.length; i++) {
    const m = midi[i]
    const t = target[i]
    if (m !== null && t !== null) r[i] = Math.min(2, Math.max(0.5, Math.pow(2, (t - m) / 12)))
  }
  return r
}
