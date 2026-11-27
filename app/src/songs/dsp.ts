/**
 * Pure, DOM-free song analysis (runs in a Worker, the main thread or Node).
 * Tempo: spectral-flux onset envelope + autocorrelation + comb refinement.
 * Key: peak-picked chroma against Krumhansl-Kessler profiles.
 * Melody: pitchy on a band-limited signal with a strict clarity gate and median smoothing.
 */
import { PitchDetector } from 'pitchy'
import type { ContourSource, MelodyNote, Phrase, RangeFit, ReferenceContour } from './types'

export const CONTOUR_HZ = 20
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export const midiName = (m: number) => {
  const r = Math.round(m)
  return `${SHARPS[((r % 12) + 12) % 12]}${Math.floor(r / 12) - 1}`
}
const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440)

/* ---------------- helpers ---------------- */
export function toMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0].slice()
  const n = channels[0].length
  const out = new Float32Array(n)
  for (const ch of channels) for (let i = 0; i < n; i++) out[i] += ch[i] / channels.length
  return out
}

export function computePeaks(mono: Float32Array, n = 1200): number[] {
  const out: number[] = new Array(n).fill(0)
  const step = mono.length / n
  let max = 1e-6
  for (let b = 0; b < n; b++) {
    const s = Math.floor(b * step)
    const e = Math.min(mono.length, Math.max(s + 1, Math.floor((b + 1) * step)))
    let m = 0
    for (let i = s; i < e; i += Math.max(1, Math.floor((e - s) / 64))) m = Math.max(m, Math.abs(mono[i]))
    out[b] = m
    if (m > max) max = m
  }
  return out.map((v) => Math.round((v / max) * 100) / 100)
}

function decimate(x: Float32Array, sr: number, target: number): { data: Float32Array; sr: number } {
  const f = Math.max(1, Math.round(sr / target))
  if (f === 1) return { data: x, sr }
  const n = Math.floor(x.length / f)
  const d = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0
    for (let j = 0; j < f; j++) s += x[i * f + j]
    d[i] = s / f
  }
  return { data: d, sr: sr / f }
}

const fftCache = new Map<number, { cos: Float32Array; sin: Float32Array; rev: Uint32Array }>()
function fftTables(n: number) {
  let t = fftCache.get(n)
  if (!t) {
    const cos = new Float32Array(n / 2)
    const sin = new Float32Array(n / 2)
    for (let i = 0; i < n / 2; i++) {
      cos[i] = Math.cos((2 * Math.PI * i) / n)
      sin[i] = -Math.sin((2 * Math.PI * i) / n)
    }
    const rev = new Uint32Array(n)
    const bits = Math.log2(n)
    for (let i = 0; i < n; i++) {
      let r = 0
      for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b)
      rev[i] = r
    }
    t = { cos, sin, rev }
    fftCache.set(n, t)
  }
  return t
}
export function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length
  const { cos, sin, rev } = fftTables(n)
  for (let i = 0; i < n; i++) {
    const j = rev[i]
    if (j > i) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
      const ti = im[i]; im[i] = im[j]; im[j] = ti
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1
    const step = n / size
    for (let i = 0; i < n; i += size) {
      for (let j = 0, k = 0; j < half; j++, k += step) {
        const a = i + j
        const b = a + half
        const tr = re[b] * cos[k] - im[b] * sin[k]
        const ti = re[b] * sin[k] + im[b] * cos[k]
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
      }
    }
  }
}

function hann(n: number): Float32Array {
  const w = new Float32Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
  return w
}

const sortedCopy = (a: number[]) => [...a].sort((x, y) => x - y)
function pct(sorted: number[], p: number): number {
  if (!sorted.length) return 0
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)))]
}
const median = (a: number[]) => pct(sortedCopy(a), 0.5)

/* ---------------- tempo + beat grid ---------------- */
export interface TempoResult {
  bpm: number
  /** Time of the first beat, seconds. */
  offsetSec: number
  /** 0..1, how peaky the autocorrelation was. */
  confidence: number
}

