import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mic, Square, Volume2 } from 'lucide-react'
import { ConsoleButton, ConsolePanel, Knob, LCD, Led, PitchTrace, Reveal, Screen, ToggleSwitch, TopBar } from '@/ui'
import { labelFor, midiToNote, resumeAudio, startDrone, usePitch } from '@/audio'
import { useSettings } from '@/store'

const CX = 120, CY = 124, R = 100
const pt = (deg: number, r = R) => {
  const a = (deg - 90) * (Math.PI / 180)
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)]
}
const arc = (d1: number, d2: number) => {
  const [x1, y1] = pt(d1)
  const [x2, y2] = pt(d2)
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
}
const DEG = 60 // sweep each side for ±50 cents
const c2d = (c: number) => (c / 50) * DEG
const ZONES: [number, number, string][] = [
  [-50, -35, 'var(--color-off)'], [-35, -15, 'var(--color-near)'], [-15, 15, 'var(--color-ok)'],
  [15, 35, 'var(--color-near)'], [35, 50, 'var(--color-off)'],
]

export default function Tuner() {
  const nav = useNavigate()
  const labels = useSettings((s) => s.pitchLabels)
  const [on, setOn] = useState(false)
  const { frame, history, error } = usePitch(on)
  const [droneOn, setDroneOn] = useState(false)
  const [droneMidi, setDroneMidi] = useState(60)
  const needle = useRef<SVGGElement>(null)
  const target = useRef(0)
  const [center, setCenter] = useState(60)

  const voiced = !!frame && frame.midi != null && frame.note != null
  const cents = voiced ? frame!.cents : 0
  target.current = voiced ? Math.max(-50, Math.min(50, cents)) : 0

  useEffect(() => {
    let raf = 0
    let cur = 0
    const loop = () => {
      cur += (target.current - cur) * 0.25
      needle.current?.setAttribute('transform', `rotate(${c2d(cur)} ${CX} ${CY})`)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    if (frame?.midi != null) setCenter((c) => (Math.abs(frame.midi! - c) > 8 ? Math.round(frame.midi!) : c))
  }, [frame])

  useEffect(() => {
    if (!droneOn) return
    return startDrone(midiToNote(droneMidi))
  }, [droneOn, droneMidi])

  const noteName = voiced ? midiToNote(Math.round(frame!.midi!)) : null
  const display = noteName ? labelFor(noteName, 'C4', labels) : '--'
  const octave = noteName?.match(/-?\d+$/)?.[0] ?? '-'
  const inTune = voiced && Math.abs(cents) <= 10
  const status = !voiced ? 'Listening' : Math.abs(cents) <= 15 ? 'In tune' : cents < 0 ? 'Flat' : 'Sharp'

  const toggleMic = async () => {
    if (!on) await resumeAudio()
    setOn((v) => !v)
  }
  const now = frame?.t ?? performance.now()

  return (
    <Screen>
      <TopBar title="Tuner" onBack={() => nav('/tools')} />
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <Reveal><ConsolePanel className="mt-4">
        <LCD
          caption="Note"
          value={display}
          subs={[`Oct ${octave}`, <span key="hz" className="tabular-nums">{voiced && frame!.hz ? `${frame!.hz.toFixed(1)} Hz` : '--- Hz'}</span>, status]}
        />

        <div className="mt-5 rounded-lg bg-black/30 p-3 shadow-inset">
          <svg viewBox="0 0 240 140" className="w-full" role="img" aria-label={voiced ? `${Math.round(cents)} cents ${status}` : 'No pitch detected'}>
            {ZONES.map(([a, b, col], i) => (
              <path key={i} d={arc(c2d(a), c2d(b))} stroke={col} strokeWidth={10} fill="none" opacity={0.85} />
            ))}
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
            <span className="font-mono text-meta tabular-nums text-fg-2">{voiced ? `${cents > 0 ? '+' : ''}${Math.round(cents)} ct` : '-- ct'}</span>
            <span className="flex items-center gap-2 text-micro uppercase text-fg-2">
              <Led on={inTune} label="In tune" />
              {status}
            </span>
          </div>
        </div>

        <div className="mt-5 flex items-end justify-around">
          <ConsoleButton icon={on ? <Square /> : <Mic />} label={on ? 'Stop' : 'Listen'} active={on} onClick={() => void toggleMic()} />
          <div className="flex flex-col items-center gap-1">
            <Knob value={droneMidi} onChange={setDroneMidi} min={36} max={84} step={1} size={96} label="Drone note" valueText={midiToNote(droneMidi)} />
            <span className="font-mono text-meta tabular-nums text-fg">{labelFor(midiToNote(droneMidi), 'C4', labels)}{midiToNote(droneMidi).match(/-?\d+$/)?.[0]}</span>
          </div>
          <div className="flex w-16 flex-col items-center gap-2">
            <ToggleSwitch checked={droneOn} onChange={async (v) => { if (v) await resumeAudio(); setDroneOn(v) }} label="Reference drone" />
            <span className="flex items-center gap-1 text-micro uppercase text-fg-2"><Volume2 className="size-3" aria-hidden />Drone</span>
          </div>
        </div>
        {error && <p className="mt-4 text-center text-meta text-off" role="alert">{error}</p>}
      </ConsolePanel></Reveal>

      <Reveal className="mt-8 lg:mt-4">
        <h2 className="mb-4 text-section font-semibold">Live pitch</h2>
        <PitchTrace frames={history} now={now} minMidi={Math.max(24, center - 12)} maxMidi={Math.min(96, center + 12)} height={220} className="rounded-xl lg:[&_canvas]:!h-[320px]" />
        {!on && <p className="mt-2 text-meta text-fg-2">Tap Listen and sing or hum a note.</p>}
      </Reveal>
      </div>
    </Screen>
  )
}
