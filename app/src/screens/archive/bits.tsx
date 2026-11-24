import { useCallback, useEffect, useRef, useState } from 'react'
import { getBlob } from '@/archive'
import type { Take } from '@/archive'

export const fmtDur = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export const fmtDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtBytes = (b: number) => (b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`)
const SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const BLACK = new Set([1, 3, 6, 8, 10])
const noteOf = (m: number) => `${SH[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`

/** Key metric line for a take card. */
export function keyMetric(t: Take): string | null {
  const a = t.analysis
  if (!a) return null
  if (t.kind === 'speaking') return a.speech?.syllablesPerMin ? `${a.speech.syllablesPerMin} syl/min (est.)` : a.speech ? `${a.speech.pauseCount} pauses` : null
  if (a.pitch) return `${a.pitch.lowNote} to ${a.pitch.highNote}`
  return null
}

/** Tiny pitch sparkline (or envelope when no pitch). */
export function Sparkline({ take, className }: { take: Take; className?: string }) {
  const a = take.analysis
  const W = 120
  const H = 28
  if (!a) return <div className={className} style={{ height: H }} />
  const track = a.pitch?.track
  if (track && track.some((v) => v !== null)) {
    const vals = track.filter((v): v is number => v !== null)
    const lo = Math.min(...vals)
    const hi = Math.max(...vals, lo + 4)
    let d = ''
    let pen = false
    track.forEach((v, i) => {
      if (v === null) { pen = false; return }
      const x = (i / Math.max(1, track.length - 1)) * W
      const y = H - 3 - ((v - lo) / (hi - lo)) * (H - 6)
      d += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
      pen = true
    })
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className={className} preserveAspectRatio="none" aria-hidden>
        <path d={d} fill="none" stroke="var(--color-flare)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    )
  }
  const env = a.loudness.envelope
  const step = Math.max(1, Math.floor(env.length / 40))
  const bars: number[] = []
  for (let i = 0; i < env.length; i += step) bars.push(env[i])
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} preserveAspectRatio="none" aria-hidden>
      {bars.map((b, i) => <rect key={i} x={(i / bars.length) * W} width={W / bars.length - 1} y={H / 2 - b * (H / 2 - 1)} height={Math.max(1, b * (H - 2))} rx="1" fill="var(--color-flare)" opacity="0.8" />)}
    </svg>
  )
}

/** Waveform from the stored envelope with playhead; click to seek. */
export function Waveform({ take, time, onSeek }: { take: Take; time: number; onSeek?: (sec: number) => void }) {
  const env = take.analysis?.loudness.envelope ?? []
  const W = 600
  const H = 72
  const n = Math.min(env.length, 150)
  const step = env.length / Math.max(1, n)
  const bars = Array.from({ length: n }, (_, i) => {
    let m = 0
    for (let j = Math.floor(i * step); j < Math.floor((i + 1) * step) && j < env.length; j++) m = Math.max(m, env[j])
    return m
  })
  const frac = take.durationSec ? Math.min(1, time / take.durationSec) : 0
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full cursor-pointer touch-none"
      role="img"
      aria-label="Waveform"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        onSeek?.(((e.clientX - r.left) / r.width) * take.durationSec)
      }}
    >
      {bars.map((b, i) => {
        const x = (i / n) * W
        const h = Math.max(2, b * (H - 6))
        return <rect key={i} x={x} y={(H - h) / 2} width={W / n - 1.5} height={h} rx="1.5" fill={i / n <= frac ? 'var(--color-flare)' : 'var(--color-fg-3)'} opacity={i / n <= frac ? 1 : 0.5} />
      })}
      <line x1={frac * W} x2={frac * W} y1="0" y2={H} stroke="var(--color-fg)" strokeWidth="1.5" />
    </svg>
  )
}

/** Static pitch chart with a piano ruler, note gridlines, optional comparison overlay and playhead. */
export function PitchChart({ take, compare, time, onSeek }: { take: Take; compare?: Take | null; time?: number; onSeek?: (sec: number) => void }) {
  const p = take.analysis?.pitch
  if (!p) return <p className="surface-2 rounded-lg p-4 text-meta text-fg-2">Not enough clear pitch in this take to draw a chart.</p>
  const cp = compare?.analysis?.pitch
  const lo = Math.floor(Math.min(p.lowMidi, cp?.lowMidi ?? 999)) - 2
  const hi = Math.ceil(Math.max(p.highMidi, cp?.highMidi ?? -1)) + 2
  const lo2 = Math.min(lo, hi - 11)
  const W = 600
  const RW = 40
  const rows = hi - lo2 + 1
  const rowH = Math.min(16, 260 / rows)
  const H = rows * rowH
  const yOf = (m: number) => (hi + 0.5 - m) * rowH
  const dur = take.durationSec || 1
  const path = (track: (number | null)[], d: number) => {
    let s = ''
    let pen = false
    track.forEach((v, i) => {
      if (v === null) { pen = false; return }
      const x = RW + (i / Math.max(1, track.length - 1)) * (W - RW) * Math.min(1, d / dur)
      s += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${yOf(v).toFixed(1)}`
      pen = true
    })
    return s
  }
  const ms = Array.from({ length: rows }, (_, i) => hi - i)
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full rounded-xl bg-ink-900"
      role="img"
      aria-label="Pitch over time"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        const x = ((e.clientX - r.left) / r.width) * W
        if (x > RW) onSeek?.(((x - RW) / (W - RW)) * dur)
      }}
    >
      {ms.map((m) => (
        <g key={m}>
          <rect x="0" y={yOf(m) - rowH / 2} width={RW} height={rowH} fill={BLACK.has(((m % 12) + 12) % 12) ? 'var(--color-ink-950)' : 'var(--color-ink-700)'} stroke="var(--color-line)" strokeWidth="0.5" />
          {m % 12 === 0 && <text x="4" y={yOf(m) + 3} fontSize="9" fill="var(--color-fg-2)">{noteOf(m)}</text>}
          <line x1={RW} x2={W} y1={yOf(m) + rowH / 2} y2={yOf(m) + rowH / 2} stroke={m % 12 === 0 ? 'var(--color-line-strong)' : 'var(--color-line)'} strokeWidth="0.5" />
        </g>
      ))}
      {cp && <path d={path(cp.track, compare!.durationSec)} fill="none" stroke="var(--color-fg-3)" strokeWidth="1.5" strokeDasharray="4 3" strokeLinecap="round" />}
      <path d={path(p.track, dur)} fill="none" stroke="var(--color-flare)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {time !== undefined && <line x1={RW + (time / dur) * (W - RW)} x2={RW + (time / dur) * (W - RW)} y1="0" y2={H} stroke="var(--color-fg)" strokeWidth="1.5" />}
    </svg>
  )
}