export function estimateTempo(mono: Float32Array, sr: number, onProgress?: (f: number) => void): TempoResult {
  const { data, sr: sr2 } = decimate(mono, sr, 11025)
  const N = 512
  const hop = 128
  const frames = Math.max(0, Math.floor((data.length - N) / hop) + 1)
  const fps = sr2 / hop
  if (frames < fps * 4) return { bpm: 120, offsetSec: 0, confidence: 0 }
  const win = hann(N)
  const re = new Float32Array(N)
  const im = new Float32Array(N)
  const prev = new Float32Array(N / 2)
  const env = new Float32Array(frames)
  const minBin = Math.max(1, Math.floor((30 * N) / sr2))
  for (let f = 0; f < frames; f++) {
    const o = f * hop
    for (let i = 0; i < N; i++) {
      re[i] = data[o + i] * win[i]
      im[i] = 0
    }
    fft(re, im)
    let flux = 0
    for (let k = minBin; k < N / 2; k++) {
      const m = Math.log1p(100 * Math.hypot(re[k], im[k]))
      const d = m - prev[k]
      if (d > 0) flux += d
      prev[k] = m
    }
    env[f] = f === 0 ? 0 : flux
    if (onProgress && f % 2000 === 0) onProgress(f / frames)
  }
  // local-mean removal, half-wave rectify
  const r = Math.round(fps * 0.4)
  const csum = new Float64Array(frames + 1)
  for (let i = 0; i < frames; i++) csum[i + 1] = csum[i] + env[i]
  const oenv = new Float32Array(frames)
  for (let i = 0; i < frames; i++) {
    const a = Math.max(0, i - r)
    const b = Math.min(frames, i + r + 1)
    oenv[i] = Math.max(0, env[i] - (csum[b] - csum[a]) / (b - a))
  }
  const lagMin = Math.floor((60 / 200) * fps)
  const lagMax = Math.ceil((60 / 60) * fps)
  const ac = new Float64Array(lagMax * 4 + 2)
  for (let lag = lagMin; lag < ac.length; lag++) {
    if (lag >= frames - 10) break
    let s = 0
    for (let i = 0; i + lag < frames; i++) s += oenv[i] * oenv[i + lag]
    ac[lag] = s / (frames - lag)
  }
  let best = lagMin
  let bestS = -1
  let sum = 0
  let cnt = 0
  for (let lag = lagMin; lag <= lagMax; lag++) {
    const bpm = (60 * fps) / lag
    // perceptual tempo prior: centred near 110 BPM, narrow enough that an eighth-note hat pattern
    // (2x) or a half-time kick (0.5x) does not beat the true beat period on autocorrelation strength alone
    const w = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 110) / 0.9, 2))
    const s = (ac[lag] + 0.5 * ac[lag * 2] + 0.25 * ac[lag * 4]) * w
    sum += s
    cnt++
    if (s > bestS) {
      bestS = s
      best = lag
    }
  }
  const confidence = Math.min(1, Math.max(0, bestS / ((sum / cnt) * 4)))
  // Very fast results are usually an eighth-note hat pattern on a slower song (80 BPM reads as 160).
  // Fold to the half-tempo lag when it carries comparable evidence of its own.
  if ((60 * fps) / best > 145 && best * 2 <= lagMax * 1.25 && ac[best * 2] >= 0.8 * ac[best]) best *= 2
  // comb refinement around best lag
  const at = (x: number) => {
    const i = Math.floor(x)
    if (i < 0 || i + 1 >= frames) return 0
    const fr = x - i
    return oenv[i] * (1 - fr) + oenv[i + 1] * fr
  }
  const comb = (P: number) => {
    let bestPh = 0
    let bestV = -1
    const phases = Math.max(8, Math.round(P * 2))
    for (let p = 0; p < phases; p++) {
      const ph = (p / phases) * P
      let v = 0
      let c = 0
      for (let x = ph; x < frames - 1; x += P) {
        v += at(x)
        c++
      }
      v /= Math.max(1, c)
      if (v > bestV) {
        bestV = v
        bestPh = ph
      }
    }
    return { v: bestV, ph: bestPh }
  }
  let bestP = best
  let bestV = -1
  let bestPh = 0
  for (let s = -40; s <= 40; s++) {
    const P = best * (1 + s * 0.001)
    const { v, ph } = comb(P)
    if (v > bestV) {
      bestV = v
      bestP = P
      bestPh = ph
    }
  }
  const bpm = Math.round(((60 * fps) / bestP) * 10) / 10
  // flux peaks sit just after the window start; centre of the window is N/2 later
  const offsetSec = Math.max(0, (bestPh * hop + N / 2) / sr2)
  return { bpm, offsetSec: offsetSec % (60 / bpm), confidence }
}

