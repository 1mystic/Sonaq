/** Pitch tracking and TD-PSOLA pitch shifting. Pure (no DOM), usable in a Worker or Node. */
import { PitchDetector } from 'pitchy'

export interface PitchTrack {
  /** Fractional MIDI per frame (frame i is centred at i / hz seconds), null when unvoiced. */
  midi: (number | null)[]
  /** Period in samples per frame, null when unvoiced. */
  periods: (number | null)[]
  rms: number[]
}

const WIN = 2048
const FMIN = 60
const FMAX = 1400
const CLARITY = 0.85

const hzToMidi = (f: number) => 69 + 12 * Math.log2(f / 440)

/** Generator form: yields progress 0..1 and returns the track. Drive it sync or async. */
export function* trackPitchGen(x: Float32Array, sr: number, hz = 100): Generator<number, PitchTrack> {
  const hop = sr / hz
  const n = Math.max(0, Math.floor(x.length / hop) + 1)
  const det = PitchDetector.forFloat32Array(WIN)
  det.minVolumeDecibels = -55
  const buf = new Float32Array(WIN)
  const rawMidi: (number | null)[] = new Array(n).fill(null)
  const rms: number[] = new Array(n).fill(0)
  for (let i = 0; i < n; i++) {
    const c = Math.round(i * hop)
    const s0 = c - WIN / 2
    for (let k = 0; k < WIN; k++) {
      const j = s0 + k
      buf[k] = j >= 0 && j < x.length ? x[j] : 0
    }
    // rms over the central hop
    let e = 0
    const h = Math.max(8, Math.round(hop))
    for (let k = WIN / 2 - h / 2; k < WIN / 2 + h / 2; k++) e += buf[Math.round(k)] ** 2
    rms[i] = Math.sqrt(e / h)
    if (rms[i] > 0.002) {
      const [f, cl] = det.findPitch(buf, sr)
      if (cl >= CLARITY && f >= FMIN && f <= FMAX) rawMidi[i] = hzToMidi(f)
    }
    if ((i & 255) === 255) yield i / n
  }
  // octave-error repair against the median of neighbours
  const midi: (number | null)[] = rawMidi.slice()
  for (let i = 0; i < n; i++) {
    const m = rawMidi[i]
    if (m === null) continue
    const nb: number[] = []
    for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++) {
      const v = rawMidi[k]
      if (v !== null) nb.push(v)
    }
    if (nb.length < 3) continue
    nb.sort((a, b) => a - b)
    const med = nb[nb.length >> 1]
    const d = m - med
    if (Math.abs(d) > 5) {
      const fixed = m - 12 * Math.round(d / 12)
      midi[i] = Math.abs(fixed - med) <= 3 ? fixed : null
    }
  }
  // drop isolated voiced frames
  for (let i = 0; i < n; i++) {
    if (midi[i] !== null && (i === 0 || midi[i - 1] === null) && (i === n - 1 || midi[i + 1] === null)) midi[i] = null
  }
  const periods = midi.map((m) => (m === null ? null : sr / (440 * Math.pow(2, (m - 69) / 12))))
  return { midi, periods, rms }
}

function drive<T>(g: Generator<number, T>): T {
  for (;;) {
    const r = g.next()
    if (r.done) return r.value
  }
}
async function driveAsync<T>(g: Generator<number, T>, onProgress?: (f: number) => void): Promise<T> {
  for (;;) {
    const r = g.next()
    if (r.done) return r.value
    onProgress?.(r.value)
    await new Promise<void>((res) => setTimeout(res, 0))
  }
}

export function trackPitch(x: Float32Array, sr: number, hz = 100): PitchTrack {
  return drive(trackPitchGen(x, sr, hz))
}
export const trackPitchAsync = (x: Float32Array, sr: number, hz = 100, onProgress?: (f: number) => void) =>
  driveAsync(trackPitchGen(x, sr, hz), onProgress)

