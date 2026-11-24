import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Hand, Layers, Play, Square } from 'lucide-react'
import { Button, ConsoleButton, ConsolePanel, Knob, Led, LedReadout, Reveal, Screen, TopBar } from '@/ui'
import { createTapTempo, resumeAudio, useMetronome } from '@/audio'

const SIGS = [
  { id: '2/4', beats: 2, sub: 1 },
  { id: '3/4', beats: 3, sub: 1 },
  { id: '4/4', beats: 4, sub: 1 },
  { id: '6/8', beats: 2, sub: 3 },
] as const
const SUBS = [1, 2, 3, 4]
const SUB_LABEL: Record<number, string> = { 1: 'Beats', 2: 'Eighths', 3: 'Triplets', 4: 'Sixteenths' }
const clampBpm = (n: number) => Math.max(40, Math.min(220, Math.round(n)))

export default function MetronomeTool() {
  const nav = useNavigate()
  const m = useMetronome()
  const [bpm, setBpm] = useState(90)
  const [sig, setSig] = useState<(typeof SIGS)[number]>(SIGS[2])
  const [sub, setSub] = useState(1)
  const tap = useRef(createTapTempo())
  const live = useRef({ bpm, sig, sub })
  live.current = { bpm, sig, sub }

  const begin = () => m.start(live.current.bpm, live.current.sig.beats, { subdivision: live.current.sub })

  // restart on structural changes while running
  useEffect(() => {
    if (m.running) begin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, sub])

  const changeBpm = (v: number) => {
    const b = clampBpm(v)
    setBpm(b)
    if (m.running) m.setBpm(b)
  }
  const toggle = async () => {
    if (m.running) { m.stop(); return }
    await resumeAudio()
    begin()
  }
  const chooseSig = (s: (typeof SIGS)[number]) => { setSig(s); setSub(s.sub) }
  const onTap = async () => {
    await resumeAudio()
    const b = tap.current.tap()
    if (b) changeBpm(b)
  }

  return (
    <Screen>
      <TopBar title="Metronome" onBack={() => nav('/instruments')} />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8">
      <Reveal><ConsolePanel className="mt-4">
        <div className="flex items-center justify-between">
          <span className="text-micro uppercase text-fg-2">Tempo</span>
          <Led on={m.running} label="Running" />
        </div>
        <div className="mt-3 flex justify-center">
          <LedReadout value={String(bpm).padStart(3, '0')} unit="BPM" />
        </div>
        <div className="mt-4 flex justify-center">
          <Knob value={bpm} onChange={changeBpm} min={40} max={220} step={1} size={160} label="Tempo" valueText={`${bpm} BPM`} />
        </div>

        <div className="mt-4 flex justify-center gap-4" aria-label="Beat indicator" role="group">
          {Array.from({ length: sig.beats }, (_, i) => (
            <Led key={i} color={i === 0 ? 'amber' : 'green'} on={m.running && m.beat === i} label={`Beat ${i + 1}`} className="size-4" />
          ))}
        </div>

        <div className="mt-6 grid grid-cols-4 gap-2">
          {SIGS.map((s) => (
            <ConsoleButton key={s.id} icon={<span className="font-mono text-body font-bold tabular-nums">{s.id}</span>} label="Meter" active={sig.id === s.id} onClick={() => chooseSig(s)} className="w-full" aria-label={`Time signature ${s.id}`} />
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <ConsoleButton icon={<Layers />} label={SUB_LABEL[sub]} onClick={() => setSub(SUBS[(SUBS.indexOf(sub) + 1) % SUBS.length])} className="w-full" aria-label={`Subdivision: ${SUB_LABEL[sub]}. Tap to change`} />
          <ConsoleButton icon={<Hand />} label="Tap tempo" onClick={() => void onTap()} className="w-full" />
        </div>
      </ConsolePanel></Reveal>

      <Reveal className="lg:mt-4"><Button className="mt-8 lg:mt-0" full size="lg" variant="accent" icon={m.running ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={() => void toggle()}>
        {m.running ? 'Stop' : 'Start'}
      </Button>
      <p className="mt-4 max-w-[48ch] text-meta text-fg-2">Pick a meter, set the tempo with the knob or tap it in, and add subdivisions to practise runs and triplets.</p></Reveal>
      </div>
    </Screen>
  )
}
