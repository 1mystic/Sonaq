import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Headphones, Layers, Play, Target, BookOpenCheck } from 'lucide-react'
import { stopAll } from '@/audio'
import { Button, Card, Chip, Reveal, Screen, SegmentedControl, TopBar, cn } from '@/ui'
import { CHORD_TYPES, SARGAM, SCALES, SHARP, mod12, nameOf, pcName, pretty } from '@/content/keys'
import { KEYS_BASE, LabelSwitch } from './common'
import { NoteFinder, NoteQuiz, PlayDrill, scheduleNotes } from './Drills'
import { PlayKeyboard, useKeyInput } from './PlayKeyboard'
import type { KeyboardHandle } from './PlayKeyboard'
import { useKeys } from './store'
import type { Clef } from '@/content/keys'

function RootPicker({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div>
      <p className="mb-2 text-micro font-semibold uppercase text-fg-2">{label}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {SHARP.map((n, i) => <Chip key={n} selected={value === i} onClick={() => onChange(i)}>{pretty(n)}</Chip>)}
      </div>
    </div>
  )
}

function InfoCell({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0"><p className="text-micro text-fg-3">{label}</p><p className="mt-0.5 text-body font-semibold">{children}</p></div>
}

/** Shared page frame: title, body, keyboard card, optional drill. */
function useKb() {
  const input = useKeyInput()
  const kb = useRef<KeyboardHandle>(null)
  const labels = useKeys((s) => s.labels)
  return { input, kb, labels }
}

export function Chords() {
  const nav = useNavigate()
  const { input, kb, labels } = useKb()
  const [root, setRoot] = useState(0)
  const [type, setType] = useState('')
  const [inv, setInv] = useState<'0' | '1' | '2'>('0')
  const [drill, setDrill] = useState(false)
  const stop = useRef<(() => void) | null>(null)

  const t = CHORD_TYPES.find((c) => c.id === type)!
  let ns = t.iv.map((i) => 48 + root + i)
  for (let k = 0; k < +inv && k < ns.length - 1; k++) ns.push((ns.shift() as number) + 12)
  if (ns[0] < 52) ns = ns.map((n) => n + 12)
  const key = ns.join(',')

  useEffect(() => { if (!drill) kb.current?.setHint(ns) }, [key, drill]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setDrill(false) }, [key])
  useEffect(() => () => { stop.current?.(); stopAll() }, [])

  const play = (arp: boolean) => { stop.current?.(); stop.current = scheduleNotes(ns.map((m, i) => ({ m: [m], at: arp ? i * 0.16 : 0, dur: 1.4, gain: arp ? 0.5 : 0.4 })), {}) }
  const mounted = useRef(false)
  useEffect(() => { if (mounted.current) play(false); mounted.current = true }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen>
      <TopBar title="Chord explorer" onBack={() => nav(KEYS_BASE)} />
      <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
        <Reveal>
          <Card className="[&>:last-child]:space-y-5">
            <RootPicker value={root} onChange={setRoot} label="Root" />
            <div>
              <p className="mb-2 text-micro font-semibold uppercase text-fg-2">Chord type</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Chord type">
                {CHORD_TYPES.map((c) => <Chip key={c.id || 'maj'} selected={type === c.id} onClick={() => setType(c.id)}>{c.name}</Chip>)}
              </div>
            </div>
            <div>
              <p className="mb-2 text-micro font-semibold uppercase text-fg-2">Position</p>
              <SegmentedControl aria-label="Inversion" value={inv} onChange={setInv} options={[{ value: '0', label: 'Root' }, { value: '1', label: '1st inv.' }, { value: '2', label: '2nd inv.' }]} />
            </div>
          </Card>
        </Reveal>
        <Reveal delay={0.05}>
          <Card variant="hero" className="[&>:last-child]:space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <InfoCell label="Chord"><span className="text-title">{pretty(SHARP[root]) + type}</span></InfoCell>
              <InfoCell label="Notes">{ns.map((n) => pretty(pcName(n))).join(' · ')}</InfoCell>
              <InfoCell label="Semitones from root"><span className="font-mono tabular-nums">{t.iv.join(' – ')}</span></InfoCell>
              <InfoCell label={`Sargam (Sa = ${pretty(SHARP[root])})`}>{t.iv.map((i) => SARGAM[mod12(i)]).join(' ')}</InfoCell>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button icon={<Play />} onClick={() => play(false)}>Play chord</Button>
              <Button variant="surface" icon={<Headphones />} onClick={() => play(true)}>Play broken</Button>
              <Button variant={drill ? 'accent' : 'surface'} icon={<Target />} onClick={() => setDrill((d) => !d)}>Practise it</Button>
            </div>
            {drill && <PlayDrill seq={ns.map(nameOf).join('+') + ' ' + ns.map(nameOf).join(' ')} input={input} kb={kb} />}
          </Card>
        </Reveal>
      </div>
      <Reveal className="mt-4">
        <Card className="[&>:last-child]:space-y-3">
          <div className="flex items-center justify-between gap-3"><h2 className="text-section font-semibold">Chord shape</h2><LabelSwitch className="w-56 max-w-[60%]" /></div>
          <PlayKeyboard ref={kb} input={input} labels={labels} initialHint={[ns[0]]} />
        </Card>
      </Reveal>
    </Screen>
  )
}