export function beatTimes(bpm: number, offsetSec: number, durationSec: number): number[] {
  const out: number[] = []
  const p = 60 / bpm
  for (let t = offsetSec; t < durationSec; t += p) out.push(t)
  return out
}

/* ---------------- key ---------------- */
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]

function pearson(a: number[], b: number[]): number {
  const n = a.length
  const ma = a.reduce((s, x) => s + x, 0) / n
  const mb = b.reduce((s, x) => s + x, 0) / n
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return num / Math.sqrt(da * db || 1)
}

export function chromaFromProfile(chroma: number[]): { key: string; tonic: number; mode: 'major' | 'minor'; score: number } {
  let best = { key: 'C major', tonic: 0, mode: 'major' as 'major' | 'minor', score: -2 }
  for (let t = 0; t < 12; t++) {
    const rotMaj = chroma.map((_, i) => MAJOR[(i - t + 12) % 12])
    const rotMin = chroma.map((_, i) => MINOR[(i - t + 12) % 12])
    const cM = pearson(chroma, rotMaj)
    const cm = pearson(chroma, rotMin)
    if (cM > best.score) best = { key: `${SHARPS[t]} major`, tonic: t, mode: 'major', score: cM }
    if (cm > best.score) best = { key: `${SHARPS[t]} minor`, tonic: t, mode: 'minor', score: cm }
  }
  return best
}

export function estimateKey(mono: Float32Array, sr: number, onProgress?: (f: number) => void) {
  const { data, sr: sr2 } = decimate(mono, sr, 11025)
  const N = 4096
  const hop = 2048
  const frames = Math.max(0, Math.floor((data.length - N) / hop) + 1)
  const chroma = new Array(12).fill(0)
  if (frames < 2) return { key: 'C major', tonic: 0, mode: 'major' as const, score: 0 }
  const win = hann(N)
  const re = new Float32Array(N)
  const im = new Float32Array(N)
  const mag = new Float32Array(N / 2)
  const binHz = sr2 / N
  const kLo = Math.ceil(60 / binHz)
  const kHi = Math.floor(2000 / binHz)
  for (let f = 0; f < frames; f++) {
    const o = f * hop
    for (let i = 0; i < N; i++) {
      re[i] = data[o + i] * win[i]
      im[i] = 0
    }
    fft(re, im)
    let max = 0
    for (let k = kLo - 1; k <= kHi + 1; k++) {
      mag[k] = Math.hypot(re[k], im[k])
      if (mag[k] > max) max = mag[k]
    }
    if (max < 1e-4) continue
    for (let k = kLo; k <= kHi; k++) {
      const m = mag[k]
      if (m < max * 0.08 || m < mag[k - 1] || m <= mag[k + 1]) continue
      const a = mag[k - 1]
      const c = mag[k + 1]
      const denom = a - 2 * m + c
      const shift = denom !== 0 ? (0.5 * (a - c)) / denom : 0
      const midi = hzToMidi((k + shift) * binHz)
      const pc = ((Math.round(midi) % 12) + 12) % 12
      chroma[pc] += Math.sqrt(m / max)
    }
    if (onProgress && f % 50 === 0) onProgress(f / frames)
  }
  return chromaFromProfile(chroma)
}

