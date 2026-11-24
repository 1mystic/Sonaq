import { computePeaks, estimateKey, estimateTempo, extractContour } from './dsp'
import type { ReferenceContour } from './types'

type Req =
  | { id: number; type: 'analyze'; samples: Float32Array; sr: number; melody: 'mix' | 'none' }
  | { id: number; type: 'melody'; samples: Float32Array; sr: number; mode: 'stem' | 'mix' }

const post = (m: unknown) => (self as unknown as Worker).postMessage(m)

self.onmessage = (e: MessageEvent<Req>) => {
  const r = e.data
  try {
    if (r.type === 'analyze') {
      const peaks = computePeaks(r.samples)
      post({ id: r.id, progress: 0.05, stage: 'Tempo' })
      const tempo = estimateTempo(r.samples, r.sr, (f) => post({ id: r.id, progress: 0.05 + f * 0.25, stage: 'Tempo' }))
      post({ id: r.id, progress: 0.3, stage: 'Key' })
      const key = estimateKey(r.samples, r.sr, (f) => post({ id: r.id, progress: 0.3 + f * 0.15, stage: 'Key' }))
      let contour: ReferenceContour | undefined
      if (r.melody === 'mix') {
        contour = extractContour(r.samples, r.sr, { mode: 'mix', onProgress: (f) => post({ id: r.id, progress: 0.45 + f * 0.55, stage: 'Melody' }) })
      }
      post({ id: r.id, result: { peaks, tempo, key, contour } })
    } else {
      const contour = extractContour(r.samples, r.sr, { mode: r.mode, onProgress: (f) => post({ id: r.id, progress: f, stage: 'Melody' }) })
      post({ id: r.id, result: { contour } })
    }
  } catch (err) {
    post({ id: r.id, error: err instanceof Error ? err.message : 'Analysis failed' })
  }
}
