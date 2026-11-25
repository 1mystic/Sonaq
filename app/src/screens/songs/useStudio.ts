import { useCallback, useEffect, useRef, useState } from 'react'
import { startPitch, startRecording } from '@/audio'
import type { PitchFrame } from '@/types'
import { decodeSongFile } from '@/songs/analysis'
import { beatTimes } from '@/songs/dsp'
import { getSong, getSongBlob, putSong } from '@/songs/db'
import type { SungFrame } from '@/songs/feedback'
import { SongPlayer } from '@/songs/player'
import type { Song } from '@/songs/types'
import { useRecordTips } from '@/ui'

/* ---------------- load song + player ---------------- */
export function useSongPlayer(songId: string | undefined) {
  const [song, setSongState] = useState<Song | null>(null)
  const [player, setPlayer] = useState<SongPlayer | null>(null)
  const [mono, setMono] = useState<{ data: Float32Array; sr: number } | null>(null)
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const songRef = useRef<Song | null>(null)

  useEffect(() => {
    let dead = false
    let pl: SongPlayer | null = null
    setLoading(true)
    setError(null)
    ;(async () => {
      try {
        if (!songId) throw new Error('No song selected.')
        const s = await getSong(songId)
        if (!s) throw new Error('This song is not in your library on this device.')
        const blob = await getSongBlob(songId)
        if (!blob) throw new Error('The audio for this song is missing from this device.')
        const d = await decodeSongFile(blob)
        if (dead) return
        pl = new SongPlayer(d.buffer)
        pl.setBeats(beatTimes(s.bpm, s.beatOffsetSec, s.durationSec))
        pl.setTranspose(s.transposeSemis)
        songRef.current = s
        setSongState(s)
        setMono({ data: d.mono, sr: d.buffer.sampleRate })
        setBuffer(d.buffer)
        setPlayer(pl)
        setLoading(false)
      } catch (e) {
        if (!dead) {
          setError(e instanceof Error ? e.message : 'Could not open this song.')
          setLoading(false)
        }
      }
    })()
    return () => {
      dead = true
      pl?.dispose()
      setPlayer(null)
    }
  }, [songId])

  const update = useCallback((patch: Partial<Song> | ((s: Song) => Partial<Song>)) => {
    const cur = songRef.current
    if (!cur) return
    const next = { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) }
    songRef.current = next
    setSongState(next)
    void putSong(next)
  }, [])

  return { song, update, player, mono, buffer, loading, error }
}

