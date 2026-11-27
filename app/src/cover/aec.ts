/**
 * Backing-bleed canceller. Removes the known song (the reference) from a mic take so only the voice is corrected.
 * Pure (no DOM): GCC-PHAT delay estimate, partitioned-block frequency-domain NLMS, then a residual Wiener-like suppressor.
 */
import { fft } from '../songs/dsp'

export interface AecOpts {
  /** Maximum delay searched either side, ms. */
  maxDelayMs?: number
  /** Block size (samples) of the adaptive filter. */
  block?: number
  /** Partitions: filter length = block * partitions. */
  partitions?: number
  /** Floor of the residual suppressor gain, dB. */
  floorDb?: number
}

export interface AecResult {
  voice: Float32Array
  /** Estimated backing level in the take relative to the whole take, dB (0 = all bleed, -40 = none). */
  bleedDb: number
  delayMs: number
}

const EPS = 1e-12

function ifft(re: Float32Array, im: Float32Array) {
  const n = re.length
  for (let i = 0; i < n; i++) im[i] = -im[i]
  fft(re, im)
  const s = 1 / n
  for (let i = 0; i < n; i++) { re[i] *= s; im[i] = -im[i] * s }
}

/** GCC-PHAT delay (samples) of `take` relative to `ref` (positive: take lags ref). Also returns a peak sharpness. */
export function estimateDelay(take: Float32Array, ref: Float32Array, sr: number, maxMs = 500): { lag: number; sharp: number } {
  const N = 131072
  const SEG = 65536
  const maxLag = Math.min(Math.round((maxMs / 1000) * sr), (N - SEG) >> 1)
  const len = Math.min(take.length, ref.length)
  const nSeg = Math.max(1, Math.min(8, Math.floor(len / SEG)))
  // pick the loudest reference segments (the backing must be playing)
  const cands: { s: number; e: number }[] = []
  const stride = Math.max(SEG, Math.floor((len - SEG) / Math.max(1, nSeg * 2)))
  for (let s = 0; s + SEG <= len || s === 0; s += stride) {
    let e = 0
    for (let i = s; i < Math.min(len, s + SEG); i += 4) e += ref[i] * ref[i]
    cands.push({ s, e })
    if (s + SEG > len) break
  }
  cands.sort((a, b) => b.e - a.e)
  const gr = new Float32Array(N)
  const gi = new Float32Array(N)
  const ar = new Float32Array(N)
  const ai = new Float32Array(N)
  const br = new Float32Array(N)
  const bi = new Float32Array(N)
  for (const { s } of cands.slice(0, nSeg)) {
    ar.fill(0); ai.fill(0); br.fill(0); bi.fill(0)
    const m = Math.min(SEG, len - s)
    for (let i = 0; i < m; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / m)
      ar[i] = take[s + i] * w
      br[i] = ref[s + i] * w
    }
    fft(ar, ai)
    fft(br, bi)
    for (let k = 0; k < N; k++) {
      // take * conj(ref), PHAT weighted
      const re = ar[k] * br[k] + ai[k] * bi[k]
      const im = ai[k] * br[k] - ar[k] * bi[k]
      const mag = Math.sqrt(re * re + im * im) + 1e-9
      gr[k] += re / mag
      gi[k] += im / mag
    }
  }
  ifft(gr, gi)
  let best = 0
  let bv = -Infinity
  let sum = 0
  let cnt = 0
  for (let l = -maxLag; l <= maxLag; l++) {
    const v = gr[(l + N) % N]
    sum += Math.abs(v)
    cnt++
    if (v > bv) { bv = v; best = l }
  }
  const sharp = bv / (sum / cnt + EPS)
  return { lag: best, sharp }
}

/** Delay ref by `lag` samples (negative advances). */
function shiftRef(ref: Float32Array, lag: number, n: number): Float32Array {
  const o = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const j = i - lag
    if (j >= 0 && j < ref.length) o[i] = ref[j]
  }
  return o
}

