import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, AudioWaveform, Mic, Play, RotateCcw, Square, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { PitchFrame } from '@/types'
import type { LearnStep, SongSection } from '@/songs/types'
import type { TimedLine } from '@/songs/lyrics'
import { Button, IconButton, PitchTrace, ProgressRing, cn } from '@/ui'
import type { PitchTarget } from '@/ui'
import { KaraokeLines } from './KaraokeLines'
import { fmtTime } from './format'
import { RegisterMeter } from '@/ml/RegisterMeter'
import { useVoiceInsightsPref, useVoxSense } from '@/ml/useVoxSense'

export interface StageStep { id: LearnStep; label: string; icon: LucideIcon }

export interface StageSummary {
  label: string
  score: number
  inTunePct: number
  hasCover: boolean
}

export interface StageProps {
  open: boolean
  onClose: () => void
  title: string
  artist?: string
  step: LearnStep
  steps: StageStep[]
  onStep: (s: LearnStep) => void
  sectionName: string
  lines: TimedLine[]
  /** Song time in seconds. */
  nowSec: number
  phase: 'idle' | 'listen' | 'sing'
  running: boolean
  /** Primary transport is active (playing or recording). */
  active: boolean
  primaryLabel: string
  onPrimary: () => void
  primaryDisabled?: boolean
  frames: PitchFrame[]
  targets: PitchTarget[]
  curve?: { t: number; midi: number }[]
  minMidi: number
  maxMidi: number
  range: { start: number; end: number }
  sections: SongSection[]
  rate: number
  /** Step specific controls (speed chips, phrase chips). */
  extra?: ReactNode
  message?: string | null
  summary?: StageSummary | null
  onFullReport: () => void
  onAgain: () => void
  auto: boolean
  onAuto: (v: boolean) => void
}

const FOCUSABLE = 'button:not([disabled]),[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'

