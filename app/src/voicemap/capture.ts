import type { PitchFrame } from '../types'
import { binOf } from './model'
import { useVoiceMap } from './store'

const GATE = 0.9
const SAMPLE_MS = 50 // at most ~20 samples per second
const FLUSH_MS = 2500

let pending: Record<number, number> = {}
let dirty = false
let lastT = 0
let timer: ReturnType<typeof setTimeout> | null = null

export function flushVoiceMap(): void {
  if (timer) { clearTimeout(timer); timer = null }
  if (!dirty) return
  const d = pending
  pending = {}
  dirty = false
  try { useVoiceMap.getState().addBatch(d) } catch { /* never throw */ }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushVoiceMap() })
  window.addEventListener('pagehide', flushVoiceMap)
}

/** Cheap global sink fed by startPitch. Bins voiced, clear frames; flushes to the persisted store in batches. */
export function feedVoiceMap(f: PitchFrame): void {
  try {
    if (f.midi == null || f.clarity < GATE) return
    if (f.t - lastT < SAMPLE_MS) return
    const i = binOf(f.midi, f.rms)
    if (i < 0) return
    lastT = f.t
    pending[i] = (pending[i] ?? 0) + 1
    dirty = true
    if (!timer) timer = setTimeout(flushVoiceMap, FLUSH_MS)
  } catch { /* never throw */ }
}
