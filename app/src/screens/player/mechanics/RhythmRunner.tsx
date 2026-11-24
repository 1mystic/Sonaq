import { useEffect, useMemo, useRef, useState } from 'react'
import { createMetronome, scoreRhythm, startOnsets, resumeAudio } from '@/audio'
import { useSettings } from '@/store'
import { cn } from '@/ui'
import { buzz, useFlow, useNow, type RunnerProps } from '../shared'

interface Tap { t: number; delta: number | null }

export default function RhythmRunner({ mech, onFinish, onProgress, tapOnly }: RunnerProps<'rhythm'>) {
  const settings = useSettings()
  const beatMs = 60000 / mech.bpm
  const bpb = mech.beatsPerBar
  const useVoice = !tapOnly && (mech.input === 'voice' || mech.input === 'either')
  const showPad = mech.input !== 'voice' || tapOnly
  const [beat, setBeat] = useState(-1)
  const [counting, setCounting] = useState(true)
  const [flash, setFlash] = useState<{ text: string; tone: string } | null>(null)
  const [pressed, setPressed] = useState(false)
  const expected = useRef<number[]>([])
  const taps = useRef<Tap[]>([])
  const perfStart = useRef<number | null>(null)
  const metro = useRef(createMetronome())

  const nearest = (t: number) => {
    let best: number | null = null
    for (const e of expected.current) { const d = t - e; if (best == null || Math.abs(d) < Math.abs(best)) best = d }
    return best
  }
  const addTap = (t: number) => {
    if (perfStart.current == null || t < perfStart.current - beatMs * 0.5) return
    const delta = nearest(t)
    taps.current.push({ t, delta })
    if (delta != null && Math.abs(delta) <= 150) {
      const ms = Math.round(delta)
      const tone = Math.abs(delta) <= 60 ? 'text-ok' : 'text-near'
      setFlash({ text: Math.abs(delta) <= 60 ? `On time (${ms > 0 ? '+' : ''}${ms} ms)` : delta < 0 ? `A little early (${ms} ms)` : `A little late (+${ms} ms)`, tone })
    } else setFlash({ text: 'Off the beat', tone: 'text-off' })
  }
  const onPad = () => {
    const t = performance.now() - settings.latencyOffsetMs
    setPressed(true); setTimeout(() => setPressed(false), 90)
    buzz(settings.haptics, 8)
    addTap(t)
  }

  useEffect(() => {
    if (!useVoice) return
    let stop: (() => void) | null = null
    let dead = false
    void startOnsets((t) => addTap(t), { offsetMs: settings.latencyOffsetMs }).then((s) => { if (dead) s(); else stop = s }).catch(() => undefined)
    return () => { dead = true; stop?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useVoice])

  useEffect(() => () => metro.current.stop(), [])

  useFlow(async (f) => {
    await resumeAudio()
    let counter = 0
    const barBeats = bpb
    const totalBeats = barBeats * (1 + mech.bars)
    metro.current.start(mech.bpm, bpb, (b, _t, perf) => {
      if (counter === 0) {
        perfStart.current = perf + barBeats * beatMs
        expected.current = []
        for (let bar = 0; bar < mech.bars; bar++)
          for (const p of mech.pattern) expected.current.push(perfStart.current + (bar * bpb + p) * beatMs)
      }
      setBeat(b)
      setCounting(counter < barBeats)
      onProgress(Math.max(0, (counter - barBeats) / (barBeats * mech.bars)))
      counter++
    })
    // wait until the last bar finished plus a beat of slack
    if (!(await f.wait(totalBeats * beatMs + 320))) return
    metro.current.stop()
    onProgress(1)
    const hits = taps.current.map((x) => x.t)
    const res = scoreRhythm(hits, expected.current)
    const { score, ...metrics } = res
    onFinish({ score, metrics })
  })

  const now = useNow()
  const status = counting ? 'Count in: listen to the pulse' : 'Tap with the pattern'
  const gridBeats = useMemo(() => Array.from({ length: bpb }, (_, i) => i), [bpb])

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="text-center" aria-live="polite">
        <p className="text-section font-semibold">{status}</p>
        <p className="text-meta text-fg-2 mt-1 font-mono">{mech.bpm} BPM</p>
      </div>
      <div className="flex justify-center gap-3" aria-hidden>
        {gridBeats.map((b) => (
          <span key={b} className={cn('size-4 rounded-full transition-colors duration-100', b === beat ? (counting ? 'bg-fg' : 'bg-accent shadow-glow') : 'bg-ink-700')} />
        ))}
      </div>
      <Lane now={now} expected={expected} taps={taps} windowMs={beatMs * 6} />
      <p className={cn('text-meta h-5 text-center', flash?.tone)} aria-live="polite">{flash?.text ?? ''}</p>
      {showPad ? (
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); onPad() }}
          aria-label="Tap pad"
          className={cn(
            'surface-2 border-line flex h-44 w-full touch-none select-none items-center justify-center rounded-2xl border text-section font-semibold transition-transform duration-100',
            pressed ? 'scale-[0.98] bg-white/10' : '',
          )}
        >
          TAP
        </button>
      ) : (
        <div className="surface-1 border-line text-fg-2 flex h-32 items-center justify-center rounded-2xl border text-center text-body">
          Clap or say "ta" on each beat of the pattern
        </div>
      )}
    </div>
  )
}