export function Stage(p: StageProps) {
  const reduce = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const closeRef = useRef(p.onClose)
  closeRef.current = p.onClose
  const [traceH, setTraceH] = useState(200)
  const [insights, setInsights] = useVoiceInsightsPref()
  const vox = useVoxSense({ enabled: p.open && insights && p.phase === 'sing', frames: p.frames })

  useEffect(() => {
    if (!p.open) return
    const prevFocus = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { closeRef.current(); return }
      if (e.key !== 'Tab' || !rootRef.current) return
      const els = Array.from(rootRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
      if (!els.length) return
      const first = els[0]
      const last = els[els.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    const size = () => setTraceH(Math.round(Math.max(130, Math.min(300, window.innerHeight * 0.24))))
    size()
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', size)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const f = window.setTimeout(() => closeBtn.current?.focus(), 30)
    return () => {
      window.clearTimeout(f)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', size)
      document.body.style.overflow = prevOverflow
      prevFocus?.focus?.()
    }
  }, [p.open])

  // breathing glow follows the input level without re-rendering children
  const glowRef = useRef<HTMLDivElement>(null)
  const last = p.frames.length ? p.frames[p.frames.length - 1] : null
  const nowMs = p.nowSec * 1000
  const fresh = !!last && p.phase === 'sing' && Math.abs(last.t - nowMs) < 600
  const level = fresh && last ? Math.min(1, last.rms * 5) : 0
  useEffect(() => { glowRef.current?.style.setProperty('--lvl', level.toFixed(3)) }, [level])

  // live in-tune meter: voice vs the guide note under the playhead
  const tgt = p.targets.find((t) => t.start <= nowMs && t.end >= nowMs)
  let cents: number | null = null
  if (fresh && last && last.midi !== null && tgt) cents = Math.max(-100, Math.min(100, (last.midi - tgt.midi) * 100))
  const meterTone = cents === null ? 'bg-fg-3' : Math.abs(cents) <= 15 ? 'bg-ok' : Math.abs(cents) <= 35 ? 'bg-near' : 'bg-off'
  const meterText = cents === null ? 'Waiting for your voice' : Math.abs(cents) <= 15 ? 'In tune' : cents < 0 ? 'A little flat' : 'A little sharp'

  const span = Math.max(1, p.range.end - p.range.start)
  const prog = Math.max(0, Math.min(1, (p.nowSec - p.range.start) / span))
  const markers = p.sections.filter((s) => s.start > p.range.start + 0.5 && s.start < p.range.end - 0.5)
  const curSection = p.sections.find((s) => p.nowSec >= s.start && p.nowSec < s.end)

  const phaseLabel =
    p.step === 'cover' && p.running ? null
      : p.phase === 'listen' ? 'Listen'
        : p.phase === 'sing' ? (p.step === 'echo' ? 'Your turn' : 'Singing')
          : p.active ? 'Listening' : 'Ready'
  const stepLabel = p.steps.find((s) => s.id === p.step)?.label ?? ''
  const showSummary = !!p.summary && !p.running

  if (typeof document === 'undefined') return null
  return createPortal(
    <AnimatePresence>
      {p.open && (
        <motion.div
          ref={rootRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Focus view: ${p.title}`}
          className="bg-app fixed inset-0 z-[55] flex flex-col overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.25 }}
        >
          {/* backdrop: soft apricot and white glow that breathes with the input level */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              ref={glowRef}
              className="absolute left-1/2 top-[38%] aspect-square w-[min(120vw,900px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-[opacity,transform] duration-200 ease-out"
              style={{
                background: 'radial-gradient(closest-side, color-mix(in srgb, var(--color-violet) 34%, transparent), color-mix(in srgb, var(--color-ember) 10%, transparent) 55%, transparent 80%)',
                opacity: 'calc(0.5 + var(--lvl, 0) * 0.5)',
                transform: 'translate(-50%, -50%) scale(calc(0.92 + var(--lvl, 0) * 0.18))',
              }}
            />
            <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[color-mix(in_srgb,var(--color-fg)_6%,transparent)] to-transparent" />
          </div>

          {/* top bar */}
          <header className="safe-top relative z-10 flex items-center gap-3 px-4 sm:px-8">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-section font-semibold">{p.title}</h2>
              <p className="flex min-w-0 items-center gap-2 truncate text-micro text-fg-2">
                <span className="font-semibold text-fg">{stepLabel}</span>
                <span aria-hidden>/</span>
                <span className="truncate">{curSection?.name ?? p.sectionName}</span>
                {p.artist && <span className="hidden truncate text-fg-3 sm:inline">{p.artist}</span>}
              </p>
            </div>
            {p.step === 'cover' && p.running ? (
              <span className="surface-2 flex h-9 items-center gap-2 rounded-full px-3 text-micro font-semibold" role="status">
                <span className="size-2 animate-pulse rounded-full bg-off" aria-hidden />
                Recording your cover
              </span>
            ) : phaseLabel ? (
              <span className={cn('flex h-9 items-center rounded-full px-3 text-micro font-semibold', p.phase === 'sing' ? 'bg-accent text-on-accent shadow-glow' : 'surface-2 text-fg-2')} role="status" aria-live="polite">
                {phaseLabel}
              </span>
            ) : null}
            <IconButton ref={closeBtn} icon={<X />} aria-label="Close focus view" variant="glass" size={44} onClick={p.onClose} />
          </header>

          {/* lyrics or summary */}
          <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-3 sm:px-8">
            {showSummary && p.summary ? (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass w-full max-w-md rounded-2xl p-5 text-center sm:p-6"
                aria-live="polite"
              >
                <ProgressRing value={p.summary.score / 100} size={96} label="Take score" className="mx-auto">
                  <span className="font-mono text-title font-semibold tabular-nums">{p.summary.score}</span>
                </ProgressRing>
                <h3 className="mt-3 text-section font-semibold">{p.summary.label}</h3>
                <p className="mt-1 text-meta text-fg-2">{p.summary.inTunePct}% in tune. {p.summary.score >= 85 ? 'Very close to the line.' : p.summary.score >= 60 ? 'Good, the shape is there.' : 'Keep going, each pass gets closer.'}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button icon={<ArrowRight />} onClick={p.onFullReport}>See full report</Button>
                  <Button variant="surface" icon={<RotateCcw />} onClick={p.onAgain}>Sing again</Button>
                </div>
              </motion.div>
            ) : p.lines.length ? (
              <KaraokeLines lines={p.lines} nowSec={p.nowSec} variant="stage" className="max-w-4xl" />
            ) : (
              <div className="max-w-sm text-center">
                <p className="text-section font-semibold text-fg-2">No lyrics yet</p>
                <p className="mt-1 text-meta text-fg-3">Paste lyrics on the song page to sing along with the words. The guide line below still works.</p>
              </div>
            )}
          </main>

          {/* trace, progress, controls */}
          <footer className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-1 sm:px-8">
            {p.message && <p role="alert" className="mb-2 text-center text-meta text-off">{p.message}</p>}
            {p.step !== 'listen' && !showSummary && (
              <div className="mb-2 flex min-h-8 items-center gap-2">
                <div className="min-w-0 flex-1">
                  {insights && <RegisterMeter result={p.phase === 'sing' ? vox.result : null} source={vox.source} />}
                </div>
                <button
                  type="button"
                  aria-pressed={insights}
                  onClick={() => setInsights(!insights)}
                  className={cn('interactive flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-micro font-semibold', insights ? 'surface-2 text-fg' : 'text-fg-3')}
                >
                  <AudioWaveform className="size-3.5" aria-hidden />
                  Voice insights
                </button>
              </div>
            )}
            <div className="glass overflow-hidden rounded-xl">
              <PitchTrace frames={p.frames} targets={p.targets} curve={p.curve} now={nowMs} windowMs={7000} minMidi={p.minMidi} maxMidi={p.maxMidi} height={traceH} />
            </div>

            <div className="mt-3 flex items-center gap-3">
              <span className="w-9 shrink-0 text-right font-mono text-micro tabular-nums text-fg-3">{fmtTime(Math.max(0, p.nowSec - p.range.start))}</span>
              <div
                className="relative h-1.5 flex-1 rounded-full bg-ink-700"
                role="progressbar"
                aria-label="Song progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(prog * 100)}
              >
                <div className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-gradient-to-r from-[var(--color-violet)] to-[var(--color-ember)]" style={{ transform: `scaleX(${prog})` }} />
                {markers.map((m) => (
                  <span key={m.id} className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-fg-3" style={{ left: `${((m.start - p.range.start) / span) * 100}%` }} title={m.name} />
                ))}
              </div>
              <span className="w-9 shrink-0 font-mono text-micro tabular-nums text-fg-3">{fmtTime(span)}</span>
            </div>
          </footer>

          <div className="safe-bottom relative z-10 mx-auto w-full max-w-5xl px-4 pt-3 sm:px-8">
            <div className="flex flex-col items-center gap-3 md:flex-row md:justify-between">
              {/* live meter */}
              <div className="flex w-full items-center gap-3 md:w-56" aria-live="off">
                <div className="relative h-2 flex-1 rounded-full bg-ink-700" role="meter" aria-label="Tuning against the guide" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round(cents ?? 0)} aria-valuetext={meterText}>
                  <span className="absolute left-1/2 top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg-3" aria-hidden />
                  <span className={cn('absolute top-1/2 size-4 -translate-y-1/2 rounded-full shadow-e1 transition-[left,background-color] duration-100', meterTone)} style={{ left: `calc(${50 + (cents ?? 0) / 2}% - 8px)` }} aria-hidden />
                </div>
                <span className="w-24 shrink-0 text-micro text-fg-2">{meterText}</span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <Button
                  size="lg"
                  className="min-w-52"
                  icon={p.active ? <Square className="fill-current" /> : p.step === 'listen' ? <Play className="fill-current" /> : <Mic />}
                  onClick={p.onPrimary}
                  disabled={p.primaryDisabled}
                >
                  {p.primaryLabel}
                </Button>
                {p.step === 'slow' && <span className="font-mono text-micro tabular-nums text-fg-2">Speed {Math.round(p.rate * 100)}%</span>}
              </div>

              <label className="flex w-full items-center justify-end gap-2 text-micro text-fg-2 md:w-56">
                <input type="checkbox" checked={p.auto} onChange={(e) => p.onAuto(e.target.checked)} className="size-4 accent-[var(--color-violet)]" />
                Open this view when singing
              </label>
            </div>

            {p.extra && <div className="mt-3 flex flex-wrap justify-center gap-2">{p.extra}</div>}

            <div className="mt-3 flex justify-start gap-1.5 overflow-x-auto pb-1 sm:justify-center" role="group" aria-label="Steps">
              {p.steps.map((s) => {
                const Icon = s.icon
                const active = s.id === p.step
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => p.onStep(s.id)}
                    className={cn('interactive flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-micro font-semibold active:scale-[0.97]', active ? 'bg-accent text-on-accent shadow-glow' : 'surface-2 text-fg-2')}
                  >
                    <Icon className="size-4" aria-hidden />
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