export function Scales() {
  const nav = useNavigate()
  const { input, kb, labels } = useKb()
  const [root, setRoot] = useState(0)
  const [si, setSi] = useState(0)
  const [drill, setDrill] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  const [, iv] = SCALES[si]
  const up = [...iv.map((i) => 60 + root + i), 72 + root]
  const both = [...up, ...up.slice(0, -1).reverse()]
  const key = `${root}-${si}`
  const steps = [...iv, 12].slice(1).map((v, i) => v - [...iv, 12][i]).map((d) => (d === 1 ? 'H' : d === 2 ? 'W' : d === 3 ? 'W+H' : d + 'st'))

  useEffect(() => { if (!drill) kb.current?.setHint(up) }, [key, drill]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setDrill(false) }, [key])
  useEffect(() => () => { stop.current?.(); stopAll() }, [])
  const [lit, setLit] = useState(false)
  const play = () => {
    stop.current?.(); setLit(true)
    stop.current = scheduleNotes(both.map((m, i) => ({ m: [m], at: i * 0.28, dur: 0.35 })), {
      on: (e) => e.m.forEach((n) => kb.current?.show(n, true)), off: (e) => e.m.forEach((n) => kb.current?.show(n, false)), end: () => setLit(false),
    })
  }

  return (
    <Screen>
      <TopBar title="Scales & ragas" onBack={() => nav(KEYS_BASE)} />
      <div className="mt-2 grid gap-4 lg:grid-cols-2 lg:gap-6">
        <Reveal>
          <Card className="[&>:last-child]:space-y-5">
            <RootPicker value={root} onChange={setRoot} label="Start note (tonic / Sa)" />
            <div>
              <p className="mb-2 text-micro font-semibold uppercase text-fg-2">Scale</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Scale">
                {SCALES.map(([name], i) => <Chip key={name} selected={si === i} onClick={() => setSi(i)}>{name}</Chip>)}
              </div>
            </div>
          </Card>
        </Reveal>
        <Reveal delay={0.05}>
          <Card variant="hero" className="[&>:last-child]:space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <InfoCell label="Scale"><span className="text-section">{pretty(SHARP[root])} {SCALES[si][0]}</span></InfoCell>
              <InfoCell label="Notes">{up.map((m) => pretty(pcName(m))).join(' ')}</InfoCell>
              <InfoCell label="Sargam">{iv.map((i) => SARGAM[i]).join(' ')} Sȧ</InfoCell>
              <InfoCell label="Step pattern"><span className="font-mono tabular-nums">{steps.join(' ')}</span></InfoCell>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button icon={<Play />} onClick={play} disabled={lit}>Play up and down</Button>
              <Button variant={drill ? 'accent' : 'surface'} icon={<Target />} onClick={() => setDrill((d) => !d)}>Practise it</Button>
            </div>
            {drill && <PlayDrill seq={both.map(nameOf).join(' ')} input={input} kb={kb} />}
          </Card>
        </Reveal>
      </div>
      <Reveal className="mt-4">
        <Card className="[&>:last-child]:space-y-3">
          <div className="flex items-center justify-between gap-3"><h2 className="text-section font-semibold">Scale</h2><LabelSwitch className="w-56 max-w-[60%]" /></div>
          <PlayKeyboard ref={kb} input={input} labels={labels} initialHint={[up[0]]} />
        </Card>
      </Reveal>
    </Screen>
  )
}

