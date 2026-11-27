// Log-mel features. MUST match ml/voxsense/config.py and ml/voxsense/features_np.py exactly.
// Definition: frame i = x[i*160 : i*160+512], periodic Hann(400) centred in 512, power rfft,
// HTK triangular mel filterbank (64 bands, 50..8000 Hz, no area normalisation), out = ln(mel + 1e-6).
import type { VoxFrame } from './types'

export const SAMPLE_RATE = 16000
export const N_MELS = 64
export const WIN_LENGTH = 400
export const HOP_LENGTH = 160
export const N_FFT = 512
export const FMIN = 50
export const FMAX = 8000
export const LOG_EPS = 1e-6
export const WINDOW_SAMPLES = 16000
export const N_FRAMES = 1 + Math.floor((WINDOW_SAMPLES - N_FFT) / HOP_LENGTH) // 97
export const AUX_CH = 2

const hzToMel = (f: number) => 2595 * Math.log10(1 + f / 700)
const melToHz = (m: number) => 700 * (Math.pow(10, m / 2595) - 1)

let fbCache: Float64Array | null = null // [N_MELS][N_FFT/2+1] row-major
export function melFilterbank(): Float64Array {
  if (fbCache) return fbCache
  const nFreqs = N_FFT / 2 + 1
  const fPts = new Float64Array(N_MELS + 2)
  const m0 = hzToMel(FMIN)
  const m1 = hzToMel(FMAX)
  for (let i = 0; i < N_MELS + 2; i++) fPts[i] = melToHz(m0 + ((m1 - m0) * i) / (N_MELS + 1))
  const fb = new Float64Array(N_MELS * nFreqs)
  for (let m = 0; m < N_MELS; m++) {
    const lo = fPts[m]
    const mid = fPts[m + 1]
    const hi = fPts[m + 2]
    for (let k = 0; k < nFreqs; k++) {
      const f = (k * SAMPLE_RATE) / 2 / (nFreqs - 1)
      const down = (hi - f) / (hi - mid)
      const up = (f - lo) / (mid - lo)
      fb[m * nFreqs + k] = Math.max(0, Math.min(down, up))
    }
  }
  fbCache = fb
  return fb
}

let winCache: Float64Array | null = null
function window512(): Float64Array {
  if (winCache) return winCache
  const w = new Float64Array(N_FFT)
  const off = (N_FFT - WIN_LENGTH) / 2
  for (let n = 0; n < WIN_LENGTH; n++) w[off + n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / WIN_LENGTH)
  winCache = w
  return w
}

// in-place radix-2 FFT
const cosT = new Float64Array(N_FFT / 2)
const sinT = new Float64Array(N_FFT / 2)
for (let i = 0; i < N_FFT / 2; i++) {
  cosT[i] = Math.cos((2 * Math.PI * i) / N_FFT)
  sinT[i] = -Math.sin((2 * Math.PI * i) / N_FFT)
}
function fft512(re: Float64Array, im: Float64Array): void {
  const n = N_FFT
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
      const ti = im[i]; im[i] = im[j]; im[j] = ti
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1
    const step = n / len
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < half; k++) {
        const wr = cosT[k * step]
        const wi = sinT[k * step]
        const a = i + k
        const b = a + half
        const xr = re[b] * wr - im[b] * wi
        const xi = re[b] * wi + im[b] * wr
        re[b] = re[a] - xr; im[b] = im[a] - xi
        re[a] += xr; im[a] += xi
      }
    }
  }
}

/** Power spectra [frames][257] (row-major) for 16 kHz audio. Shared by log-mel and the Lite DSP. */
export function powerFrames(x: ArrayLike<number>): { power: Float64Array; frames: number } {
  const frames = Math.max(0, 1 + Math.floor((x.length - N_FFT) / HOP_LENGTH))
  const nf = N_FFT / 2 + 1
  const power = new Float64Array(frames * nf)
  const w = window512()
  const re = new Float64Array(N_FFT)
  const im = new Float64Array(N_FFT)
  for (let f = 0; f < frames; f++) {
    const s = f * HOP_LENGTH
    for (let n = 0; n < N_FFT; n++) { re[n] = x[s + n] * w[n]; im[n] = 0 }
    fft512(re, im)
    for (let k = 0; k < nf; k++) power[f * nf + k] = re[k] * re[k] + im[k] * im[k]
  }
  return { power, frames }
}

