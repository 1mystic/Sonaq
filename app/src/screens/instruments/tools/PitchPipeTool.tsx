import { useEffect, useRef, useState } from 'react'
import { Square } from 'lucide-react'
import { Button, Card, Chip, ConsolePanel, Led, SegmentedControl, cn } from '@/ui'
import { labelFor, midiToNote, resumeAudio } from '@/audio'
import { useSettings } from '@/store'
import { useTunerStore } from '../tunerStore'
import { startReedTone } from '../tanpura'
import { TUNINGS } from '../tunings'
import { noteToMidi } from '@/audio'
import { Label, Split, ToolShell } from '../shared'

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const SETS = {
  guitar: { label: 'Guitar', notes: TUNINGS.guitar[0].notes },
  ukulele: { label: 'Ukulele', notes: TUNINGS.ukulele[0].notes },
  violin: { label: 'Violin', notes: TUNINGS.violin[0].notes },
} as const
type SetId = keyof typeof SETS

const CX = 160, CY = 160
const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)]
}
const wedge = (i: number, r1: number, r2: number) => {
  const a1 = i * 30 - 15 + 1.5
  const a2 = i * 30 + 15 - 1.5
  const [x1, y1] = polar(a1, r2), [x2, y2] = polar(a2, r2), [x3, y3] = polar(a2, r1), [x4, y4] = polar(a1, r1)
  return `M${x1} ${y1} A${r2} ${r2} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${r1} ${r1} 0 0 0 ${x4} ${y4} Z`
}

export default function PitchPipeTool() {
  const labels = useSettings((s) => s.pitchLabels)
  const a4 = useTunerStore((s) => s.a4)
  const [octave, setOctave] = useState(4)
  const [setId, setSetId] = useState<SetId>('guitar')
  const [playing, setPlaying] = useState<string | null>(null)
  const stopRef = useRef<(() => void) | null>(null)

  const halt = () => { stopRef.current?.(); stopRef.current = null; setPlaying(null) }
  useEffect(() => () => { stopRef.current?.() }, [])

  const toggle = async (key: string, midi: number) => {
    if (playing === key) { halt(); return }
    stopRef.current?.()
    await resumeAudio()
    stopRef.current = startReedTone(midi, a4)
    setPlaying(key)
  }

  const nowName = playing ? midiToNote(Number(playing.split(':')[1])) : null
  const sargamRoot = 'C4'

  return (
    <ToolShell title="Pitch pipe" lead="Tap a note to hold it as a reference tone. Tap it again, or press Stop, to silence it.">
      <Split
        left={
          <ConsolePanel className="flex flex-col items-center">
            <div className="flex w-full items-center justify-between">
              <span className="text-micro uppercase text-white/60">Reference tone</span>
              <span className="flex items-center gap-2 text-micro uppercase text-white/60">{playing ? 'Sounding' : 'Silent'} <Led on={!!playing} color="amber" /></span>
            </div>
            <svg viewBox="0 0 320 320" className="my-3 w-full max-w-[380px]" role="group" aria-label="Pitch pipe, twelve notes">
              {NAMES.map((n, i) => {
                const midi = 12 * (octave + 1) + i
                const key = `pipe:${midi}`
                const on = playing === key
                const black = n.includes('#')
                const [tx, ty] = polar(i * 30, black ? 108 : 120)
                return (
                  <g key={n} role="button" tabIndex={0} aria-pressed={on} aria-label={`${n}${octave}`} className="cursor-pointer outline-none [&:focus-visible>path]:stroke-[var(--color-flare)] [&:focus-visible>path]:stroke-[3]"
                    onClick={() => void toggle(key, midi)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void toggle(key, midi) } }}>
                    <path d={wedge(i, black ? 76 : 76, black ? 140 : 154)} fill={on ? 'var(--color-led-amber)' : black ? 'rgb(0 0 0 / 0.55)' : 'rgb(255 255 255 / 0.1)'} stroke={on ? 'var(--color-led-amber)' : 'rgb(255 255 255 / 0.18)'} strokeWidth={1.5} className="transition-colors hover:fill-[rgb(255_255_255/0.2)]" />
                    <text x={tx} y={ty + 5} textAnchor="middle" fontSize={black ? 15 : 18} fontWeight={700} fill={on ? 'var(--color-ink-950, #000)' : 'rgb(255 255 255 / 0.9)'} className="pointer-events-none select-none">
                      {labels === 'note' ? n : labelFor(`${n}4`, sargamRoot, labels)}
                    </text>
                  </g>
                )
              })}
              <circle cx={CX} cy={CY} r={66} fill="rgb(0 0 0 / 0.45)" />
              <text x={CX} y={CY + 4} textAnchor="middle" fontSize={26} fontWeight={700} className="font-mono" fill="var(--color-led-amber)">{nowName ?? '-'}</text>
              <text x={CX} y={CY + 26} textAnchor="middle" fontSize={11} fill="rgb(255 255 255 / 0.6)">A4 = {a4} Hz</text>
            </svg>
            <Button variant="surface" icon={<Square className="fill-current" />} onClick={halt} disabled={!playing}>Stop</Button>
          </ConsolePanel>
        }
        right={
          <div className="space-y-6">
            <div>
              <Label>Octave</Label>
              <div className="flex gap-2" role="group" aria-label="Octave">
                {[3, 4, 5].map((o) => <Chip key={o} selected={o === octave} onClick={() => setOctave(o)}>Octave {o}</Chip>)}
              </div>
            </div>
            <div>
              <Label>Instrument strings</Label>
              <SegmentedControl<SetId> aria-label="Instrument" value={setId} onChange={setSetId} options={(Object.keys(SETS) as SetId[]).map((k) => ({ value: k, label: SETS[k].label }))} />
              <Card className="mt-3">
                <div className="flex flex-wrap gap-2">
                  {SETS[setId].notes.map((n, i) => {
                    const key = `${setId}:${noteToMidi(n)}:${i}`
                    const on = playing === key
                    return (
                      <button key={key} type="button" aria-pressed={on} onClick={() => void toggle(key, noteToMidi(n))}
                        className={cn('interactive flex size-16 flex-col items-center justify-center rounded-lg border', on ? 'border-line-strong bg-accent text-on-accent shadow-glow' : 'surface-2 border-line')}>
                        <span className="font-mono text-body font-bold">{n.replace(/-?\d+$/, '')}</span>
                        <span className="font-mono text-micro opacity-70">{n.match(/-?\d+$/)![0]}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="mt-3 text-meta text-fg-2">Strings play from low to high. Tap one to sustain it.</p>
              </Card>
            </div>
          </div>
        }
      />
    </ToolShell>
  )
}
