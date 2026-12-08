import { useEffect, useRef, useState } from 'react'
import { Play, Square } from 'lucide-react'
import { Button, Chip, ConsolePanel, Knob, LCD, Led, SegmentedControl } from '@/ui'
import { midiToNote, resumeAudio } from '@/audio'
import { PATTERNS, createTanpura, type Tanpura, type TanpuraPattern } from '../tanpura'
import { Label, Split, ToolShell } from '../shared'
import { useTunerStore } from '../tunerStore'
import { useIndianStore } from '../indianStore'
import { IntonationPicker } from '../indianUi'

const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export default function DroneTool() {
  const [saPc, setSaPc] = useState(0)
  const [pattern, setPattern] = useState<TanpuraPattern>('pa')
  const [tempo, setTempo] = useState(50)
  const [volume, setVolume] = useState(0.7)
  const [mode, setMode] = useState<'tanpura' | 'sustain'>('tanpura')
  const [on, setOn] = useState(false)
  const eng = useRef<Tanpura | null>(null)
  const a4 = useTunerStore((s) => s.a4)
  const intonation = useIndianStore((s) => s.intonation)
  const setIntonation = useIndianStore((s) => s.setIntonation)
  const sa = 48 + saPc // C3..B3

  if (!eng.current) eng.current = createTanpura({ sa, pattern, tempo, volume, mode, a4, intonation })
  useEffect(() => { eng.current?.set({ sa, pattern, tempo, volume, mode, a4, intonation }) }, [sa, pattern, tempo, volume, mode, a4, intonation])
  useEffect(() => () => eng.current?.stop(), [])

  const toggle = async () => {
    if (on) { eng.current!.stop(); setOn(false); return }
    await resumeAudio()
    eng.current!.start()
    setOn(true)
  }
  const pat = PATTERNS.find((p) => p.id === pattern)!
  const strings = [pat.name, 'Sa', 'Sa', 'Sa↓']

  return (
    <ToolShell title="Drone and tanpura" lead="A steady Sa for riyaz, singing practice and tuning your ear. Choose your Sa, then start.">
      <Split
        left={
          <ConsolePanel>
            <div className="flex items-center justify-between">
              <span className="text-micro uppercase text-white/60">{mode === 'tanpura' ? 'Tanpura' : 'Sustained drone'}</span>
              <Led on={on} label="Playing" color="amber" />
            </div>
            <LCD className="mt-3" caption="Sa" value={`${KEYS[saPc]}`} subs={[`~${Math.round(a4 * Math.pow(2, (sa - 69) / 12))} Hz`, pat.label, mode === 'tanpura' ? `${tempo}/min` : 'drone']} />
            <div className="mt-4 flex justify-center gap-3" aria-label="Tanpura strings" role="group">
              {strings.map((s, i) => (
                <span key={i} className="flex h-12 w-14 items-center justify-center rounded-md bg-black/40 font-mono text-meta text-white/80 shadow-inset">{s}</span>
              ))}
            </div>
            <div className="mt-6 flex items-end justify-around">
              <div className="flex flex-col items-center gap-1">
                <Knob value={tempo} onChange={setTempo} min={30} max={90} step={1} size={96} label="Pluck speed" valueText={`${tempo} per minute`} />
              </div>
              <div className="flex flex-col items-center gap-1">
                <Knob value={Math.round(volume * 100)} onChange={(v) => setVolume(v / 100)} min={0} max={100} step={1} size={96} label="Volume" valueText={`${Math.round(volume * 100)}%`} />
              </div>
            </div>
            <Button className="mt-6" full size="lg" variant="accent" icon={on ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={() => void toggle()}>
              {on ? 'Stop' : 'Start'}
            </Button>
          </ConsolePanel>
        }
        right={
          <div className="space-y-6">
            <div>
              <Label>Sound</Label>
              <SegmentedControl<'tanpura' | 'sustain'> aria-label="Drone sound" value={mode} onChange={setMode} options={[{ value: 'tanpura', label: 'Plucked tanpura' }, { value: 'sustain', label: 'Sustained' }]} />
            </div>
            <div>
              <Label>Sa (your key)</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Sa">
                {KEYS.map((k, i) => <Chip key={k} selected={i === saPc} onClick={() => setSaPc(i)}>{k}</Chip>)}
              </div>
              <p className="mt-2 text-meta text-fg-2">Sa is {midiToNote(sa)}. Pa is {midiToNote(sa + 7).replace(/-?\d+$/, "")}.</p>
            </div>
            <div>
              <Label>First string</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pattern">
                {PATTERNS.map((p) => <Chip key={p.id} selected={p.id === pattern} onClick={() => setPattern(p.id)}>{p.label}</Chip>)}
              </div>
              <p className="mt-2 max-w-[52ch] text-meta text-fg-2">Pa suits most ragas. Use Ma when a raga omits Pa, and Ni for ragas like Marwa. The last string is the low Sa.</p>
            </div>
            <IntonationPicker value={intonation} onChange={setIntonation} />
          </div>
        }
      />
    </ToolShell>
  )
}
