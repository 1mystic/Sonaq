import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Check, MicOff } from 'lucide-react'
import type { Exercise, ExerciseMetrics, Mechanic, NoteName, PitchFrame } from '@/types'
import { noteToMidi, stopAll } from '@/audio'
import { Button, PitchTrace, cn } from '@/ui'
import type { PitchTarget } from '@/ui'

/* ---------- runner contract ---------- */
export interface RunResult {
  score: number
  metrics: ExerciseMetrics
}
export type MechOf<K extends Mechanic['kind']> = Extract<Mechanic, { kind: K }>
export interface RunnerProps<K extends Mechanic['kind']> {
  exercise: Exercise
  mech: MechOf<K>
  onFinish: (r: RunResult) => void
  onProgress: (p: number) => void
  /** Rhythm only: mic unavailable, tap only. */
  tapOnly?: boolean
}

export const BCP47: Record<string, string> = {
  ja: 'ja-JP', hi: 'hi-IN', zh: 'zh-CN', ko: 'ko-KR', es: 'es-ES', it: 'it-IT', la: 'it-IT',
  fr: 'fr-FR', en: 'en-US', de: 'de-DE', ar: 'ar-SA', ta: 'ta-IN', pt: 'pt-PT',
}

export function buzz(on: boolean, ms: number | number[] = 12) {
  if (on && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { navigator.vibrate(ms) } catch { /* ignore */ }
  }
}

/* ---------- async flow with cancellation ---------- */
export interface Flow {
  alive: () => boolean
  wait: (ms: number) => Promise<boolean>
}
/** Runs `run` once on mount; cancelled (and audio stopped) on unmount. */
export function useFlow(run: (f: Flow) => Promise<void>) {
  const ref = useRef(run)
  ref.current = run
  useEffect(() => {
    let alive = true
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const f: Flow = {
      alive: () => alive,
      wait: (ms) =>
        new Promise((res) => {
          const id = setTimeout(() => { timers.delete(id); res(alive) }, ms)
          timers.add(id)
        }),
    }
    void ref.current(f).catch(() => undefined)
    return () => {
      alive = false
      timers.forEach(clearTimeout)
      stopAll()
    }
  }, [])
}

/* ---------- frame collection past the 6 s history window ---------- */
export function useCollector(getHistory: () => PitchFrame[]) {
  const gh = useRef(getHistory)
  gh.current = getHistory
  const buf = useRef<PitchFrame[]>([])
  const last = useRef(0)
  const since = useRef(0)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  return useMemo(() => {
    const pull = () => {
      for (const f of gh.current()) {
        if (f.t > last.current && f.t >= since.current) { buf.current.push(f); last.current = f.t }
      }
    }
    return {
      start(sinceT: number = performance.now()) {
        buf.current = []
        since.current = sinceT
        last.current = sinceT - 1
        if (timer.current) clearInterval(timer.current)
        timer.current = setInterval(pull, 40)
      },
      stop(): PitchFrame[] {
        pull()
        if (timer.current) clearInterval(timer.current)
        timer.current = null
        return buf.current
      },
    }
  }, [])
}

export function useNow(active = true): number {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (!active) return
    let raf = 0
    const loop = () => { setNow(performance.now()); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [active])
  return now
}

/* ---------- maths ---------- */
export const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0)
export const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x))
export const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }

/** Signed cents (midi - target) folded to the nearest octave. */
export function foldCents(midi: number, target: number): number {
  const raw = (midi - target) * 100
  return raw - Math.round(raw / 1200) * 1200
}
export function signedCents(frames: PitchFrame[], target: number): number | null {
  const v = frames.filter((f) => f.midi != null).map((f) => foldCents(f.midi as number, target))
  return v.length ? mean(v) : null
}
export function liveStability(frames: PitchFrame[]): number {
  const now = performance.now()
  const v = frames.filter((f) => f.midi != null && f.t > now - 1000).map((f) => f.midi as number)
  if (v.length < 6) return 0
  const m = mean(v)
  const sd = Math.sqrt(mean(v.map((x) => (x - m) ** 2))) * 100
  return clamp(1 - (sd - 5) / 55, 0, 1)
}

type Scored = ExerciseMetrics & { score: number }
export function aggregate(list: Scored[]): Scored {
  const pick = (k: 'centsMeanAbs' | 'inTunePct' | 'stability' | 'timingMeanAbsMs') => {
    const v = list.map((s) => s[k]).filter((x): x is number => x != null)
    return v.length ? mean(v) : undefined
  }
  const voicedList = list.filter((s) => s.lowest != null)
  const out: Scored = { score: Math.round(mean(list.map((s) => s.score))) }
  const c = pick('centsMeanAbs'); if (c != null) out.centsMeanAbs = Math.round(c * 10) / 10
  const i = pick('inTunePct'); if (i != null) out.inTunePct = Math.round(i)
  const s = pick('stability'); if (s != null) out.stability = Math.round(s * 100) / 100
  const t = pick('timingMeanAbsMs'); if (t != null) out.timingMeanAbsMs = Math.round(t)
  if (voicedList.length) {
    const lo = voicedList.map((x) => noteToMidi(x.lowest as NoteName))
    const hi = voicedList.map((x) => noteToMidi(x.highest as NoteName))
    const mn = voicedList[lo.indexOf(Math.min(...lo))].lowest
    const mx = voicedList[hi.indexOf(Math.max(...hi))].highest
    out.lowest = mn; out.highest = mx
  }
  const corr = list.filter((x) => x.correct != null)
  if (corr.length) {
    out.correct = corr.reduce((a, x) => a + (x.correct ?? 0), 0)
    out.total = corr.reduce((a, x) => a + (x.total ?? 0), 0)
  }
  return out
}

