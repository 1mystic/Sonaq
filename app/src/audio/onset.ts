import { getAudioContext, resumeAudio } from './context'
import { openMic, rmsOf } from './pitch'

export interface OnsetOptions {
  /** Extra ms subtracted from timestamps (e.g. device/bluetooth latency). Default 0. */
  offsetMs?: number
  /** Minimum gap between onsets. Default 120 ms. */
  refractoryMs?: number
  /** Minimum mean dB rise across bins to count as an onset. Default 5. */
  minRiseDb?: number
  /** Minimum time-domain RMS. Default 0.012. */
  minRms?: number
}

/**
 * Detect claps / "ta" syllables from the mic using half-wave-rectified spectral flux
 * (mean positive dB increase across bins) against an adaptive threshold.
 * cb receives performance.now()-based timestamps compensated for analyser latency.
 */
export async function startOnsets(cb: (t: number) => void, opts: OnsetOptions = {}): Promise<() => void> {
  const stream = await openMic()
  let stopped = false
  let raf = 0
  try {
    await resumeAudio()
    const ctx = getAudioContext()
    const src = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    analyser.smoothingTimeConstant = 0
    src.connect(analyser)
    const bins = analyser.frequencyBinCount
    const spec = new Float32Array(bins)
    const prev = new Float32Array(bins).fill(-100)
    const td = new Float32Array(analyser.fftSize)
    const refractory = opts.refractoryMs ?? 120
    const minRise = opts.minRiseDb ?? 5
    const minRms = opts.minRms ?? 0.012
    // window centre lag + output/input pipeline latency
    const latencyMs =
      (analyser.fftSize / 2 / ctx.sampleRate) * 1000 + (ctx.baseLatency || 0) * 1000 + (opts.offsetMs ?? 0)
    const hist: number[] = []
    let last = -Infinity
    const hi = Math.min(bins, 200)

    const tick = () => {
      if (stopped) return
      raf = requestAnimationFrame(tick)
      analyser.getFloatFrequencyData(spec)
      analyser.getFloatTimeDomainData(td)
      let flux = 0
      for (let i = 1; i < hi; i++) {
        const v = Math.max(spec[i], -100)
        const d = v - prev[i]
        if (d > 0) flux += d
        prev[i] = v
      }
      flux /= hi - 1
      const now = performance.now()
      if (hist.length >= 10) {
        const mean = hist.reduce((a, b) => a + b, 0) / hist.length
        const sd = Math.sqrt(hist.reduce((a, b) => a + (b - mean) ** 2, 0) / hist.length)
        if (flux > Math.max(minRise, mean + 3 * sd) && rmsOf(td) >= minRms && now - last >= refractory) {
          last = now
          cb(now - latencyMs)
        }
      }
      hist.push(flux)
      if (hist.length > 40) hist.shift()
    }
    raf = requestAnimationFrame(tick)
    return () => {
      if (stopped) return
      stopped = true
      cancelAnimationFrame(raf)
      src.disconnect()
      stream.getTracks().forEach((t) => t.stop())
    }
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop())
    throw e
  }
}