/* ---------------- melody contour ---------------- */
interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }
function biquad(type: 'lp' | 'hp', f0: number, sr: number, q = 0.7071): Biquad {
  const w = (2 * Math.PI * f0) / sr
  const cs = Math.cos(w)
  const al = Math.sin(w) / (2 * q)
  const a0 = 1 + al
  const hp = type === 'hp'
  return {
    b0: (hp ? (1 + cs) / 2 : (1 - cs) / 2) / a0,
    b1: (hp ? -(1 + cs) : 1 - cs) / a0,
    b2: (hp ? (1 + cs) / 2 : (1 - cs) / 2) / a0,
    a1: (-2 * cs) / a0,
    a2: (1 - al) / a0,
  }
}
function applyBiquad(x: Float32Array, c: Biquad): Float32Array {
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = c.b0 * x[i] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v
    y[i] = v
  }
  return y
}

/** Clean a raw per-frame MIDI track: octave-glitch fix, median smoothing, drop short blips. */
export function cleanTrack(raw: (number | null)[], minRun: number): (number | null)[] {
  const n = raw.length
  const fixed = raw.slice()
  for (let i = 0; i < n; i++) {
    const v = raw[i]
    if (v === null) continue
    const w: number[] = []
    for (let j = Math.max(0, i - 4); j <= Math.min(n - 1, i + 4); j++) if (j !== i && raw[j] !== null) w.push(raw[j] as number)
    if (w.length < 3) continue
    const m = median(w)
    if (Math.abs(v - m) > 5) {
      const alt = v + 12 * Math.round((m - v) / 12)
      fixed[i] = alt !== v && Math.abs(alt - m) < 3 ? alt : null
    }
  }
  const sm: (number | null)[] = fixed.map((v, i) => {
    if (v === null) return null
    const w: number[] = []
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) if (fixed[j] !== null) w.push(fixed[j] as number)
    return median(w)
  })
  // drop short voiced runs
  let i = 0
  while (i < n) {
    if (sm[i] === null) { i++; continue }
    let j = i
    while (j < n && sm[j] !== null) j++
    if (j - i < minRun) for (let k = i; k < j; k++) sm[k] = null
    i = j
  }
  return sm
}

export interface MelodyOpts {
  mode: 'stem' | 'mix'
  onProgress?: (f: number) => void
}

export function extractContour(mono: Float32Array, sr: number, opts: MelodyOpts): ReferenceContour {
  const stem = opts.mode === 'stem'
  const hiHz = stem ? 1200 : 1000
  let x = applyBiquad(mono, biquad('hp', 80, sr))
  x = applyBiquad(x, biquad('lp', hiHz, sr))
  x = applyBiquad(x, biquad('lp', hiHz, sr))
  const { data, sr: sr2 } = decimate(x, sr, 22050)
  const W = 1024
  const hop = Math.max(1, Math.floor(sr2 / CONTOUR_HZ))
  const trackHz = sr2 / hop
  const nFrames = Math.max(0, Math.floor((data.length - W) / hop) + 1)
  const rms = new Float32Array(nFrames)
  for (let f = 0; f < nFrames; f++) {
    let s = 0
    const o = f * hop
    for (let i = 0; i < W; i++) s += data[o + i] * data[o + i]
    rms[f] = Math.sqrt(s / W)
  }
  const p90 = pct(sortedCopy(Array.from(rms)), 0.9)
  const gate = Math.max(0.002, p90 * (stem ? 0.08 : 0.15))
  const clarity = stem ? 0.88 : 0.93
  const det = PitchDetector.forFloat32Array(W)
  const buf = new Float32Array(W)
  const raw: (number | null)[] = new Array(nFrames).fill(null)
  for (let f = 0; f < nFrames; f++) {
    if (rms[f] >= gate) {
      buf.set(data.subarray(f * hop, f * hop + W))
      const [p, c] = det.findPitch(buf, sr2)
      if (c >= clarity && p >= 80 && p <= hiHz) raw[f] = hzToMidi(p)
    }
    if (opts.onProgress && f % 300 === 0) opts.onProgress(f / Math.max(1, nFrames))
  }
  const track = cleanTrack(raw, stem ? 2 : 4)
  const total = Math.ceil((mono.length / sr) * trackHz)
  const out: (number | null)[] = new Array(total).fill(null)
  for (let i = 0; i < Math.min(total, track.length); i++) {
    const v = track[i]
    out[i] = v === null ? null : Math.round(v * 100) / 100
  }
  const source: ContourSource = stem ? 'stem' : 'mix'
  return { source, hz: trackHz, track: out, approximate: !stem }
}