/** Share of the take's energy that is linearly explained by the (delay aligned) ref, via Welch coherence. */
function bleedFraction(take: Float32Array, ref: Float32Array): number {
  const N = 4096
  const hop = 2048
  const n = Math.min(take.length, ref.length)
  const blocks = Math.floor((n - N) / hop)
  if (blocks < 4) return 0
  const step = Math.max(1, Math.floor(blocks / 240))
  const K = N / 2
  const Sxx = new Float64Array(K)
  const Syy = new Float64Array(K)
  const Sr = new Float64Array(K)
  const Si = new Float64Array(K)
  const xr = new Float32Array(N), xi = new Float32Array(N), yr = new Float32Array(N), yi = new Float32Array(N)
  let used = 0
  for (let b = 0; b < blocks; b += step) {
    const s = b * hop
    for (let i = 0; i < N; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)
      xr[i] = ref[s + i] * w
      yr[i] = take[s + i] * w
    }
    xi.fill(0); yi.fill(0)
    fft(xr, xi)
    fft(yr, yi)
    for (let k = 1; k < K; k++) {
      Sxx[k] += xr[k] * xr[k] + xi[k] * xi[k]
      Syy[k] += yr[k] * yr[k] + yi[k] * yi[k]
      Sr[k] += yr[k] * xr[k] + yi[k] * xi[k]
      Si[k] += yi[k] * xr[k] - yr[k] * xi[k]
    }
    used++
  }
  if (used < 4) return 0
  let tot = 0
  let echo = 0
  for (let k = 1; k < K; k++) {
    tot += Syy[k]
    const g2 = (Sr[k] * Sr[k] + Si[k] * Si[k]) / (Sxx[k] * Syy[k] + EPS)
    // remove the small-sample bias of the coherence estimate
    echo += Math.max(0, g2 - 1 / used) * Syy[k]
  }
  return tot > EPS ? Math.min(1, echo / tot) : 0
}

/** Cheap pre-check: aligns by GCC-PHAT and measures the bleed level without running the canceller. */
export function measureBleed(take: Float32Array, ref: Float32Array, sr: number, maxDelayMs = 500): { bleedDb: number; delayMs: number } {
  const { lag, sharp } = estimateDelay(take, ref, sr, maxDelayMs)
  const n = Math.min(take.length, ref.length)
  const r = shiftRef(ref, lag, n)
  const frac = bleedFraction(take, r)
  void sharp
  return { bleedDb: 10 * Math.log10(frac + 1e-5), delayMs: (lag / sr) * 1000 }
}