/** Log-mel of 16 kHz mono audio: Float32Array [frames * 64], row-major by frame. */
export function logMel(x: ArrayLike<number>): { data: Float32Array; frames: number } {
  const { power, frames } = powerFrames(x)
  const nf = N_FFT / 2 + 1
  const fb = melFilterbank()
  const out = new Float32Array(frames * N_MELS)
  for (let f = 0; f < frames; f++) {
    for (let m = 0; m < N_MELS; m++) {
      let s = 0
      const o = m * nf
      for (let k = 0; k < nf; k++) {
        const w = fb[o + k]
        if (w !== 0) s += power[f * nf + k] * w
      }
      out[f * N_MELS + m] = Math.log(s + LOG_EPS)
    }
  }
  return { data: out, frames }
}

/** The deterministic golden test tone (mirrors golden_signal() in ml/voxsense/features_np.py). */
export function goldenSignal(): Float64Array {
  const x = new Float64Array(WINDOW_SAMPLES)
  for (let n = 0; n < WINDOW_SAMPLES; n++) {
    const t = n / SAMPLE_RATE
    const env = 0.6 + 0.4 * Math.sin(2 * Math.PI * 2 * t)
    const phase = 2 * Math.PI * 220 * t + 3 * Math.sin(2 * Math.PI * 5.5 * t)
    x[n] = env * (0.5 * Math.sin(phase) + 0.25 * Math.sin(3 * phase) + 0.05 * Math.sin(2 * Math.PI * 3100 * t))
  }
  return x
}

/** Downsample arbitrary-rate mono audio to 16 kHz (box-filter average, then linear interpolation). */
export function resampleTo16k(x: Float32Array, sr: number): Float32Array {
  if (sr === SAMPLE_RATE) return x
  const ratio = sr / SAMPLE_RATE
  const n = Math.floor(x.length / ratio)
  const out = new Float32Array(n)
  const half = Math.max(1, Math.floor(ratio / 2))
  for (let i = 0; i < n; i++) {
    const c = Math.floor(i * ratio)
    let s = 0
    let cnt = 0
    for (let j = c - half; j <= c + half; j++) if (j >= 0 && j < x.length) { s += x[j]; cnt++ }
    out[i] = s / Math.max(1, cnt)
  }
  return out
}

/**
 * Aux channels [N_FRAMES * 2] for the model: F0 relative to the singer's range (-1.5..1.5) and voicing,
 * resampled from PitchFrames onto the mel frame centres. `endT` is the PitchFrame time (ms) of the end of the audio window.
 */
export function buildAux(frames: VoxFrame[], endT: number, range: { lo: number; hi: number }): Float32Array {
  const out = new Float32Array(N_FRAMES * AUX_CH)
  const mid = (range.lo + range.hi) / 2
  const half = Math.max(6, (range.hi - range.lo) / 2)
  const startT = endT - 1000
  let j = 0
  for (let i = 0; i < N_FRAMES; i++) {
    const t = startT + ((i * HOP_LENGTH + N_FFT / 2) / SAMPLE_RATE) * 1000
    while (j + 1 < frames.length && frames[j + 1].t <= t) j++
    const f = frames[j]
    if (f && f.hz && Math.abs(f.t - t) < 60) {
      const midi = 69 + 12 * Math.log2(f.hz / 440)
      out[i * 2] = Math.max(-1.5, Math.min(1.5, (midi - mid) / half))
      out[i * 2 + 1] = Math.min(1, f.clarity)
    }
  }
  return out
}