/** Nearest-sample resample of a contour track to another frame rate. */
export function resampleTrack(track: (number | null)[], fromHz: number, toHz: number, length: number): (number | null)[] {
  const out: (number | null)[] = new Array(length).fill(null)
  for (let i = 0; i < length; i++) {
    const j = Math.round((i / toHz) * fromHz)
    out[i] = j < track.length ? track[j] : null
  }
  return out
}

/**
 * Build a contour from live pitch frames of a hummed melody (`songSec` is on the song timeline).
 * A hum replaces the hummed range of an existing contour (any source); the hum is shifted by whole
 * octaves to sit nearest the contour it replaces, because people hum in their own octave.
 */
export function contourFromFrames(frames: { songSec: number; midi: number | null }[], durationSec: number, base?: ReferenceContour): ReferenceContour {
  const hz = CONTOUR_HZ
  const total = Math.ceil(durationSec * hz)
  const raw: (number | null)[] = new Array(total).fill(null)
  const bins: number[][] = Array.from({ length: total }, () => [])
  for (const f of frames) {
    if (f.midi === null) continue
    const i = Math.round(f.songSec * hz)
    if (i >= 0 && i < total) bins[i].push(f.midi)
  }
  bins.forEach((b, i) => { if (b.length) raw[i] = median(b) })
  let track = cleanTrack(raw, 3)
  const times = frames.map((f) => f.songSec)
  const lo = times.length ? Math.max(0, Math.floor(Math.min(...times) * hz)) : 0
  const hi = times.length ? Math.min(total, Math.ceil(Math.max(...times) * hz)) : 0
  const merged: (number | null)[] = base ? resampleTrack(base.track, base.hz, hz, total) : new Array(total).fill(null)
  if (base) {
    const humVals = track.slice(lo, hi).filter((v): v is number => v !== null)
    const baseVals = merged.slice(lo, hi).filter((v): v is number => v !== null)
    if (humVals.length > 10 && baseVals.length > 10) {
      const shift = 12 * Math.round((median(baseVals) - median(humVals)) / 12)
      if (shift) track = track.map((v) => (v === null ? null : v + shift))
    }
  }
  for (let i = lo; i < hi; i++) merged[i] = track[i] === null ? null : Math.round((track[i] as number) * 100) / 100
  return { source: 'hum', hz, track: merged, approximate: false }
}

