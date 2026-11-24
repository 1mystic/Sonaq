import { analyzeSamples, type AnalyzeOptions } from './analyze-core'

interface Req { samples: Float32Array; sampleRate: number; opts: Omit<AnalyzeOptions, 'onProgress'> }
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<Req>) => void) | null
  postMessage(msg: unknown): void
}
ctx.onmessage = (e) => {
  try {
    const { samples, sampleRate, opts } = e.data
    const result = analyzeSamples(samples, sampleRate, { ...opts, onProgress: (p) => ctx.postMessage({ progress: p }) })
    ctx.postMessage({ result })
  } catch (err) {
    ctx.postMessage({ error: err instanceof Error ? err.message : 'Analysis failed' })
  }
}
