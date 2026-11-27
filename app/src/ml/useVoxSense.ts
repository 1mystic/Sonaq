import { useCallback, useEffect, useRef, useState } from 'react'
import { WINDOW_SAMPLES, resampleTo16k } from './features'
import { getVoxSense } from './voxsense'
import type { VoxFrame, VoxSenseResult, VoxSenseSource } from './types'

const KEY = 'sonaq-voxsense'

/** "Voice insights" preference, persisted in localStorage. Default on. */
export function useVoiceInsightsPref(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => {
    try { return localStorage.getItem(KEY) !== '0' } catch { return true }
  })
  const set = useCallback((v: boolean) => {
    setOn(v)
    try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* private mode */ }
  }, [])
  return [on, set]
}

export interface UseVoxSenseOptions {
  enabled: boolean
  /** Growing PitchFrame list (only the tail is read). */
  frames: VoxFrame[]
  range?: { lo: number; hi: number }
  /** Windows per second. Default 2. */
  rate?: number
}

export interface UseVoxSense {
  result: VoxSenseResult | null
  source: VoxSenseSource
  /** Optional: feed raw mic blocks (any sample rate) to unlock the spectral cues and the model. */
  pushAudio: (block: Float32Array, sampleRate: number) => void
}

const EMA = 0.45
function blend(prev: VoxSenseResult | null, next: VoxSenseResult): VoxSenseResult {
  if (!prev || prev.source !== next.source) return next
  const mix = (a: number, b: number) => a + (b - a) * EMA
  const techniques = { ...next.techniques }
  for (const k of Object.keys(techniques) as (keyof typeof techniques)[]) techniques[k] = mix(prev.techniques[k], next.techniques[k])
  return {
    ...next,
    register: { position: mix(prev.register.position, next.register.position), cls: next.register.cls },
    techniques,
    strain: mix(prev.strain, next.strain),
    confidence: mix(prev.confidence, next.confidence),
  }
}

export function useVoxSense({ enabled, frames, range, rate = 2 }: UseVoxSenseOptions): UseVoxSense {
  const [result, setResult] = useState<VoxSenseResult | null>(null)
  const [source, setSource] = useState<VoxSenseSource>('lite')
  const framesRef = useRef(frames)
  framesRef.current = frames
  const rangeRef = useRef(range)
  rangeRef.current = range
  const ring = useRef<{ buf: Float32Array; filled: number }>({ buf: new Float32Array(WINDOW_SAMPLES), filled: 0 })

  const pushAudio = useCallback((block: Float32Array, sr: number) => {
    const x = resampleTo16k(block, sr)
    const r = ring.current
    if (x.length >= WINDOW_SAMPLES) { r.buf.set(x.subarray(x.length - WINDOW_SAMPLES)); r.filled = WINDOW_SAMPLES; return }
    r.buf.copyWithin(0, x.length)
    r.buf.set(x, WINDOW_SAMPLES - x.length)
    r.filled = Math.min(WINDOW_SAMPLES, r.filled + x.length)
  }, [])

  useEffect(() => {
    if (!enabled) { setResult(null); return }
    let alive = true
    let timer = 0
    let busy = false
    let lastT = -1
    let lastChange = performance.now()
    getVoxSense().then((an) => {
      if (!alive) return
      setSource(an.source)
      timer = window.setInterval(async () => {
        if (busy) return
        const all = framesRef.current
        const last = all.length ? all[all.length - 1] : null
        if (!last) return
        if (last.t !== lastT) { lastT = last.t; lastChange = performance.now() }
        else if (performance.now() - lastChange > 1500) { setResult(null); return }
        let i = all.length - 1
        while (i > 0 && all[i - 1].t >= last.t - 1000) i--
        busy = true
        try {
          const audio = ring.current.filled >= WINDOW_SAMPLES ? ring.current.buf.slice() : null
          const r = await an.analyze({ frames: all.slice(i), audio, range: rangeRef.current })
          if (alive) setResult((prev) => (r.confidence === 0 ? null : blend(prev, r)))
        } finally { busy = false }
      }, 1000 / rate)
    })
    return () => { alive = false; window.clearInterval(timer) }
  }, [enabled, rate])

  return { result, source, pushAudio }
}

