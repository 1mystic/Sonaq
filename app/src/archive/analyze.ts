import { analyzeSamples } from './analyze-core'
import type { TakeAnalysis, TakeKind } from './types'

export interface AnalyzeBlobOptions {
  kind: TakeKind
  targetNote?: string
  onProgress?: (frac: number) => void
}

async function decode(blob: Blob): Promise<{ samples: Float32Array; sampleRate: number }> {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) throw new Error('Web Audio is not supported in this browser.')
  const ctx = new Ctor()
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer())
    const n = buf.length
    const out = new Float32Array(n)
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const ch = buf.getChannelData(c)
      for (let i = 0; i < n; i++) out[i] += ch[i] / buf.numberOfChannels
    }
    return { samples: out, sampleRate: buf.sampleRate }
  } finally {
    void ctx.close()
  }
}

function inWorker(samples: Float32Array, sampleRate: number, o: AnalyzeBlobOptions): Promise<TakeAnalysis> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./analyze.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<{ progress?: number; result?: TakeAnalysis; error?: string }>) => {
      const d = e.data
      if (d.progress !== undefined) o.onProgress?.(d.progress)
      else if (d.result) { w.terminate(); resolve(d.result) }
      else { w.terminate(); reject(new Error(d.error ?? 'Analysis failed')) }
    }
    w.onerror = (ev) => { w.terminate(); reject(new Error(ev.message || 'Worker failed')) }
    w.postMessage({ samples, sampleRate, opts: { kind: o.kind, targetNote: o.targetNote } })
  })
}

/** Decode a recording and analyse it fully offline. Uses a Web Worker when possible. */
export async function analyzeBlob(blob: Blob, o: AnalyzeBlobOptions): Promise<TakeAnalysis> {
  const { samples, sampleRate } = await decode(blob)
  if (typeof Worker !== 'undefined') {
    try {
      return await inWorker(samples.slice(), sampleRate, o)
    } catch {
      /* fall through to main thread */
    }
  }
  await new Promise((r) => setTimeout(r, 0))
  return analyzeSamples(samples, sampleRate, o)
}