/** Simple line chart (no deps). */
export function LineChart({ points, label, hint, unit = '', invert }: { points: { x: number; y: number }[]; label: string; hint?: string; unit?: string; invert?: boolean }) {
  const W = 300
  const H = 90
  const head = (value?: string) => (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-body font-semibold text-fg">{label}</p>
        {hint && <p className="text-micro text-fg-3 mt-0.5">{hint}</p>}
      </div>
      {value && <p className="font-mono text-title font-semibold tabular-nums leading-none">{value}</p>}
    </div>
  )
  if (points.length < 2) {
    return (
      <div className="surface-1 flex min-h-[176px] flex-col rounded-xl p-5">
        {head(points.length ? `${points[0].y}${unit}` : undefined)}
        <div className="relative mt-3 flex-1">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="none" aria-hidden>
            <line x1="0" x2={W} y1={H - 4} y2={H - 4} stroke="var(--color-line)" />
            <path d={`M6 ${H - 22} C 70 ${H - 30}, 110 ${H - 52}, 160 ${H - 46} S 250 ${H - 70}, ${W - 6} ${H - 64}`} fill="none" stroke="var(--color-line-strong)" strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />
          </svg>
          <p className="text-meta text-fg-2 absolute inset-0 flex items-center justify-center text-center">
            {points.length ? 'Record one more take to see a trend' : 'Record 2 takes to see a trend'}
          </p>
        </div>
      </div>
    )
  }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const y0 = Math.min(...ys)
  const y1 = Math.max(...ys, y0 + 1)
  const X = (x: number) => 6 + ((x - x0) / Math.max(1, x1 - x0)) * (W - 12)
  const Y = (y: number) => H - 8 - ((y - y0) / (y1 - y0)) * (H - 20)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('')
  const last = ys[ys.length - 1]
  const better = invert ? last <= ys[0] : last >= ys[0]
  return (
    <div className="surface-1 flex min-h-[176px] flex-col rounded-xl p-5">
      {head(`${last}${unit}`)}
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label={`${label} over time, ${better ? 'improving' : 'changing'}`}>
        <line x1="0" x2={W} y1={H - 4} y2={H - 4} stroke="var(--color-line)" />
        <path d={d} fill="none" stroke="var(--color-flare)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => <circle key={i} cx={X(p.x)} cy={Y(p.y)} r="2.5" fill="var(--color-flare)" />)}
      </svg>
    </div>
  )
}

/* ---- audio playback (one at a time across the screen) ---- */
let current: { stop: () => void } | null = null

export function useTakeAudio(take: Take | null) {
  const el = useRef<HTMLAudioElement | null>(null)
  const url = useRef<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [rate, setRateState] = useState(1)
  const rateRef = useRef(1)
  const id = take?.id

  const stop = useCallback(() => { el.current?.pause(); setPlaying(false) }, [])

  useEffect(() => () => {
    el.current?.pause()
    el.current = null
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = null
    if (current && current.stop === stop) current = null
  }, [id, stop])

  const ensure = useCallback(async () => {
    if (el.current) return el.current
    if (!id) return null
    const blob = await getBlob(id)
    if (!blob) return null
    url.current = URL.createObjectURL(blob)
    const a = new Audio(url.current)
    a.preload = 'auto'
    a.playbackRate = rateRef.current
    a.ontimeupdate = () => setTime(a.currentTime)
    a.onended = () => { setPlaying(false); setTime(0) }
    a.onpause = () => setPlaying(false)
    a.onplay = () => setPlaying(true)
    el.current = a
    return a
  }, [id])

  const toggle = useCallback(async () => {
    const a = await ensure()
    if (!a) return
    if (!a.paused) { a.pause(); return }
    current?.stop()
    current = { stop }
    await a.play().catch(() => setPlaying(false))
  }, [ensure, stop])

  const seek = useCallback(async (sec: number) => {
    const a = await ensure()
    if (!a) return
    a.currentTime = Math.max(0, sec)
    setTime(a.currentTime)
  }, [ensure])

  const setRate = useCallback((r: number) => {
    rateRef.current = r
    setRateState(r)
    if (el.current) el.current.playbackRate = r
  }, [])

  return { playing, time, rate, toggle, seek, setRate }
}
