import { useEffect, useMemo, useRef, useState } from 'react'
import { Lock, LockOpen, Mic, Square } from 'lucide-react'
import { Chip, ConsoleButton, ConsolePanel, Knob, LCD, Led, SegmentedControl } from '@/ui'
import { labelFor, midiToNote, noteToMidi, playNote, resumeAudio, usePitch } from '@/audio'
import { useSettings } from '@/store'
import { INSTRUMENTS, TUNINGS, a4Offset, buzz, hzToMidiA4, type InstrumentId } from '../tunings'
import { useTunerStore } from '../tunerStore'
import { Label, Split, ToolShell } from '../shared'
import { cn } from '@/ui'

const CX = 120, CY = 124, R = 100, DEG = 60
const pt = (deg: number, r = R) => {
  const a = (deg - 90) * (Math.PI / 180)
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)]
}
const arc = (d1: number, d2: number) => {
  const [x1, y1] = pt(d1)
  const [x2, y2] = pt(d2)
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
}
const c2d = (c: number) => (c / 50) * DEG
const ZONES: [number, number, string][] = [
  [-50, -35, 'var(--color-off)'], [-35, -15, 'var(--color-near)'], [-15, 15, 'var(--color-ok)'],
  [15, 35, 'var(--color-near)'], [35, 50, 'var(--color-off)'],
]