function Lane({ now, expected, taps, windowMs }: { now: number; expected: React.RefObject<number[]>; taps: React.RefObject<Tap[]>; windowMs: number }) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const [w, setW] = useState(0)
  const H = 112
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el); setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const c = cvs.current
    if (!c || !w) return
    const dpr = window.devicePixelRatio || 1
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(H * dpr) }
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const cs = getComputedStyle(c)
    const v = (n: string) => cs.getPropertyValue(n).trim() || '#fff'
    const col = { ok: v('--color-ok'), near: v('--color-near'), off: v('--color-off'), fg2: v('--color-fg-2'), fg3: v('--color-fg-3'), bg: v('--color-ink-850'), strong: v('--color-line-strong'), line: v('--color-line') }
    ctx.fillStyle = col.bg; ctx.fillRect(0, 0, w, H)
    const nowX = w * 0.3
    const xOf = (t: number) => nowX + ((t - now) / windowMs) * (w - nowX)
    ctx.strokeStyle = col.line; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, 44); ctx.lineTo(w, 44); ctx.stroke()
    ctx.strokeStyle = col.strong
    ctx.beginPath(); ctx.moveTo(nowX, 6); ctx.lineTo(nowX, H - 6); ctx.stroke()
    for (const e of expected.current ?? []) {
      const x = xOf(e)
      if (x < -20 || x > w + 20) continue
      const hit = (taps.current ?? []).some((tp) => Math.abs(tp.t - e) <= 150)
      ctx.lineWidth = 2.5
      ctx.strokeStyle = hit ? col.ok : col.fg2
      ctx.fillStyle = hit ? col.ok : 'transparent'
      ctx.beginPath(); ctx.arc(x, 44, 13, 0, Math.PI * 2); if (hit) ctx.fill(); ctx.stroke()
    }
    for (const tp of taps.current ?? []) {
      const x = xOf(tp.t)
      if (x < -20 || x > w + 20) continue
      const a = tp.delta == null ? 999 : Math.abs(tp.delta)
      ctx.fillStyle = a <= 60 ? col.ok : a <= 150 ? col.near : col.off
      ctx.beginPath()
      if (a <= 60) ctx.arc(x, 84, 7, 0, Math.PI * 2)
      else if (a <= 150) { ctx.moveTo(x, 76); ctx.lineTo(x + 8, 92); ctx.lineTo(x - 8, 92); ctx.closePath() }
      else { ctx.rect(x - 6, 78, 12, 12) }
      ctx.fill()
    }
  })
  return (
    <div ref={wrap} className="border-line overflow-hidden rounded-xl border" style={{ height: H }}>
      <canvas ref={cvs} role="img" aria-label="Timing lane: circles are expected beats, markers below are your taps" style={{ width: '100%', height: H }} className="block" />
    </div>
  )
}