function* run(take: Float32Array, ref: Float32Array, sr: number, opts: AecOpts): Generator<number, AecResult> {
  const B = opts.block ?? 1024
  const P = opts.partitions ?? 8
  const floor = Math.pow(10, (opts.floorDb ?? -18) / 20)
  const n = take.length
  const { lag, sharp } = estimateDelay(take, ref, sr, opts.maxDelayMs ?? 500)
  yield 0.05
  const guard = Math.round(0.004 * sr)
  const r = shiftRef(ref, lag - Math.min(guard, Math.max(0, lag)), n)
  const frac = bleedFraction(take, shiftRef(ref, lag, n))
  const bleedDb = 10 * Math.log10(frac + 1e-5)
  const delayMs = (lag / sr) * 1000
  // a flat PHAT surface means no usable link between take and ref: pass through
  if (sharp < 4 && frac < 0.02) return { voice: take.slice(), bleedDb, delayMs }

  const F = 2 * B
  const nb = Math.ceil(n / B)
  // filter state
  const Wr: Float32Array[] = []
  const Wi: Float32Array[] = []
  const Xr: Float32Array[] = []
  const Xi: Float32Array[] = []
  for (let p = 0; p < P; p++) {
    Wr.push(new Float32Array(F)); Wi.push(new Float32Array(F))
    Xr.push(new Float32Array(F)); Xi.push(new Float32Array(F))
  }
  const pow = new Float32Array(F).fill(1e-4)
  const yr = new Float32Array(F), yi = new Float32Array(F)
  const er = new Float32Array(F), ei = new Float32Array(F)
  const tr = new Float32Array(F), ti = new Float32Array(F)
  const echo = new Float32Array(nb * B)
  const err = new Float32Array(nb * B)
  let head = 0 // ring index of newest X
  let gmin = Infinity
  let cp = 0 // constrained partition round robin

  const pass = (b0: number, b1: number, adapt: boolean, store: boolean) => {
    for (let b = b0; b < b1; b++) {
      const s = b * B
      // input spectrum of [previous block, current block]
      head = (head + 1) % P
      const xr = Xr[head], xi = Xi[head]
      let xe = 0
      for (let i = 0; i < F; i++) {
        const j = s - B + i
        const v = j >= 0 && j < n ? r[j] : 0
        xr[i] = v
        xi[i] = 0
        if (i >= B) xe += v * v
      }
      fft(xr, xi)
      // echo estimate
      yr.fill(0); yi.fill(0)
      for (let p = 0; p < P; p++) {
        const q = (head - p + P) % P
        const a = Xr[q], c = Xi[q], wr = Wr[p], wi = Wi[p]
        for (let k = 0; k < F; k++) {
          yr[k] += a[k] * wr[k] - c[k] * wi[k]
          yi[k] += a[k] * wi[k] + c[k] * wr[k]
        }
      }
      ifft(yr, yi)
      let ed = 0
      let ee = 0
      let ey = 0
      for (let i = 0; i < B; i++) {
        const d = s + i < n ? take[s + i] : 0
        const y = yr[B + i]
        const e = d - y
        er[i] = 0
        er[B + i] = e
        ed += d * d
        ee += e * e
        ey += y * y
        if (store) { echo[s + i] = y; err[s + i] = e }
      }
      if (!adapt) continue
      // double talk: far-end silent, or the take is far louder than the lowest take/ref ratio seen so far
      const ratio = ed / (xe + 1e-9)
      if (xe > 1e-8) gmin = Math.min(gmin * 1.002, ratio)
      const farActive = xe > 1e-6
      const dt = !farActive || ratio > 4 * gmin + 1e-9 || ee > 1.5 * ed + 1e-9
      const mu = dt ? 0.1 : 0.5
      void ey
      ei.fill(0)
      fft(er, ei)
      // smoothed normaliser
      for (let k = 0; k < F; k++) {
        let s2 = 0
        for (let p = 0; p < P; p++) { const q = (head - p + P) % P; s2 += Xr[q][k] * Xr[q][k] + Xi[q][k] * Xi[q][k] }
        pow[k] = 0.85 * pow[k] + 0.15 * s2 + 1e-7
      }
      for (let p = 0; p < P; p++) {
        const q = (head - p + P) % P
        const a = Xr[q], c = Xi[q], wr = Wr[p], wi = Wi[p]
        for (let k = 0; k < F; k++) {
          const g = mu / pow[k]
          wr[k] += g * (a[k] * er[k] + c[k] * ei[k])
          wi[k] += g * (a[k] * ei[k] - c[k] * er[k])
        }
      }
      // gradient constraint on one partition per block
      const w = cp
      cp = (cp + 1) % P
      tr.set(Wr[w]); ti.set(Wi[w])
      ifft(tr, ti)
      for (let i = B; i < F; i++) { tr[i] = 0; ti[i] = 0 }
      fft(tr, ti)
      Wr[w].set(tr); Wi[w].set(ti)
    }
  }

  // warm-up on the first 20 s, then the full pass
  const warm = Math.min(nb, Math.ceil((20 * sr) / B))
  const reps = 3
  for (let rp = 0; rp < reps; rp++) {
    for (let b = 0; b < warm; b += 256) {
      pass(b, Math.min(warm, b + 256), true, false)
      yield 0.05 + 0.15 * ((rp * warm + b) / (reps * warm))
    }
  }
  for (let b = 0; b < nb; b += 256) {
    pass(b, Math.min(nb, b + 256), true, true)
    yield 0.2 + 0.45 * (b / nb)
  }

  // residual suppressor: sine-window STFT, per-bin coherence between error and echo estimate
  const SN = 2048
  const SH = 1024
  const SK = SN / 2
  const win = new Float32Array(SN)
  for (let i = 0; i < SN; i++) win[i] = Math.sin((Math.PI * (i + 0.5)) / SN)
  const out = new Float32Array(n + SN)
  const Seey = new Float32Array(SK + 1)
  const Seyy = new Float32Array(SK + 1)
  const Sr2 = new Float32Array(SK + 1)
  const Si2 = new Float32Array(SK + 1)
  const Sey = Sr2
  void Sey
  const ar = new Float32Array(SN), ai = new Float32Array(SN), cr = new Float32Array(SN), ci = new Float32Array(SN)
  const gPrev = new Float32Array(SK + 1).fill(1)
  const alpha = 0.97
  const frames = Math.ceil(n / SH) + 1
  const floorP = floor * floor
  for (let f = 0; f < frames; f++) {
    const s = f * SH - SH
    for (let i = 0; i < SN; i++) {
      const j = s + i
      const ok = j >= 0 && j < nb * B
      ar[i] = ok ? err[j] * win[i] : 0
      cr[i] = ok ? echo[j] * win[i] : 0
    }
    ai.fill(0); ci.fill(0)
    fft(ar, ai)
    fft(cr, ci)
    for (let k = 0; k <= SK; k++) {
      const e2 = ar[k] * ar[k] + ai[k] * ai[k]
      const y2 = cr[k] * cr[k] + ci[k] * ci[k]
      Seey[k] = alpha * Seey[k] + (1 - alpha) * e2
      Seyy[k] = alpha * Seyy[k] + (1 - alpha) * y2
      Sr2[k] = alpha * Sr2[k] + (1 - alpha) * (ar[k] * cr[k] + ai[k] * ci[k])
      Si2[k] = alpha * Si2[k] + (1 - alpha) * (ai[k] * cr[k] - ar[k] * ci[k])
      // residual echo power in this frame: |c|^2 |Y|^2 with c = Sey / Syy
      const c2 = (Sr2[k] * Sr2[k] + Si2[k] * Si2[k]) / (Seyy[k] * Seyy[k] + EPS)
      const resid = 1.6 * c2 * y2
      let g = 1 - resid / (e2 + EPS)
      if (!(g > floorP)) g = floorP
      if (g > 1) g = 1
      let ga = Math.sqrt(g)
      // fast attack, slow release in the gain to avoid musical noise
      ga = ga < gPrev[k] ? ga : gPrev[k] + 0.5 * (ga - gPrev[k])
      gPrev[k] = ga
      ar[k] *= ga; ai[k] *= ga
      if (k > 0 && k < SK) { ar[SN - k] = ar[k]; ai[SN - k] = -ai[k] }
    }
    ifft(ar, ai)
    for (let i = 0; i < SN; i++) {
      const j = s + i
      if (j >= 0 && j < out.length) out[j] += ar[i] * win[i]
    }
    if ((f & 127) === 127) yield 0.65 + 0.35 * (f / frames)
  }
  return { voice: out.slice(0, n), bleedDb, delayMs }
}

/** Synchronous canceller. ref must be the played backing on the take's timeline (mono, same sample rate). */
export function cancelBacking(take: Float32Array, ref: Float32Array, sr: number, opts: AecOpts = {}): AecResult {
  const g = run(take, ref, sr, opts)
  for (;;) {
    const s = g.next()
    if (s.done) return s.value
  }
}

/** Same, but yields to the event loop between chunks. */
export async function cancelBackingAsync(take: Float32Array, ref: Float32Array, sr: number, opts: AecOpts = {}, onProgress?: (f: number) => void): Promise<AecResult> {
  const g = run(take, ref, sr, opts)
  for (;;) {
    const s = g.next()
    if (s.done) return s.value
    onProgress?.(s.value)
    await new Promise<void>((res) => setTimeout(res, 0))
  }
}