export default function TunerTool() {
  const labels = useSettings((s) => s.pitchLabels)
  const haptics = useSettings((s) => s.haptics)
  const a4 = useTunerStore((s) => s.a4)
  const setA4 = useTunerStore((s) => s.setA4)
  const [inst, setInst] = useState<InstrumentId>('guitar')
  const [tuningId, setTuningId] = useState('std')
  const [lock, setLock] = useState(false)
  const [locked, setLocked] = useState(0)
  const [on, setOn] = useState(false)
  const { frame, error } = usePitch(on)
  const needle = useRef<SVGGElement>(null)
  const targetDeg = useRef(0)
  const [held, setHeld] = useState(false)
  const inSince = useRef<number | null>(null)

  const tunings = inst === 'chromatic' ? [] : TUNINGS[inst]
  const tuning = tunings.find((t) => t.id === tuningId) ?? tunings[0]
  const strings = useMemo(() => (tuning ? tuning.notes.map((n) => ({ note: n, midi: noteToMidi(n) })) : []), [tuning])

  const chooseInst = (i: InstrumentId) => { setInst(i); setTuningId('std'); setLocked(0) }

  // Analysis of the current frame against A4 calibration.
  const voiced = !!frame && frame.hz != null && frame.clarity > 0
  const fm = voiced ? hzToMidiA4(frame!.hz!, a4) : null
  const nearestIdx = useMemo(() => {
    if (fm == null || !strings.length) return -1
    let b = 0
    strings.forEach((s, i) => { if (Math.abs(s.midi - fm) < Math.abs(strings[b].midi - fm)) b = i })
    return b
  }, [fm, strings])
  const targetIdx = strings.length ? (lock ? Math.min(locked, strings.length - 1) : nearestIdx) : -1
  const targetMidi = fm == null ? null : targetIdx >= 0 ? strings[targetIdx].midi : Math.round(fm)
  const rawCents = fm != null && targetMidi != null ? (fm - targetMidi) * 100 : 0
  const cents = Math.max(-50, Math.min(50, rawCents))
  const far = Math.abs(rawCents) > 50
  const status = fm == null ? 'Listening' : Math.abs(rawCents) <= 5 ? 'In tune' : Math.abs(rawCents) <= 15 ? 'Close' : rawCents < 0 ? 'Flat' : 'Sharp'
  targetDeg.current = fm == null ? 0 : c2d(cents)

  useEffect(() => {
    let raf = 0
    let cur = 0
    const loop = () => {
      cur += (targetDeg.current - cur) * 0.25
      needle.current?.setAttribute('transform', `rotate(${cur} ${CX} ${CY})`)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  // "In tune" LED: within ±5 cents, held for 0.5 s.
  const near = fm != null && Math.abs(rawCents) <= 5
  useEffect(() => {
    if (!near) { inSince.current = null; if (held) setHeld(false); return }
    const t = frame?.t ?? performance.now()
    if (inSince.current == null) inSince.current = t
    if (!held && t - inSince.current >= 500) { setHeld(true); buzz(30, haptics) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame, near])

  const toggle = async () => {
    if (!on) await resumeAudio()
    setOn((v) => !v)
  }
  const tapString = async (i: number) => {
    await resumeAudio()
    setLocked(i)
    playNote(strings[i].midi + a4Offset(a4), 1.8, { timbre: 'piano' })
  }

  const shownMidi = fm == null ? null : targetMidi
  const noteName = shownMidi != null ? midiToNote(shownMidi) : null
  const display = noteName ? labelFor(noteName, 'C4', labels) : '--'
  const octave = noteName?.match(/-?\d+$/)?.[0] ?? '-'

  return (
    <ToolShell title="Tuner" lead="Chromatic and instrument tuning. Tap a string to hear its reference note.">
      <Split
        left={
          <ConsolePanel>
            <LCD
              caption={inst === 'chromatic' ? 'Chromatic' : `${INSTRUMENTS.find((i) => i.id === inst)!.label}${lock ? ' · locked' : ''}`}
              value={display}
              subs={[`Oct ${octave}`, <span key="hz" className="tabular-nums">{voiced ? `${frame!.hz!.toFixed(1)} Hz` : '--- Hz'}</span>, `A4 ${a4}`]}
            />
            <div className="mt-5 rounded-lg bg-black/30 p-3 shadow-inset">
              <svg viewBox="0 0 240 140" className="w-full" role="img" aria-label={fm != null ? `${Math.round(rawCents)} cents, ${status}` : 'No pitch detected'}>
                {ZONES.map(([a, b, col], i) => <path key={i} d={arc(c2d(a), c2d(b))} stroke={col} strokeWidth={10} fill="none" opacity={0.85} />)}
                {[-50, -25, 0, 25, 50].map((c) => {
                  const [x1, y1] = pt(c2d(c), R - 14)
                  const [x2, y2] = pt(c2d(c), R - 22)
                  return <line key={c} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-fg-3)" strokeWidth={2} strokeLinecap="round" />
                })}
                <text x={34} y={132} fill="var(--color-fg-2)" fontSize={14} textAnchor="middle" aria-hidden>♭</text>
                <text x={206} y={132} fill="var(--color-fg-2)" fontSize={14} textAnchor="middle" aria-hidden>♯</text>
                <g ref={needle} transform={`rotate(0 ${CX} ${CY})`}>
                  <line x1={CX} y1={CY} x2={CX} y2={CY - R + 6} stroke="var(--color-led-amber)" strokeWidth={3} strokeLinecap="round" />
                </g>
                <circle cx={CX} cy={CY} r={7} fill="var(--color-ink-700)" stroke="var(--color-led-amber)" strokeWidth={2} />
              </svg>
              <div className="mt-1 flex items-center justify-between px-2">
                <span className="font-mono text-meta tabular-nums text-fg-2">{fm != null ? `${rawCents > 0 ? '+' : ''}${Math.round(rawCents)} ct${far ? ' (off string)' : ''}` : '-- ct'}</span>
                <span className="flex items-center gap-2 text-micro uppercase text-fg-2">
                  <Led on={held} label="In tune" />
                  {held ? 'In tune' : status}
                </span>
              </div>
            </div>
            <div className="mt-5 flex items-end justify-around">
              <ConsoleButton icon={on ? <Square /> : <Mic />} label={on ? 'Stop' : 'Listen'} active={on} onClick={() => void toggle()} />
              <div className="flex flex-col items-center gap-1">
                <Knob value={a4} onChange={setA4} min={430} max={450} step={1} size={96} label="Reference pitch A4" valueText={`${a4} Hz`} />
                <span className="font-mono text-meta tabular-nums text-white/80">A4 = {a4}</span>
              </div>
            </div>
            {error && <p className="mt-4 text-center text-meta text-off" role="alert">{error}</p>}
          </ConsolePanel>
        }
        right={
          <div className="space-y-6">
            <div>
              <Label>Instrument</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Instrument">
                {INSTRUMENTS.map((i) => <Chip key={i.id} selected={inst === i.id} onClick={() => chooseInst(i.id)}>{i.label}</Chip>)}
              </div>
            </div>
            {tuning && tunings.length > 1 && (
              <div>
                <Label>Tuning</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Tuning">
                  {tunings.map((t) => <Chip key={t.id} selected={t.id === tuning.id} onClick={() => { setTuningId(t.id); setLocked(0) }}>{t.name}</Chip>)}
                </div>
              </div>
            )}
            {tuning && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <Label>Strings</Label>
                  <SegmentedControl<'auto' | 'lock'>
                    aria-label="String selection"
                    className="-mt-2 w-44"
                    value={lock ? 'lock' : 'auto'}
                    onChange={(v) => setLock(v === 'lock')}
                    options={[{ value: 'auto', label: <span className="inline-flex items-center gap-1"><LockOpen className="size-3.5" aria-hidden />Auto</span> }, { value: 'lock', label: <span className="inline-flex items-center gap-1"><Lock className="size-3.5" aria-hidden />Lock</span> }]}
                  />
                </div>
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${strings.length}, minmax(0, 1fr))` }}>
                  {strings.map((s, i) => {
                    const active = i === targetIdx
                    const label = labelFor(s.note, 'C4', labels)
                    return (
                      <button
                        key={`${s.note}-${i}`}
                        type="button"
                        onClick={() => void tapString(i)}
                        aria-pressed={active}
                        aria-label={`String ${i + 1}, ${s.note}. Tap to play`}
                        className={cn(
                          'interactive flex h-16 flex-col items-center justify-center rounded-lg border text-center',
                          active ? 'border-line-strong bg-accent text-on-accent shadow-glow' : 'surface-2 border-line text-fg',
                          active && held && 'ring-2 ring-ok',
                        )}
                      >
                        <span className="font-mono text-body font-bold">{label}</span>
                        <span className={cn('font-mono text-micro', active ? 'opacity-70' : 'text-fg-2')}>{s.note.replace(/^[A-G][#b]?/, '')}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="mt-2 text-meta text-fg-2">
                  {lock ? 'Locked to the string you tapped. Tap another to switch.' : 'Auto picks the string closest to what you play.'}
                </p>
              </div>
            )}
            {inst === 'chromatic' && <p className="text-meta text-fg-2">Chromatic mode shows the nearest semitone for any note you play or sing.</p>}
          </div>
        }
      />
    </ToolShell>
  )
}
