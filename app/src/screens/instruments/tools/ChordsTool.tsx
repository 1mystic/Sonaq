import { useMemo, useState } from 'react'
import { Play } from 'lucide-react'
import { Button, Card, Chip, KeyboardViz, SegmentedControl } from '@/ui'
import { getAudioContext, midiToNote, playNote, resumeAudio } from '@/audio'
import { useSettings } from '@/store'
import { OPEN_MIDI, QUALITIES, ROOTS, pcName, pcOfRoot, pianoNotes, voicingFor, voicingMidi, type InstrumentKind, type Quality, type Voicing } from '../chordData'
import { Label, Split, ToolShell } from '../shared'

type Kind = 'guitar' | 'ukulele' | 'piano'

function ChordDiagram({ kind, v }: { kind: InstrumentKind; v: Voicing }) {
  const n = OPEN_MIDI[kind].length
  const W = 200, H = 220
  const left = 36, right = 164, top = 44, rows = 5
  const gap = (right - left) / (n - 1)
  const rh = (H - 30 - top) / rows
  const x = (i: number) => left + i * gap
  const y = (fret: number) => top + (fret - v.baseFret + 0.5) * rh
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[280px]" role="img" aria-label={`Fret diagram, frets ${v.frets.map((f) => (f < 0 ? 'x' : f)).join(' ')}`}>
      {/* nut or base-fret marker */}
      {v.baseFret === 1 ? (
        <rect x={left - 2} y={top - 4} width={right - left + 4} height={6} rx={2} fill="var(--color-fg)" />
      ) : (
        <text x={left - 14} y={top + rh * 0.5 + 4} textAnchor="end" fontSize={12} fill="var(--color-fg-2)" className="font-mono">{v.baseFret}fr</text>
      )}
      {Array.from({ length: rows + 1 }, (_, r) => (
        <line key={r} x1={left} x2={right} y1={top + r * rh} y2={top + r * rh} stroke="var(--color-line-strong)" strokeWidth={r === 0 && v.baseFret === 1 ? 0 : 1.5} />
      ))}
      {Array.from({ length: n }, (_, i) => (
        <line key={i} x1={x(i)} x2={x(i)} y1={top} y2={top + rows * rh} stroke="var(--color-fg-3)" strokeWidth={1.5} />
      ))}
      {v.barre && (
        <rect x={x(v.barre.from) - 8} y={y(v.barre.fret) - 8} width={x(v.barre.to) - x(v.barre.from) + 16} height={16} rx={8} fill="var(--color-fg)" opacity={0.9} />
      )}
      {v.frets.map((f, i) => {
        if (f < 0) return <text key={i} x={x(i)} y={top - 14} textAnchor="middle" fontSize={14} fill="var(--color-fg-2)" aria-label="muted">×</text>
        if (f === 0) return <circle key={i} cx={x(i)} cy={top - 18} r={5} fill="none" stroke="var(--color-fg-2)" strokeWidth={1.5} />
        const rel = f - v.baseFret + 1
        if (rel < 1 || rel > rows) return null
        return <circle key={i} cx={x(i)} cy={y(f)} r={8.5} fill="var(--color-fg)" stroke="var(--color-bg, transparent)" strokeWidth={0} />
      })}
    </svg>
  )
}

export default function ChordsTool() {
  const labels = useSettings((s) => s.pitchLabels)
  const [kind, setKind] = useState<Kind>('guitar')
  const [root, setRoot] = useState<(typeof ROOTS)[number]>('C')
  const [q, setQ] = useState<Quality>('maj')
  const [capo, setCapo] = useState(0)

  const pc = pcOfRoot(root)
  const qual = QUALITIES.find((x) => x.id === q)!
  const flats = root.includes('b')
  const name = `${root}${qual.symbol}`
  const v = useMemo(() => (kind === 'piano' ? null : voicingFor(kind, pc, q)), [kind, pc, q])
  const sounding = `${pcName(pc + capo, flats)}${qual.symbol}`
  const piano = useMemo(() => pianoNotes(pc, q), [pc, q])

  const play = async () => {
    await resumeAudio()
    const t0 = getAudioContext().currentTime + 0.03
    if (kind === 'piano') {
      piano.forEach((n, i) => playNote(n, 2, { when: t0 + i * 0.02, gain: 0.35 }))
      return
    }
    voicingMidi(kind, v!, capo).forEach((m, i) => playNote(m, 2.2, { when: t0 + i * 0.055, gain: 0.32, timbre: 'piano' }))
  }

  return (
    <ToolShell title="Chord library" lead="Pick an instrument, a root and a quality. Strum it to hear the voicing.">
      <Split
        left={
          <Card variant="hero" className="text-center">
            <p className="text-micro uppercase text-fg-2">{kind === 'piano' ? 'Piano' : kind === 'guitar' ? 'Guitar' : 'Ukulele'}</p>
            <h2 className="text-display font-bold">{name}</h2>
            {kind !== 'piano' && capo > 0 && <p className="text-meta text-fg-2">Shape shown. It sounds as <span className="font-semibold text-fg">{sounding}</span> with capo {capo}.</p>}
            <div className="mt-3">
              {kind === 'piano' ? (
                <KeyboardViz from="C3" to="C5" highlight={piano} labels={labels} height={128} className="w-full" />
              ) : (
                <ChordDiagram kind={kind} v={v!} />
              )}
            </div>
            {kind !== 'piano' && (
              <p className="mt-1 font-mono text-meta tabular-nums text-fg-2">
                {v!.frets.map((f) => (f < 0 ? 'x' : f)).join(' ')}
              </p>
            )}
            {kind === 'piano' && <p className="mt-1 text-meta text-fg-2">{piano.map((n) => n.replace(/-?\d+$/, '')).join(' · ')}</p>}
            <Button className="mt-4" variant="accent" icon={<Play className="fill-current" />} onClick={() => void play()}>
              {kind === 'piano' ? 'Play chord' : 'Strum'}
            </Button>
            {kind !== 'piano' && <p className="sr-only">{voicingMidi(kind, v!, capo).map((m) => midiToNote(m)).join(', ')}</p>}
          </Card>
        }
        right={
          <div className="space-y-6">
            <SegmentedControl<Kind> aria-label="Instrument" value={kind} onChange={setKind} options={[{ value: 'guitar', label: 'Guitar' }, { value: 'ukulele', label: 'Ukulele' }, { value: 'piano', label: 'Piano' }]} />
            <div>
              <Label>Root</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Root note">
                {ROOTS.map((r) => <Chip key={r} selected={r === root} onClick={() => setRoot(r)}>{r}</Chip>)}
              </div>
            </div>
            <div>
              <Label>Quality</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Chord quality">
                {QUALITIES.map((x) => <Chip key={x.id} selected={x.id === q} onClick={() => setQ(x.id)}>{x.label}</Chip>)}
              </div>
            </div>
            {kind !== 'piano' && (
              <div>
                <Label>Capo</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Capo fret">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => <Chip key={c} selected={c === capo} onClick={() => setCapo(c)}>{c === 0 ? 'None' : c}</Chip>)}
                </div>
                <p className="mt-2 text-meta text-fg-2">
                  {capo === 0 ? 'No capo: the shape and the sound are the same.' : `Play the ${name} shape, hear ${sounding}.`}
                </p>
              </div>
            )}
          </div>
        }
      />
    </ToolShell>
  )
}