export function friendlyCents(abs: number): string {
  if (abs <= 15) return 'Right on the note'
  if (abs <= 35) return 'Very close'
  if (abs <= 70) return 'Getting closer'
  return 'Keep exploring: slide gently toward the reference'
}

export function traceRange(comf: { low: NoteName; high: NoteName }, extra: number[] = []) {
  let min = noteToMidi(comf.low) - 4
  let max = noteToMidi(comf.high) + 4
  if (extra.length) {
    min = Math.min(min, Math.min(...extra) - 2)
    max = Math.max(max, Math.max(...extra) + 2)
  }
  return { minMidi: Math.round(min), maxMidi: Math.round(max) }
}

/* ---------- shared UI ---------- */
export function LiveTrace({ getFrames, targets, curve, minMidi, maxMidi, height = 240, windowMs = 6000 }: {
  getFrames: () => PitchFrame[]
  targets?: PitchTarget[]
  curve?: { t: number; midi: number }[]
  minMidi: number
  maxMidi: number
  height?: number
  windowMs?: number
}) {
  const now = useNow()
  const tall = typeof window !== 'undefined' && window.innerWidth >= 768
  return (
    <div className="border-line surface-1 shadow-e1 overflow-hidden rounded-2xl border">
      <PitchTrace frames={getFrames()} targets={targets} curve={curve} now={now} minMidi={minMidi} maxMidi={maxMidi} height={tall ? Math.round(Math.min(440, Math.max(height * 1.3, window.innerHeight * 0.4))) : height} windowMs={windowMs} />
    </div>
  )
}

export function NoteBubble({ frame, targetMidi, className }: { frame: PitchFrame | null; targetMidi?: number; className?: string }) {
  const live = frame && frame.midi != null && performance.now() - frame.t < 400 ? frame : null
  const cents = live ? (targetMidi != null ? foldCents(live.midi as number, targetMidi) : live.cents) : 0
  const a = Math.abs(cents)
  const tone = !live ? 'text-fg-3' : a <= 15 ? 'text-ok' : a <= 35 ? 'text-near' : 'text-off'
  const Icon = a <= 15 ? Check : cents > 0 ? ArrowDown : ArrowUp
  const word = !live ? 'Listening' : a <= 15 ? 'In tune' : cents > 0 ? 'A bit sharp: ease down' : 'A bit flat: lift up'
  return (
    <div className={cn('min-w-0', className)} aria-live="polite">
      <div className="flex items-baseline gap-3">
        <span className="text-display font-mono font-bold tabular-nums">{live?.note ?? '--'}</span>
        <span className={cn('font-mono text-body tabular-nums', tone)}>{live ? `${cents > 0 ? '+' : ''}${Math.round(cents)}¢` : ''}</span>
      </div>
      <p className={cn('text-meta mt-1 flex items-center gap-1.5', tone)}>
        {live && <Icon className="size-4" aria-hidden />}
        {word}
      </p>
    </div>
  )
}

export function MicProblem({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div role="alert" className="surface-1 border-line mt-4 flex items-start gap-3 rounded-xl border p-4">
      <MicOff className="text-off mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold">We can't hear the mic</p>
        <p className="text-meta text-fg-2 mt-1">{error}</p>
        <Button size="sm" variant="surface" className="mt-3" onClick={onRetry}>Try again</Button>
      </div>
    </div>
  )
}

/** Thin calm meter (no inset shadow), for progress and steadiness. */
export function Meter({ value, label, className }: { value: number; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className={cn('bg-ink-700 h-1.5 w-full overflow-hidden rounded-full', className)}>
      <div className="bg-accent h-full rounded-full transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
    </div>
  )
}

export function RepDots({ total, current }: { total: number; current: number }) {
  return (
    <div className="flex items-center justify-center gap-1.5" aria-label={`Rep ${Math.min(current + 1, total)} of ${total}`}>
      {Array.from({ length: Math.min(total, 24) }, (_, i) => (
        <span key={i} className={cn('h-1.5 rounded-full transition-all duration-200', i < current ? 'bg-fg-3 w-1.5' : i === current ? 'bg-violet w-5' : 'bg-line-strong w-1.5')} />
      ))}
    </div>
  )
}

export function Prompt({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="text-center" aria-live="polite">
      <p className="text-title font-bold">{children}</p>
      {sub && <p className="text-body text-fg-2 mt-1">{sub}</p>}
    </div>
  )
}

/** A far-future band so sustained targets stay on screen. */
export function foreverBand(midi: number, label?: string): PitchTarget[] {
  const s = performance.now() - 20000
  return [{ midi, start: s, end: s + 3_600_000, label }]
}
