// VoxSense Lite: honest on-device DSP fallback. No training involved; every number is a transparent heuristic.
// Works from the app's PitchFrames alone (about 60 per second), and gets sharper with raw 16 kHz audio.
// Frames only: vibrato, steadiness, a clarity-based breathiness hint, and a pitch-height register proxy
//   (which is exactly the shortcut the trained model is built to avoid, so confidence is capped low).
// Frames + audio: adds harmonics-to-noise ratio, H1-H2, spectral tilt and centroid relative to F0.
import { N_FFT, SAMPLE_RATE, powerFrames } from './features'
import type { AnalyzeInput, RegisterName, TechName, VoxSenseResult } from './types'
import { TECH_NAMES } from './types'

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const DEFAULT_RANGE = { lo: 48, hi: 72 }

function neutral(): VoxSenseResult {
  const techniques = Object.fromEntries(TECH_NAMES.map((n) => [n, 0])) as Record<TechName, number>
  return { register: { position: 0.5, cls: 'mix' }, techniques, strain: 0, confidence: 0, source: 'lite' }
}

/** Resample a voiced midi track to a uniform 50 Hz grid (linear, gaps over 100 ms are skipped). */
function uniformTrack(t: number[], m: number[], t0: number, t1: number): number[] {
  const out: number[] = []
  let j = 0
  for (let tt = t0; tt <= t1; tt += 20) {
    while (j + 1 < t.length && t[j + 1] < tt) j++
    if (j + 1 >= t.length) break
    const a = t[j]
    const b = t[j + 1]
    if (tt < a || b - a > 100) continue
    out.push(m[j] + ((m[j + 1] - m[j]) * (tt - a)) / Math.max(1e-6, b - a))
  }
  return out
}

interface Mod { vibHz: number; vibCents: number; vibRatio: number; trillRatio: number; stdCents: number }

/** F0 modulation analysis: detrend, Hann window, direct DFT over 2..14 Hz. */
function modulation(track: number[]): Mod {
  const n = track.length
  if (n < 20) return { vibHz: 0, vibCents: 0, vibRatio: 0, trillRatio: 0, stdCents: 0 }
  const L = 15
  const res = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0
    let c = 0
    for (let k = Math.max(0, i - (L >> 1)); k <= Math.min(n - 1, i + (L >> 1)); k++) { s += track[k]; c++ }
    res[i] = track[i] - s / c
  }
  const w = new Float64Array(n)
  let sw = 0
  let mean = 0
  for (let i = 0; i < n; i++) { w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n); sw += w[i]; mean += res[i] }
  mean /= n
  let varS = 0
  for (let i = 0; i < n; i++) varS += (res[i] - mean) ** 2
  let total = 0
  let vib = 0
  let trill = 0
  const STEP = 0.25
  const freqs: number[] = []
  const pows: number[] = []
  for (let f = 2; f <= 14.001; f += STEP) {
    let re = 0
    let im = 0
    for (let i = 0; i < n; i++) {
      const ph = (2 * Math.PI * f * i) / 50
      const v = (res[i] - mean) * w[i]
      re += v * Math.cos(ph)
      im -= v * Math.sin(ph)
    }
    const p = re * re + im * im
    freqs.push(f)
    pows.push(p)
    total += p
    if (f >= 4 && f <= 8) vib += p
    if (f > 8) trill += p
  }
  // strongest line in the 4..8 Hz band, refined with a parabola through its neighbours (the 1 s window is only ~2 Hz wide)
  let best = 0
  let bestF = 0
  let bi = -1
  for (let i = 0; i < freqs.length; i++) {
    if (freqs[i] >= 4 && freqs[i] <= 8 && pows[i] > best) { best = pows[i]; bestF = freqs[i]; bi = i }
  }
  if (bi > 0 && bi < freqs.length - 1) {
    const a = Math.sqrt(pows[bi - 1])
    const b = Math.sqrt(pows[bi])
    const c = Math.sqrt(pows[bi + 1])
    const den = a - 2 * b + c
    if (den < 0) bestF += (0.5 * (a - c)) / den * STEP
  }
  return {
    vibHz: bestF,
    vibCents: ((2 * Math.sqrt(best)) / sw) * 100,
    vibRatio: total > 0 ? vib / total : 0,
    trillRatio: total > 0 ? trill / total : 0,
    stdCents: Math.sqrt(varS / n) * 100,
  }
}

