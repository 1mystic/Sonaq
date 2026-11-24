export * from './types'
export { saveTake, listTakes, getTake, getBlob, updateTake, deleteTake, exportTake, storageEstimate, requestPersist, subscribeArchive } from './db'
export { analyzeBlob } from './analyze'
export { analyzeSamples } from './analyze-core'
export { buildFeedback } from './feedback'
export { useTakes } from './useTakes'
import { saveTake } from './db'
import type { Take, TakeMeta } from './types'

/** One-call helper for other screens: store a recording, analyse it and get the Take back. */
export function saveRecordingToArchive(blob: Blob, meta: TakeMeta, onProgress?: (frac: number) => void): Promise<Take> {
  return saveTake(blob, meta, onProgress)
}