/* ---------------- contour -> notes, phrases ---------------- */
export function contourToNotes(track: (number | null)[], hz: number): MelodyNote[] {
  const n = track.length
  const filled = track.slice()
  for (let i = 1; i < n; i++) {
    if (filled[i] === null && filled[i - 1] !== null) {
      let j = i
      while (j < n && filled[j] === null) j++
      if (j < n && j - i <= 2 && Math.abs((filled[j] as number) - (filled[i - 1] as number)) < 0.7) for (let k = i; k < j; k++) filled[k] = filled[i - 1]
    }
  }
  const notes: MelodyNote[] = []
  const flush = (a: number, b: number) => {
    const vals: number[] = []
    for (let i = a; i < b; i++) if (filled[i] !== null) vals.push(filled[i] as number)
    if (vals.length / hz < 0.12) return
    notes.push({ start: a / hz, end: b / hz, midi: Math.round(median(vals)) })
  }
  let i = 0
  while (i < n) {
    if (filled[i] === null) { i++; continue }
    let start = i
    const seg: number[] = [filled[i] as number]
    let off = 0
    let j = i + 1
    while (j < n && filled[j] !== null) {
      const v = filled[j] as number
      if (Math.abs(v - median(seg)) > 0.75) {
        off++
        if (off >= 3) {
          flush(start, j - 2)
          start = j - 2
          seg.length = 0
          for (let k = start; k <= j; k++) seg.push(filled[k] as number)
          off = 0
        }
      } else {
        off = 0
        seg.push(v)
      }
      j++
    }
    flush(start, j)
    i = j
  }
  // merge neighbours on the same pitch with a tiny gap
  const merged: MelodyNote[] = []
  for (const nt of notes) {
    const last = merged[merged.length - 1]
    if (last && last.midi === nt.midi && nt.start - last.end <= 0.12) last.end = nt.end
    else merged.push({ ...nt })
  }
  return merged
}

export function notesToPhrases(notes: MelodyNote[], gapSec = 0.45, maxSec = 9): Phrase[] {
  const out: Phrase[] = []
  const split = (ns: MelodyNote[]) => {
    if (!ns.length) return
    const dur = ns[ns.length - 1].end - ns[0].start
    if (dur > maxSec && ns.length > 3) {
      let bi = 1
      let bg = -1
      for (let i = 1; i < ns.length - 0; i++) {
        const g = ns[i].start - ns[i - 1].end
        const centre = 1 - Math.abs(i / ns.length - 0.5)
        if (g * centre > bg) { bg = g * centre; bi = i }
      }
      split(ns.slice(0, bi))
      split(ns.slice(bi))
    } else out.push({ start: ns[0].start, end: ns[ns.length - 1].end, notes: ns })
  }
  let cur: MelodyNote[] = []
  for (const n of notes) {
    if (cur.length && n.start - cur[cur.length - 1].end > gapSec) {
      split(cur)
      cur = []
    }
    cur.push(n)
  }
  split(cur)
  return out
}

/* ---------------- range check ---------------- */
export function rangeFit(track: (number | null)[], comfLow: number, comfHigh: number): RangeFit | null {
  const vals = track.filter((v): v is number => v !== null)
  if (vals.length < 20) return null
  const s = sortedCopy(vals)
  const lo = pct(s, 0.05)
  const hi = pct(s, 0.95)
  const penalty = (t: number) => Math.max(0, comfLow - (lo + t)) + Math.max(0, hi + t - comfHigh)
  let bestT = 0
  let bestP = penalty(0)
  for (let t = -6; t <= 6; t++) {
    const p = penalty(t)
    if (p < bestP - 0.01 || (Math.abs(p - bestP) <= 0.01 && Math.abs(t) < Math.abs(bestT))) {
      bestP = p
      bestT = t
    }
  }
  const fits = bestP < 0.5
  const span = hi - lo
  const compSpan = comfHigh - comfLow
  let message: string
  if (fits && bestT === 0) message = 'This song sits inside your comfortable range.'
  else if (fits) message = `Transpose ${bestT > 0 ? '+' : ''}${bestT} semitones to sit inside your comfortable range.`
  else if (span > compSpan + 1) message = `The melody spans ${Math.round(span)} semitones, wider than your comfortable range. ${bestT !== 0 ? `${bestT > 0 ? '+' : ''}${bestT} semitones helps most; ` : ''}expect to stretch on the extremes.`
  else message = `Closest fit is ${bestT > 0 ? '+' : ''}${bestT} semitones; a few notes still sit outside your comfortable range.`
  return { songLow: lo, songHigh: hi, comfLow, comfHigh, suggestedTranspose: bestT, fits, message }
}
