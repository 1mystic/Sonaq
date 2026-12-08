import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card, IconButton, ToggleSwitch, cn } from '@/ui'
import { getAudioContext, getMasterGain, resumeAudio } from '@/audio'
import { harmoniumNote, startReedDrone, type ReedDrone, type ReedHandle } from '@/audio/indian/synth'
import { SA_CHOICES, swaraHz, swaraName } from '@/audio/indian/theory'
import { Label, ToolShell } from '../shared'
import { useSa } from '../indianStore'
import { SaControls, SwaraLabel, SwaraLegend } from '../indianUi'

const BLACK = new Set([1, 3, 6, 8, 10])
// Home row, relative to Sa: A is Sa, W is komal Re, S is Re ... K is the upper Sa
const KEYMAP: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12 }
const KEYCAP: Record<number, string> = Object.fromEntries(Object.entries(KEYMAP).map(([k, v]) => [v, k.toUpperCase()]))

export default function HarmoniumTool() {
  const { saPc, saMidi, saHz, intonation } = useSa()
  const [shift, setShift] = useState(0)
  const [sustain, setSustain] = useState(false)
  const [droneSa, setDroneSa] = useState(false)
  const [dronePa, setDronePa] = useState(false)
  const [down, setDown] = useState<Set<number>>(new Set())
  const voices = useRef(new Map<number, ReedHandle>())
  const heldByPointer = useRef(new Set<number>())
  const sustained = useRef(new Set<number>())
  const live = useRef({ saMidi, saHz, intonation, shift, sustain })
  live.current = { saMidi, saHz, intonation, shift, sustain }

  const stopVoice = (midi: number) => {
    voices.current.get(midi)?.stop()
    voices.current.delete(midi)
    sustained.current.delete(midi)
  }
  const start = useCallback((midi: number) => {
    void resumeAudio()
    const ctx = getAudioContext()
    stopVoice(midi)
    voices.current.set(midi, harmoniumNote(ctx, getMasterGain(), swaraHz(live.current.saHz, midi - live.current.saMidi, live.current.intonation), ctx.currentTime, { gain: 0.2 }))
    setDown((s) => new Set(s).add(midi))
  }, [])
  const end = useCallback((midi: number) => {
    setDown((s) => { if (!s.has(midi)) return s; const n = new Set(s); n.delete(midi); return n })
    if (live.current.sustain) sustained.current.add(midi)
    else stopVoice(midi)
  }, [])

  // releasing the sustain stops every note that is no longer held
  useEffect(() => {
    if (sustain) return
    for (const m of [...sustained.current]) stopVoice(m)
  }, [sustain])
  useEffect(() => () => { for (const m of [...voices.current.keys()]) stopVoice(m) }, [])

  // a different Sa or intonation changes every pitch: silence what is ringing
  useEffect(() => { for (const m of [...voices.current.keys()]) stopVoice(m); setDown(new Set()) }, [saMidi, intonation])

  useEffect(() => {
    const held = new Set<string>()
    const kd = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const t = e.target as HTMLElement
      if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return
      const k = e.key.toLowerCase()
      if (k === 'z') { setShift((o) => Math.max(-1, o - 1)); return }
      if (k === 'x') { setShift((o) => Math.min(1, o + 1)); return }
      if (k in KEYMAP && !held.has(k)) { held.add(k); start(live.current.saMidi + 12 * live.current.shift + KEYMAP[k]) }
    }
    const ku = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k in KEYMAP) { held.delete(k); end(live.current.saMidi + 12 * live.current.shift + KEYMAP[k]) }
    }
    const up = () => { for (const m of [...heldByPointer.current]) end(m); heldByPointer.current.clear() }
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [start, end])

  // drone stops: Sa (with the lower Sa) and Pa
  const drone = useRef<ReedDrone | null>(null)
  useEffect(() => {
    drone.current?.stop()
    drone.current = null
    if (!droneSa && !dronePa) return
    const ctx = getAudioContext()
    void resumeAudio()
    const v: { hz: number; gain: number }[] = []
    if (droneSa) v.push({ hz: saHz / 2, gain: 0.9 }, { hz: saHz, gain: 1 })
    if (dronePa) v.push({ hz: swaraHz(saHz, 7, intonation), gain: 0.8 })
    drone.current = startReedDrone(ctx, getMasterGain(), v, { volume: 0.6, blend: 0.7 })
    return () => { drone.current?.stop(); drone.current = null }
  }, [droneSa, dronePa, saHz, intonation])

  const base = 48 + 12 * shift // C3 normally; the window is C..C two octaves up
  const mids = Array.from({ length: 25 }, (_, i) => base + i)
  const whites = mids.filter((m) => !BLACK.has(m % 12))
  const wPct = 100 / whites.length
  const relKey = (m: number) => m - (saMidi + 12 * shift)

  const keyProps = (m: number) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId); heldByPointer.current.add(m); start(m) },
    onPointerEnter: () => { if (heldByPointer.current.size) { heldByPointer.current.add(m); start(m) } },
    onPointerLeave: () => { if (heldByPointer.current.delete(m)) end(m) },
    onKeyDown: (e: React.KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start(m) } },
    onKeyUp: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') end(m) },
    'aria-label': swaraName(m - saMidi, true),
    'aria-pressed': down.has(m),
  })
  const labelOf = (m: number) => <SwaraLabel semi={m - saMidi} plain />
  const capOf = (m: number) => { const r = relKey(m); return r >= 0 && r <= 12 ? KEYCAP[r] : undefined }

  return (
    <ToolShell title="Harmonium" lead={`Sa is ${SA_CHOICES[saPc]}. On a computer, A is Sa and the home row climbs from there: A W S E D F T G Y H U J K. Z and X shift the octave.`}>
      <Card variant="hero" className="p-3 md:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <IconButton icon={<ChevronLeft />} aria-label="Octave down" onClick={() => setShift((o) => Math.max(-1, o - 1))} disabled={shift <= -1} />
            <span className="min-w-28 text-center font-mono text-body tabular-nums">{shift === 0 ? 'Madhya' : shift < 0 ? 'Mandra' : 'Tar'} octave</span>
            <IconButton icon={<ChevronRight />} aria-label="Octave up" onClick={() => setShift((o) => Math.min(1, o + 1))} disabled={shift >= 1} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-meta text-fg-2">Sustain</span>
            <ToggleSwitch checked={sustain} onChange={setSustain} label="Sustain" className="[&>span:first-child]:bg-ink-700" />
          </div>
        </div>
        <div className="relative h-52 select-none touch-none sm:h-64 lg:h-80" role="group" aria-label="Harmonium keyboard">
          {whites.map((m, i) => (
            <button
              key={m}
              type="button"
              {...keyProps(m)}
              className={cn('absolute inset-y-0 flex flex-col items-center justify-end rounded-b-md border border-black/25 pb-2 text-on-light transition-colors', down.has(m) ? 'bg-accent' : 'bg-paper', m - saMidi === 0 && !down.has(m) && 'ring-2 ring-inset ring-[var(--color-flare)]')}
              style={{ left: `${i * wPct}%`, width: `${wPct}%` }}
            >
              <span className="text-[11px] text-on-light sm:text-meta">{labelOf(m)}</span>
              {capOf(m) && <span className="mt-1.5 hidden rounded border border-black/20 px-1 font-mono text-micro text-on-light/60 md:inline">{capOf(m)}</span>}
            </button>
          ))}
          {mids.filter((m) => BLACK.has(m % 12)).map((m) => {
            const wi = whites.filter((w) => w < m).length
            return (
              <button
                key={m}
                type="button"
                {...keyProps(m)}
                className={cn('absolute top-0 z-10 flex h-[60%] flex-col items-center justify-end rounded-b-md border border-black/60 pb-2 shadow-e2', down.has(m) ? 'bg-accent text-on-accent' : 'bg-black/90 text-white', m - saMidi === 0 && !down.has(m) && 'ring-2 ring-inset ring-[var(--color-flare)]')}
                style={{ left: `${wi * wPct - wPct * 0.3}%`, width: `${wPct * 0.6}%` }}
              >
                <span className="text-[7px] opacity-90 sm:text-micro">{labelOf(m)}</span>
                {capOf(m) && <span className="mt-1 hidden font-mono text-micro opacity-60 md:inline">{capOf(m)}</span>}
              </button>
            )
          })}
        </div>
      </Card>
      <div className="mt-6 grid gap-6 md:grid-cols-2 md:gap-8">
        <div className="space-y-6">
          <SaControls />
          <div>
            <Label>Drone stops</Label>
            <div className="space-y-1">
              {([['Sa (with the lower Sa)', droneSa, setDroneSa], ['Pa', dronePa, setDronePa]] as const).map(([label, v, set]) => (
                <div key={label} className="flex items-center justify-between rounded-lg px-1">
                  <span className="text-body">{label}</span>
                  <ToggleSwitch checked={v} onChange={set} label={`${label} drone`} className="[&>span:first-child]:bg-ink-700" />
                </div>
              ))}
            </div>
            <p className="text-meta text-fg-2">Open the Sa stop like a harmonium player, then add Pa for a fuller drone. Notes you play stay in tune with it.</p>
          </div>
        </div>
        <div className="space-y-4">
          <SwaraLegend />
          <p className="max-w-[60ch] text-meta text-fg-2">The ringed key is Sa. {intonation === 'just' ? 'Keys play pure just intonation relative to Sa, so Pa and Ma lock to the drone.' : 'Keys play equal-tempered pitches, like a piano.'}</p>
        </div>
      </div>
    </ToolShell>
  )
}