/** Mean harmonics-to-noise ratio (dB) from normalised autocorrelation at the pitch period over 40 ms chunks. */
function hnrFromAudio(x: Float32Array, f0: number): number {
  const chunk = 640
  const t0 = SAMPLE_RATE / f0
  const lo = Math.floor(t0 * 0.92)
  const hi = Math.ceil(t0 * 1.08)
  const vals: number[] = []
  for (let s = 0; s + chunk + hi < x.length; s += 800) {
    let best = 0
    for (let lag = lo; lag <= hi; lag++) {
      let xy = 0
      let xx = 0
      let yy = 0
      for (let i = 0; i < chunk; i++) { const a = x[s + i]; const b = x[s + i + lag]; xy += a * b; xx += a * a; yy += b * b }
      const r = xy / Math.sqrt(xx * yy + 1e-12)
      if (r > best) best = r
    }
    const r = clamp(best, 0.001, 0.999)
    vals.push(10 * Math.log10(r / (1 - r)))
  }
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 10
}

/** Amplitude of the strongest component near `f` (+-3%) using a Hann-windowed Goertzel-style sum on a decimated copy. */
function toneAmp(x: Float32Array, f: number): number {
  let best = 0
  const n = x.length
  for (let q = -2; q <= 2; q++) {
    const fq = f * (1 + q * 0.015)
    const wr = (2 * Math.PI * fq) / SAMPLE_RATE
    let re = 0
    let im = 0
    for (let i = 0; i < n; i += 2) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
      re += x[i] * w * Math.cos(wr * i)
      im += x[i] * w * Math.sin(wr * i)
    }
    best = Math.max(best, Math.hypot(re, im))
  }
  return best
}

interface Spec { h1h2: number; tiltDb: number; centroidOverF0: number }
function spectral(x: Float32Array, f0: number): Spec {
  const h1 = toneAmp(x, f0)
  const h2 = toneAmp(x, f0 * 2)
  let low = 0
  let high = 0
  const maxH = Math.min(40, Math.floor(5000 / f0))
  for (let h = 1; h <= maxH; h++) {
    const a = h <= 3 ? toneAmp(x, f0 * h) : h * f0 >= 2000 ? toneAmp(x, f0 * h) : 0
    if (h <= 3) low += a * a
    else if (h * f0 >= 2000) high += a * a
  }
  const { power, frames } = powerFrames(x)
  const nf = N_FFT / 2 + 1
  let num = 0
  let den = 0
  for (let k = 1; k < nf; k++) {
    let p = 0
    for (let f = 0; f < frames; f++) p += power[f * nf + k]
    const hz = (k * SAMPLE_RATE) / N_FFT
    if (hz < 4000) { num += hz * p; den += p }
  }
  return {
    h1h2: 20 * Math.log10((h1 + 1e-9) / (h2 + 1e-9)),
    tiltDb: 10 * Math.log10((high + 1e-12) / (low + 1e-12)),
    centroidOverF0: den > 0 ? num / den / f0 : 4,
  }
}

function clsOf(pos: number, falsettoOk: boolean): RegisterName {
  if (pos < 0.28) return 'chest'
  if (pos < 0.55) return 'mix'
  if (pos < 0.85 || !falsettoOk) return 'head'
  return 'falsetto'
}