export function Practice() {
  const nav = useNavigate()
  const { input, kb, labels } = useKb()
  const [mode, setMode] = useState<'names' | 'sargam'>('names')
  return (
    <Screen>
      <TopBar title="Practice" onBack={() => nav(KEYS_BASE)} />
      <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-6 lg:items-start">
        <Reveal>
          <Card variant="hero" className="[&>:last-child]:space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div><p className="text-meta text-fg-2">Drill</p><h2 className="text-section font-semibold">Find the note</h2></div>
              <SegmentedControl aria-label="Note names" value={mode} onChange={setMode} className="w-44" options={[{ value: 'names', label: 'Names' }, { value: 'sargam', label: 'Sargam' }]} />
            </div>
            <NoteFinder key={mode} input={input} kb={kb} mode={mode} />
          </Card>
          <Card interactive onClick={() => nav(`${KEYS_BASE}/reading`)} className="mt-4 flex items-center gap-4" aria-label="Open staff reading trainer">
            <span className="bg-accent inline-flex size-12 shrink-0 items-center justify-center rounded-md"><BookOpenCheck className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block text-body font-semibold">Staff reading trainer</span><span className="block text-meta text-fg-2">Read the note, press its key. Treble or bass clef.</span></span>
          </Card>
          <Card interactive onClick={() => nav(`${KEYS_BASE}/chords`)} className="mt-4 flex items-center gap-4" aria-label="Open chord explorer">
            <span className="surface-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md text-violet"><Layers className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block text-body font-semibold">Chord explorer</span><span className="block text-meta text-fg-2">Build any chord and practise its shape.</span></span>
          </Card>
        </Reveal>
        <Reveal delay={0.05}>
          <Card className="[&>:last-child]:space-y-3 lg:sticky lg:top-8">
            <div className="flex items-center justify-between gap-3"><h2 className="text-section font-semibold">Keyboard</h2><LabelSwitch className="w-56 max-w-[60%]" /></div>
            <PlayKeyboard ref={kb} input={input} labels={labels} />
          </Card>
        </Reveal>
      </div>
    </Screen>
  )
}

export function Reading() {
  const nav = useNavigate()
  const { input, kb, labels } = useKb()
  const [clef, setClef] = useState<Clef>('treble')
  const pool = clef === 'bass' ? 'E2 F2 G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 C4' : 'C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5'
  return (
    <Screen>
      <TopBar title="Note reading" onBack={() => nav(KEYS_BASE)} />
      <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-6 lg:items-start">
        <Reveal>
          <Card variant="hero" className="[&>:last-child]:space-y-4">
            <SegmentedControl<Clef> aria-label="Clef" value={clef} onChange={setClef} options={[{ value: 'treble', label: 'Treble clef' }, { value: 'bass', label: 'Bass clef' }]} />
            <p className={cn('text-meta text-fg-2')}>10 notes per round. Read the note, then press its key.</p>
            <NoteQuiz key={clef} pool={pool} clef={clef} count={10} input={input} kb={kb} />
          </Card>
        </Reveal>
        <Reveal delay={0.05}>
          <Card className="[&>:last-child]:space-y-3 lg:sticky lg:top-8">
            <div className="flex items-center justify-between gap-3"><h2 className="text-section font-semibold">Keyboard</h2><LabelSwitch className="w-56 max-w-[60%]" /></div>
            <PlayKeyboard ref={kb} input={input} labels={labels} />
          </Card>
        </Reveal>
      </div>
    </Screen>
  )
}