/** Generator form of the PSOLA shifter. Frame i is centred at i / hz seconds. */
export function* psolaShiftGen(x: Float32Array, sr: number, analysisMidi: (number | null)[], hz: number, ratioPerFrame: Float32Array): Generator<number, Float32Array> {
  const N = x.length
  const out = Float32Array.from(x)
  const nf = analysisMidi.length
  const fps = sr / hz
  // per-frame period (fill gaps up to 3 frames)
  const per = new Float32Array(nf)
  for (let i = 0; i < nf; i++) {
    const m = analysisMidi[i]
    per[i] = m === null ? 0 : sr / (440 * Math.pow(2, (m - 69) / 12))
  }
  const periodAt = (t: number): number => {
    const f = Math.min(nf - 1, Math.max(0, t / fps))
    const a = Math.floor(f)
    const b = Math.min(nf - 1, a + 1)
    const pa = per[a]
    const pb = per[b]
    if (pa && pb) return pa + (pb - pa) * (f - a)
    return pa || pb || 0
  }
  const ratioAt = (t: number): number => {
    const f = Math.min(nf - 1, Math.max(0, t / fps))
    const a = Math.floor(f)
    const b = Math.min(nf - 1, a + 1)
    const r = ratioPerFrame[a] + (ratioPerFrame[b] - ratioPerFrame[a]) * (f - a)
    return Math.min(2, Math.max(0.5, r || 1))
  }
  // voiced regions (runs of voiced frames, gaps <= 3 frames bridged)
  const regions: [number, number][] = []
  let i = 0
  while (i < nf) {
    if (analysisMidi[i] === null) { i++; continue }
    let j = i
    let last = i
    while (j < nf && j - last <= 3) { if (analysisMidi[j] !== null) last = j; j++ }
    regions.push([i, last])
    i = last + 1
  }
  // fill bridged gap periods
  for (const [a, b] of regions) {
    let prev = a
    for (let k = a + 1; k <= b; k++) {
      if (per[k]) {
        if (k - prev > 1) for (let q = prev + 1; q < k; q++) per[q] = per[prev] + ((per[k] - per[prev]) * (q - prev)) / (k - prev)
        prev = k
      }
    }
  }
  const acc = new Float32Array(N)
  const wsum = new Float32Array(N)
  let ri = 0
  for (const [fa, fb] of regions) {
    ri++
    const rs = Math.max(0, Math.round(fa * fps - fps / 2))
    const re = Math.min(N - 1, Math.round(fb * fps + fps / 2))
    if (re - rs < 64) continue
    // polarity: use the larger absolute peak
    let mx = 0
    let mn = 0
    for (let k = rs; k <= re; k++) { if (x[k] > mx) mx = x[k]; if (x[k] < mn) mn = x[k] }
    const sg = mx >= -mn ? 1 : -1
    // epoch marks
    const marks: number[] = []
    const T0 = periodAt(rs)
    if (!T0) continue
    let p = rs
    let best = -Infinity
    for (let k = rs; k < Math.min(re, rs + Math.round(T0 * 1.2)); k++) if (sg * x[k] > best) { best = sg * x[k]; p = k }
    // backward to region start then forward
    const back: number[] = []
    let q = p
    for (;;) {
      const T = periodAt(q) || T0
      const lo = Math.round(q - 1.3 * T)
      const hi = Math.round(q - 0.7 * T)
      if (hi < rs) break
      let bp = -1
      let bv = -Infinity
      for (let k = Math.max(rs, lo); k <= hi; k++) {
        const sc = sg * x[k] * (1 - 0.5 * Math.abs(q - k - T) / (0.3 * T))
        if (sc > bv) { bv = sc; bp = k }
      }
      if (bp < 0) break
      back.push(bp)
      q = bp
    }
    for (let k = back.length - 1; k >= 0; k--) marks.push(back[k])
    marks.push(p)
    q = p
    for (;;) {
      const T = periodAt(q) || T0
      const lo = Math.round(q + 0.7 * T)
      const hi = Math.round(q + 1.3 * T)
      if (lo > re) break
      let bp = -1
      let bv = -Infinity
      for (let k = lo; k <= Math.min(re, hi); k++) {
        const sc = sg * x[k] * (1 - 0.5 * Math.abs(k - q - T) / (0.3 * T))
        if (sc > bv) { bv = sc; bp = k }
      }
      if (bp < 0) break
      marks.push(bp)
      q = bp
    }
    if (marks.length < 3) continue
    const t0 = marks[0]
    const tEnd = marks[marks.length - 1]
    // synthesis
    let ts = t0
    let ai = 0
    let guard = 0
    while (ts <= tEnd && guard++ < 5e6) {
      while (ai + 1 < marks.length && Math.abs(marks[ai + 1] - ts) <= Math.abs(marks[ai] - ts)) ai++
      const m = marks[ai]
      const Ta = Math.max(20, Math.round(ai + 1 < marks.length ? marks[ai + 1] - m : m - marks[Math.max(0, ai - 1)]))
      const L = Math.min(Ta, 2400)
      const tsi = Math.round(ts)
      for (let k = -L; k < L; k++) {
        const src = m + k
        const dst = tsi + k
        if (src < 0 || src >= N || dst < 0 || dst >= N) continue
        const w = 0.5 + 0.5 * Math.cos((Math.PI * k) / L)
        acc[dst] += w * x[src]
        wsum[dst] += w
      }
      const T = periodAt(ts) || Ta
      ts += T / ratioAt(ts)
    }
    // crossfade synth into dry out
    const span = tEnd - t0
    const fade = Math.max(8, Math.min(Math.max(Math.round(2 * T0), Math.round(0.012 * sr)), span >> 1))
    for (let k = t0; k <= tEnd; k++) {
      const ws = wsum[k]
      if (ws < 1e-3) continue
      let w = 1
      if (k - t0 < fade) w = (k - t0) / fade
      else if (tEnd - k < fade) w = (tEnd - k) / fade
      out[k] = w * (acc[k] / ws) + (1 - w) * x[k]
    }
    if ((ri & 31) === 0) yield ri / regions.length
  }
  return out
}

export function psolaShift(x: Float32Array, sr: number, analysisMidi: (number | null)[], hz: number, ratioPerFrame: Float32Array): Float32Array {
  return drive(psolaShiftGen(x, sr, analysisMidi, hz, ratioPerFrame))
}
export const psolaShiftAsync = (x: Float32Array, sr: number, analysisMidi: (number | null)[], hz: number, ratioPerFrame: Float32Array, onProgress?: (f: number) => void) =>
  driveAsync(psolaShiftGen(x, sr, analysisMidi, hz, ratioPerFrame), onProgress)