/* ---------------- playhead position ---------------- */
export function usePosition(player: SongPlayer | null): number {
  const [pos, setPos] = useState(0)
  useEffect(() => {
    if (!player) return
    let raf = 0
    let last = 0
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      if (t - last < 33) return
      last = t
      const p = player.getPosition()
      setPos((old) => (Math.abs(old - p) > 0.004 ? p : old))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [player])
  return pos
}

/* ---------------- a recorded run (sing along, echo, hum) ---------------- */
export interface RunResult {
  frames: SungFrame[]
  blob?: Blob
  /** Song time (s) at t=0 of the recording; only set for 'along' runs. */
  recStartSec?: number
  from: number
  to: number
  durationSec: number
  completed: boolean
}
export interface RunOpts {
  from: number
  to: number
  rate: number
  mode: 'along' | 'echo'
  /** Which headphones tip to show before the mic opens (default 'sing'). */
  kind?: 'sing' | 'cover'
  /** Seconds of song to play before `from` so the singer can come in. */
  preroll?: number
  onDone: (r: RunResult) => void
}
export type RunPhase = 'idle' | 'listen' | 'sing'

export function useRun(player: SongPlayer | null, latencyMs: number) {
  const { confirmRecording } = useRecordTips()
  const [phase, setPhase] = useState<RunPhase>('idle')
  const [error, setError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(0)
  const [live, setLive] = useState<PitchFrame[]>([])
  const R = useRef({
    active: false,
    capturing: false,
    clock: (() => 0) as () => number,
    frames: [] as SungFrame[],
    disp: [] as PitchFrame[],
    stopPitch: null as null | (() => void),
    rec: null as null | { stop(): Promise<Blob> },
    recStart: undefined as number | undefined,
    raf: 0,
    opts: null as RunOpts | null,
    t0: 0,
    perf0: 0,
  })

  const finish = useCallback(async (completed: boolean) => {
    const r = R.current
    if (!r.active) return
    r.active = false
    cancelAnimationFrame(r.raf)
    r.stopPitch?.()
    r.stopPitch = null
    player?.pause()
    let blob: Blob | undefined
    try { blob = await r.rec?.stop() } catch { /* mic only */ }
    r.rec = null
    r.capturing = false
    setPhase('idle')
    const o = r.opts
    if (o) o.onDone({ frames: r.frames, blob, recStartSec: o.mode === 'along' ? r.recStart : undefined, from: o.from, to: o.to, durationSec: Math.max(0, r.clock() - o.from), completed })
  }, [player])

  const start = useCallback(async (o: RunOpts) => {
    const r = R.current
    if (!player || r.active) return
    // Headphones tip: always shown before the mic opens. Cancel leaves the run idle.
    if (!(await confirmRecording({ kind: o.kind ?? 'sing' }))) return
    setError(null)
    r.active = true
    r.opts = o
    r.frames = []
    r.disp = []
    r.capturing = false
    r.recStart = undefined
    player.setLoop(null)
    player.setRate(o.rate)
    try {
      r.stopPitch = await startPitch((f) => {
        if (!r.capturing) return
        const sec = r.clock() - latencyMs / 1000
        r.frames.push({ songSec: sec, midi: f.midi })
        r.disp.push({ ...f, t: sec * 1000 })
        const cut = sec * 1000 - 9000
        let k = 0
        while (k < r.disp.length && r.disp[k].t < cut) k++
        if (k) r.disp.splice(0, k)
      })
    } catch (e) {
      r.active = false
      setError(e instanceof Error ? e.message : 'Could not start the microphone.')
      return
    }
    const beginCapture = async () => {
      r.capturing = true
      try { r.rec = await startRecording() } catch { r.rec = null }
    }
    const loopUi = () => {
      if (!r.active) return
      r.raf = requestAnimationFrame(loopUi)
      setNowMs(r.clock() * 1000)
      setLive(r.disp.slice())
    }

    if (o.mode === 'along') {
      player.seek(Math.max(0, o.from - (o.preroll ?? 1.5)))
      r.clock = () => player.getPosition()
      await beginCapture()
      r.recStart = Math.max(0, player.getPosition() - latencyMs / 1000)
      await player.play()
      setPhase('sing')
      r.raf = requestAnimationFrame(loopUi)
      const watch = () => {
        if (!r.active) return
        if (r.clock() >= o.to + 0.2 || !player.state.playing) void finish(r.clock() >= o.to)
        else setTimeout(watch, 80)
      }
      setTimeout(watch, 300)
    } else {
      // echo: the song plays the phrase, then it is the singer's turn on a virtual clock
      r.clock = () => player.getPosition()
      player.seek(o.from)
      await player.play()
      setPhase('listen')
      r.raf = requestAnimationFrame(loopUi)
      const listen = () => {
        if (!r.active) return
        if (r.clock() >= o.to - 0.02 || !player.state.playing) {
          player.pause()
          r.perf0 = performance.now()
          r.clock = () => o.from + ((performance.now() - r.perf0) / 1000) * o.rate
          setPhase('sing')
          void beginCapture()
          const sing = () => {
            if (!r.active) return
            if (r.clock() >= o.to + 0.4) void finish(true)
            else setTimeout(sing, 80)
          }
          setTimeout(sing, 80)
        } else setTimeout(listen, 40)
      }
      setTimeout(listen, 200)
    }
  }, [player, latencyMs, finish, confirmRecording])

  const stop = useCallback(() => { void finish(false) }, [finish])
  useEffect(() => () => { R.current.active = false; cancelAnimationFrame(R.current.raf); R.current.stopPitch?.() }, [])

  return { phase, error, nowMs, live, start, stop, running: phase !== 'idle' }
}
