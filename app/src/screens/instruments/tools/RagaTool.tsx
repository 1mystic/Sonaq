import { useEffect, useMemo, useRef, useState } from 'react'
import { Mic, Play, Square } from 'lucide-react'
import { Badge, Button, Card, Chip, SegmentedControl, Select, ToggleSwitch, cn, useRecordTips } from '@/ui'
import { getAudioContext, getMasterGain, resumeAudio, usePitch } from '@/audio'
import { harmoniumNote, playPluck, startShrutiBox, type ReedDrone, type ShrutiMode } from '@/audio/indian/synth'
import { RAGAS, THATS, TIMES, getRaga, inRaga, type Raga, type RagaTradition, type TimeOfDay } from '@/audio/indian/ragas'
import { SA_CHOICES, nameFromFreq, swaraHz, swaraName } from '@/audio/indian/theory'
import { Label, Split, ToolShell } from '../shared'
import { useSa } from '../indianStore'
import { SaControls, SwaraLabel, SwaraLegend } from '../indianUi'

type Section = 'aroha' | 'avaroha' | 'pakad'
type Inst = 'harmonium' | 'swarmandal'
const PACE: Record<'slow' | 'medium' | 'fast', number> = { slow: 0.85, medium: 0.55, fast: 0.35 }
const TANPURA_BOX: Record<Raga['tanpura'], ShrutiMode> = { pa: 'sapa', ma: 'sama', ni: 'sani' }

/** The 12 swarasthanas as a strip: the raga's notes are filled, the one being played or sung is lit. */
function ScaleStrip({ raga, hl }: { raga: Raga; hl: number | null }) {
  return (
    <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12" role="list" aria-label={`${raga.name} scale`}>
      {Array.from({ length: 12 }, (_, i) => {
        const used = inRaga(raga, i)
        const lit = hl === i
        return (
          <span
            key={i}
            role="listitem"
            aria-label={`${swaraName(i)}${used ? ', in raga' : ', not in raga'}`}
            className={cn(
              'flex h-11 items-center justify-center rounded-md border text-meta transition-colors',
              lit ? 'border-transparent bg-accent text-on-accent shadow-glow' : used ? 'surface-2 border-line-strong text-fg' : 'border-line text-fg-3 opacity-60',
            )}
          >
            <SwaraLabel semi={i} plain />
          </span>
        )
      })}
    </div>
  )
}