export function analyzeLite(inp: AnalyzeInput): VoxSenseResult {
  const frames = inp.frames
  if (!frames.length) return neutral()
  const endT = frames[frames.length - 1].t
  const win = frames.filter((f) => f.t >= endT - 1000)
  const voiced = win.filter((f) => f.hz && f.clarity >= 0.8)
  const span = win.length > 1 ? win[win.length - 1].t - win[0].t : 0
  const frac = win.length ? voiced.length / win.length : 0
  if (voiced.length < 6 || frac < 0.4 || span < 500) return neutral()

  const range = inp.range ?? DEFAULT_RANGE
  const ts = voiced.map((f) => f.t)
  const midis = voiced.map((f) => 69 + 12 * Math.log2((f.hz as number) / 440))
  const sortedM = [...midis].sort((a, b) => a - b)
  const medMidi = sortedM[sortedM.length >> 1]
  const medHz = 440 * Math.pow(2, (medMidi - 69) / 12)
  const meanClar = voiced.reduce((s, f) => s + f.clarity, 0) / voiced.length
  const meanRms = voiced.reduce((s, f) => s + f.rms, 0) / voiced.length

  // vibrato / steadiness / trill from the F0 modulation
  const mod = modulation(uniformTrack(ts, midis, ts[0], endT))
  const vibrato = smooth(mod.vibCents, 12, 45) * smooth(mod.vibRatio, 0.3, 0.6)
  const trill = smooth(mod.trillRatio, 0.4, 0.7) * smooth(Math.sqrt(mod.trillRatio) * mod.stdCents, 25, 70)
  const steady = 1 - smooth(mod.stdCents, 15, 45)
  const straight = clamp(steady * (1 - vibrato))

  const audio = inp.audio && inp.audio.length >= SAMPLE_RATE * 0.8 ? inp.audio : null
  const loud = smooth(meanRms, 0.05, 0.2)
  const pitchPos = clamp((medMidi - range.lo) / Math.max(6, range.hi - range.lo))
  const pitchHigh = smooth(pitchPos, 0.6, 1)

  let breathy: number
  let position: number
  let pressed: number
  let falsettoOk = false
  if (audio) {
    const hnr = hnrFromAudio(audio, medHz)
    breathy = clamp((18 - hnr) / 12)
    const sp = spectral(audio, medHz)
    const s1 = smooth(sp.h1h2, -2, 12)
    const s2 = 1 - smooth(sp.tiltDb, -45, -15)
    const s3 = 1 - smooth(sp.centroidOverF0, 2, 8)
    position = clamp(0.7 * (0.45 * s1 + 0.3 * s2 + 0.25 * s3) + 0.3 * pitchPos)
    pressed = clamp(0.4 * (1 - s1) + 0.35 * smooth(sp.tiltDb, -30, -10) + 0.25 * loud) * (1 - breathy)
    falsettoOk = sp.h1h2 >= 8
  } else {
    const hnr = 10 * Math.log10(clamp(meanClar, 0.001, 0.999) / (1 - clamp(meanClar, 0.001, 0.999)))
    breathy = clamp((20 - hnr) / 14) * 0.8
    position = pitchPos
    pressed = clamp(0.5 * loud + 0.3 * pitchHigh + 0.2 * smooth(meanClar, 0.96, 0.995)) * (1 - breathy) * 0.8
  }
  const belt = clamp(0.8 * pressed * smooth(meanRms, 0.1, 0.25))
  const fry = smooth(120 - medHz, 0, 30) * (1 - smooth(meanClar, 0.88, 0.95))
  const strain = clamp(0.65 * pressed + 0.35 * loud * pitchHigh) * 0.9
  const confidence = clamp(frac * (audio ? 0.8 : 0.4) * Math.min(1, span / 800))

  return {
    register: { position, cls: clsOf(position, falsettoOk) },
    techniques: { breathy, pressed, belt, fry, vibrato, straight, trill },
    strain,
    confidence,
    source: 'lite',
    vibratoHz: vibrato > 0.25 ? Math.round(mod.vibHz * 100) / 100 : undefined,
  }
}
