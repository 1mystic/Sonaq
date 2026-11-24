import { useCallback, useEffect, useRef, useState } from 'react'
import type { PitchFrame } from '../types'
import { createMetronome, type Metronome, type MetronomeOpts } from './metronome'
import { startPitch } from './pitch'
import { startRecording } from './recorder'

const HISTORY_MS = 6000
const UI_INTERVAL_MS = 33

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong with the microphone.')

export function usePitch(active: boolean): {
  frame: PitchFrame | null
  history: PitchFrame[]
  error: string | null
  start: () => Promise<void>
  stop: () => void
  /** Full-rate history (last 6 s) without causing re-renders. */
  getHistory: () => PitchFrame[]
} {
  const [frame, setFrame] = useState<PitchFrame | null>(null)
  const [history, setHistory] = useState<PitchFrame[]>([])
  const [error, setError] = useState<string | null>(null)
  const hist = useRef<PitchFrame[]>([])
  const stopRef = useRef<(() => void) | null>(null)
  const starting = useRef(false)
  const lastUi = useRef(0)

  const stop = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    starting.current = false
  }, [])

  const start = useCallback(async () => {
    if (stopRef.current || starting.current) return
    starting.current = true
    setError(null)
    hist.current = []
    try {
      const s = await startPitch((f) => {
        const h = hist.current
        h.push(f)
        const cutoff = f.t - HISTORY_MS
        let k = 0
        while (k < h.length && h[k].t < cutoff) k++
        if (k) h.splice(0, k)
        if (f.t - lastUi.current >= UI_INTERVAL_MS) {
          lastUi.current = f.t
          setFrame(f)
          setHistory(h.slice())
        }
      })
      if (!starting.current) s() // stopped while awaiting permission
      else stopRef.current = s
    } catch (e) {
      setError(msg(e))
    } finally {
      starting.current = stopRef.current !== null
    }
  }, [])

  useEffect(() => {
    if (active) void start()
    else stop()
    return stop
  }, [active, start, stop])

  const getHistory = useCallback(() => hist.current, [])
  return { frame, history, error, start, stop, getHistory }
}

export function useMetronome(): {
  running: boolean
  bpm: number
  beat: number
  start: (bpm: number, beatsPerBar: number, opts?: MetronomeOpts, onBeat?: (beat: number, time: number, perfTime: number) => void) => void
  stop: () => void
  setBpm: (b: number) => void
} {
  const m = useRef<Metronome | null>(null)
  const [running, setRunning] = useState(false)
  const [bpm, setBpmState] = useState(90)
  const [beat, setBeat] = useState(-1)

  const get = () => (m.current ??= createMetronome())

  const start = useCallback<ReturnType<typeof useMetronome>['start']>((b, bpb, opts, onBeat) => {
    setBpmState(b)
    get().start(
      b,
      bpb,
      (beatNo, t, p) => {
        setBeat(beatNo)
        onBeat?.(beatNo, t, p)
      },
      opts,
    )
    setRunning(true)
  }, [])
  const stop = useCallback(() => {
    m.current?.stop()
    setRunning(false)
    setBeat(-1)
  }, [])
  const setBpm = useCallback((b: number) => {
    setBpmState(b)
    m.current?.setBpm(b)
  }, [])

  useEffect(() => () => m.current?.stop(), [])
  return { running, bpm, beat, start, stop, setBpm }
}

export function useRecorder(): {
  recording: boolean
  blob: Blob | null
  url: string | null
  error: string | null
  start: () => Promise<void>
  stop: () => Promise<Blob | null>
  clear: () => void
} {
  const [recording, setRecording] = useState(false)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const rec = useRef<{ stop(): Promise<Blob> } | null>(null)
  const urlRef = useRef<string | null>(null)

  const clear = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    setUrl(null)
    setBlob(null)
  }, [])

  const start = useCallback(async () => {
    if (rec.current) return
    setError(null)
    clear()
    try {
      rec.current = await startRecording()
      setRecording(true)
    } catch (e) {
      setError(msg(e))
    }
  }, [clear])

  const stop = useCallback(async () => {
    const r = rec.current
    if (!r) return null
    rec.current = null
    const b = await r.stop()
    const u = URL.createObjectURL(b)
    urlRef.current = u
    setBlob(b)
    setUrl(u)
    setRecording(false)
    return b
  }, [])

  useEffect(
    () => () => {
      void rec.current?.stop()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    },
    [],
  )
  return { recording, blob, url, error, start, stop, clear }
}