export default function RagaTool() {
  const { saPc, saHz, intonation } = useSa()
  const { confirmRecording } = useRecordTips()
  const [ragaId, setRagaId] = useState('yaman')
  const [trad, setTrad] = useState<'all' | RagaTradition>('all')
  const [time, setTime] = useState<'all' | TimeOfDay>('all')
  const [that, setThat] = useState('all')
  const [inst, setInst] = useState<Inst>('harmonium')
  const [pace, setPace] = useState<keyof typeof PACE>('medium')
  const [droneOn, setDroneOn] = useState(false)
  const [play, setPlay] = useState<{ sec: Section; idx: number } | null>(null)
  const [singOn, setSingOn] = useState(false)
  const raga = getRaga(ragaId)
  const detail = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  const stoppers = useRef<(() => void)[]>([])
  const live = useRef({ saHz, intonation, inst, pace })
  live.current = { saHz, intonation, inst, pace }

  const list = useMemo(() => RAGAS.filter((r) => (trad === 'all' || r.tradition === trad) && (time === 'all' || r.time === time) && (that === 'all' || r.that === that)), [trad, time, that])
  const thatOptions = useMemo(() => [{ value: 'all', label: 'All thaats and melakartas' }, ...THATS.filter((t) => RAGAS.some((r) => r.that === t && (trad === 'all' || r.tradition === trad))).map((t) => ({ value: t, label: t }))], [trad])

  const stopPlay = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    stoppers.current.forEach((f) => f())
    stoppers.current = []
    setPlay(null)
  }
  useEffect(() => () => { timers.current.forEach(clearTimeout); stoppers.current.forEach((f) => f()) }, [])
  useEffect(() => { stopPlay() }, [ragaId, saHz, intonation])

  const flat = (sec: Section): (number | null)[] => {
    if (sec === 'aroha') return raga.aroha
    if (sec === 'avaroha') return raga.avaroha
    return raga.pakad.flatMap((p, i) => (i ? [null, ...p] : p))
  }

  const playSection = async (sec: Section) => {
    if (play?.sec === sec) { stopPlay(); return }
    stopPlay()
    await resumeAudio()
    const ctx = getAudioContext()
    const dt = PACE[live.current.pace]
    const notes = flat(sec)
    let t = ctx.currentTime + 0.12
    notes.forEach((s, k) => {
      if (s != null) {
        const hz = swaraHz(live.current.saHz, s, live.current.intonation)
        if (live.current.inst === 'harmonium') {
          const h = harmoniumNote(ctx, getMasterGain(), hz, t, { gain: 0.22, attack: 0.03, release: 0.09 })
          h.stop(t + dt * 0.93)
          stoppers.current.push(() => h.stop())
        } else {
          const src = playPluck(ctx, getMasterGain(), hz, t, { gain: 0.34, ring: 4, dur: 3, bright: 0.55, seed: k + 1 })
          stoppers.current.push(() => { try { src.stop() } catch { /* ended */ } })
        }
        timers.current.push(window.setTimeout(() => setPlay({ sec, idx: k }), Math.max(0, (t - ctx.currentTime) * 1000)))
      }
      t += s == null ? dt * 0.5 : dt
    })
    timers.current.push(window.setTimeout(() => setPlay(null), Math.max(0, (t - ctx.currentTime) * 1000) + 200))
  }

  // reed drone under the playing or singing
  const drone = useRef<ReedDrone | null>(null)
  useEffect(() => {
    if (!droneOn) return
    drone.current = startShrutiBox(getAudioContext(), getMasterGain(), { saHz, mode: TANPURA_BOX[raga.tanpura], intonation, volume: 0.45, blend: 0.5 })
    void resumeAudio()
    return () => { drone.current?.stop(); drone.current = null }
  }, [droneOn, saHz, intonation, raga.tanpura])

  // sing along: the live pitch, named from Sa
  const { frame, error } = usePitch(singOn)
  const voiced = singOn && !!frame && frame.hz != null && frame.clarity > 0
  const match = voiced ? nameFromFreq(frame!.hz!, saHz, intonation) : null
  const inScale = match ? inRaga(raga, match.semi) : null
  const toggleSing = async () => {
    if (singOn) { setSingOn(false); return }
    if (!(await confirmRecording({ kind: 'sing' }))) return
    setSingOn(true)
  }

  const pick = (id: string) => {
    setRagaId(id)
    if (typeof window !== 'undefined' && window.innerWidth < 1024) detail.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const hl = play ? ((flat(play.sec)[play.idx] ?? 0) % 12 + 12) % 12 : match ? match.semi : null
  const carnatic = raga.tradition === 'Carnatic'
  const timeInfo = TIMES.find((t) => t.id === raga.time)!

  const seq = (sec: Section, title: string) => {
    const notes = flat(sec)
    const active = play?.sec === sec
    return (
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <Label>{title}</Label>
          <Button size="sm" variant={active ? 'accent' : 'surface'} icon={active ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={() => void playSection(sec)} aria-label={`${active ? 'Stop' : 'Play'} ${title}`}>
            {active ? 'Stop' : 'Play'}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="list" aria-label={title}>
          {notes.map((s, k) =>
            s == null ? (
              <span key={k} role="separator" className="mx-1 h-6 w-px bg-line-strong" />
            ) : (
              <span key={k} role="listitem" className={cn('flex h-10 min-w-10 items-center justify-center rounded-md border px-2 text-meta transition-colors', active && play!.idx === k ? 'border-transparent bg-accent text-on-accent shadow-glow' : 'surface-2 border-line')}>
                <SwaraLabel semi={s} plain />
              </span>
            ),
          )}
        </div>
      </div>
    )
  }

  return (
    <ToolShell title="Raga explorer" lead="Browse ragas by time of day and thaat, hear their notes, then sing along and see which swara you are on.">
      <Split
        left={
          <div ref={detail} className="scroll-mt-24 space-y-5">
            <Card variant="hero" className="space-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-title font-bold">{raga.name}</h2>
                  <Badge tone="accent">{raga.tradition}</Badge>
                </div>
                <p className="mt-1 text-meta text-fg-2">{carnatic ? 'Parent' : 'Thaat'}: {raga.that} · Best heard: {raga.time} ({timeInfo.hours})</p>
                <p className="mt-1 text-body text-fg-2">{raga.mood}</p>
                <dl className="mt-3 grid grid-cols-2 gap-3">
                  <div className="surface-2 rounded-lg p-3"><dt className="text-micro uppercase text-fg-2">{carnatic ? 'Amsa (vadi)' : 'Vadi'}</dt><dd className="mt-1 text-body font-semibold">{raga.vadi}</dd></div>
                  <div className="surface-2 rounded-lg p-3"><dt className="text-micro uppercase text-fg-2">{carnatic ? 'Amsa (samvadi)' : 'Samvadi'}</dt><dd className="mt-1 text-body font-semibold">{raga.samvadi}</dd></div>
                </dl>
                <p className="mt-3 max-w-[60ch] text-meta text-fg-2">{raga.note}</p>
              </div>
              <ScaleStrip raga={raga} hl={hl} />
              {seq('aroha', 'Aroha (ascent)')}
              {seq('avaroha', 'Avaroha (descent)')}
              {seq('pakad', 'Pakad (signature phrases)')}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <SegmentedControl<Inst> aria-label="Instrument" className="w-64" value={inst} onChange={setInst} options={[{ value: 'harmonium', label: 'Harmonium' }, { value: 'swarmandal', label: 'Swarmandal' }]} />
                <SegmentedControl<keyof typeof PACE> aria-label="Pace" className="w-56" value={pace} onChange={setPace} options={[{ value: 'slow', label: 'Slow' }, { value: 'medium', label: 'Medium' }, { value: 'fast', label: 'Fast' }]} />
                <div className="flex items-center gap-2">
                  <span className="text-meta text-fg-2">Drone ({raga.tanpura === 'pa' ? 'Sa Pa' : raga.tanpura === 'ma' ? 'Sa Ma' : 'Sa Ni'})</span>
                  <ToggleSwitch checked={droneOn} onChange={setDroneOn} label="Drone" className="[&>span:first-child]:bg-ink-700" />
                </div>
              </div>
            </Card>

            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-body font-semibold">Sing along</h3>
                  <p className="text-meta text-fg-2">Sa is {SA_CHOICES[saPc]}. Hold a note and see its swara and whether it belongs to {raga.name}. Headphones recommended with the drone on.</p>
                </div>
                <Button size="md" variant={singOn ? 'accent' : 'surface'} icon={singOn ? <Square className="fill-current" /> : <Mic />} onClick={() => void toggleSing()}>
                  {singOn ? 'Stop' : 'Sing along'}
                </Button>
              </div>
              {singOn && (
                <div className="surface-2 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg p-4" aria-live="polite">
                  <span className="text-display font-bold leading-none">{match ? <SwaraLabel semi={match.abs} className="text-[40px]" /> : <span className="text-fg-3">--</span>}</span>
                  <div className="min-w-0">
                    <p className="font-mono text-meta tabular-nums text-fg-2">{voiced ? `${frame!.hz!.toFixed(1)} Hz · ${match!.cents > 0 ? '+' : ''}${Math.round(match!.cents)} ct from ${swaraName(match!.semi)}` : 'Listening'}</p>
                    {match && (
                      <Badge tone={inScale ? 'ok' : 'off'}>{inScale ? `In ${raga.name}` : `${swaraName(match.semi)} is not in ${raga.name}`}</Badge>
                    )}
                  </div>
                </div>
              )}
              {error && <p className="text-meta text-off" role="alert">{error}</p>}
            </Card>
          </div>
        }
        right={
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <Label>Tradition</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Tradition">
                  {(['all', 'Hindustani', 'Carnatic'] as const).map((t) => <Chip key={t} selected={trad === t} onClick={() => { setTrad(t); setThat('all') }}>{t === 'all' ? 'All' : t}</Chip>)}
                </div>
              </div>
              <div>
                <Label>Time of day</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Time of day">
                  <Chip selected={time === 'all'} onClick={() => setTime('all')}>All</Chip>
                  {TIMES.map((t) => <Chip key={t.id} selected={time === t.id} onClick={() => setTime(t.id)}>{t.id}</Chip>)}
                </div>
              </div>
              <div>
                <Label>Thaat or melakarta</Label>
                <Select aria-label="Thaat or melakarta" value={that} onChange={setThat} options={thatOptions} />
              </div>
            </div>
            <div>
              <Label>{list.length} {list.length === 1 ? 'raga' : 'ragas'}</Label>
              {list.length === 0 && <p className="text-meta text-fg-2">No raga matches those filters. Try another time or thaat.</p>}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="list" aria-label="Ragas">
                {list.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    role="listitem"
                    aria-pressed={r.id === ragaId}
                    onClick={() => pick(r.id)}
                    className={cn('interactive rounded-lg border p-3 text-left', r.id === ragaId ? 'border-transparent bg-accent text-on-accent shadow-glow' : 'surface-2 border-line text-fg')}
                  >
                    <span className="block text-body font-semibold">{r.name}</span>
                    <span className={cn('block text-micro', r.id === ragaId ? 'opacity-75' : 'text-fg-2')}>{r.time} · {r.that}</span>
                  </button>
                ))}
              </div>
            </div>
            <SaControls />
            <SwaraLegend />
          </div>
        }
      />
    </ToolShell>
  )
}
