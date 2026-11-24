import { useEffect, useState } from 'react'
import { Moon, Sun, Flame, Home, Mic2, Music, Play, User, BookOpen, Radio, Library, Timer } from 'lucide-react'
import {
  Avatar, Badge, BottomNav, Button, Card, Carousel, Chip, ConsoleButton, ConsolePanel, EmptyState, IconButton,
  Knob, LCD, ResponsiveGrid, TwoPane, Reveal, Stagger, Led, LedReadout, ListRow, MediaTile, MicButton, ProgressBar, ProgressRing, Screen, SearchBar,
  SectionHeader, SegmentedControl, Sheet, StatTile, Stars, Tabs, Tag, ToastProvider, Toaster, ToggleSwitch, TopBar,
  useToast, PitchTrace, Visual, Select,
} from './index'
import type { PitchFrame } from '../types'

function Demo() {
  const { toast } = useToast()
  const [seg, setSeg] = useState('a')
  const [tab, setTab] = useState('one')
  const [q, setQ] = useState('')
  const [chip, setChip] = useState(true)
  const [sheet, setSheet] = useState(false)
  const [sel, setSel] = useState('b')
  const [mic, setMic] = useState(false)
  const [knob, setKnob] = useState(120)
  const [tog, setTog] = useState(true)
  const [playing, setPlaying] = useState(true)
  const [now, setNow] = useState(0)
  const [frames, setFrames] = useState<PitchFrame[]>([])
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'))
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])

  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const tick = () => {
      const t = performance.now()
      const n = t - t0
      const midi = 60 + Math.sin(n / 900) * 3 + (n % 4000 > 2000 ? 2 : 0)
      const rounded = Math.round(midi)
      setNow(n)
      setFrames((f) => [...f.filter((x) => x.t > n - 8000), { t: n, hz: 440, clarity: 1, midi, note: null, cents: (midi - rounded) * 100, rms: 0.3 }])
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const h = (t: string) => <h2 className="mb-4 mt-8 text-section font-semibold">{t}</h2>
  return (
    <Screen>
      <TopBar title="Showcase" onBack={() => {}} action={<IconButton icon={theme === 'dark' ? <Sun /> : <Moon />} aria-label="Toggle theme" variant="surface" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />} />
      <h1 className="mt-4 text-display">Find your <span className="text-accent italic">voice</span></h1>
      <p className="text-meta text-fg-2">Your music . Your flow</p>
      <div className="mt-4"><SearchBar value={q} onChange={setQ} placeholder="Search exercises" /></div>

      {h('Buttons')}
      <div className="flex flex-wrap items-center gap-3">
        <Button icon={<Play />}>Accent</Button><Button variant="white" size="sm">Follow</Button>
        <Button variant="surface">Surface</Button><Button variant="ghost">Ghost</Button><Button loading size="lg">Loading</Button>
        <IconButton icon={<Mic2 />} aria-label="Mic" variant="accent" /><IconButton icon={<Mic2 />} aria-label="Mic glass" variant="glass" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Chip selected={chip} onClick={() => setChip(!chip)}>Warm-up</Chip><Chip>Breath</Chip>
        <Badge tone="accent">NEW</Badge><Badge>Lvl 2</Badge><Badge tone="ok">OK</Badge>
        <Tag zone="chest" /><Tag zone="mix" /><Tag zone="head" /><Tag zone="whistle" /><Avatar name="Asha Rao" size={40} /><Stars value={2} />
      </div>
      <div className="mt-4 space-y-4">
        <SegmentedControl value={seg} onChange={setSeg} options={[{ value: 'a', label: 'Song' }, { value: 'b', label: 'Video' }]} />
        <Tabs value={tab} onChange={setTab} tabs={[{ value: 'one', label: 'Overview' }, { value: 'two', label: 'History', count: 4 }]} />
      </div>

      {h('Hover states (hover me)')}
      <ResponsiveGrid base={2} md={3} lg={4}>
        <Card interactive onClick={() => toast('Card pressed')}><p className="text-body font-semibold">Interactive card</p><p className="text-meta text-fg-2">Fill + lift</p></Card>
        <Card><p className="text-body font-semibold">Static card</p><p className="text-meta text-fg-2">No hover</p></Card>
        <StatTile value="7" label="Clickable stat" onClick={() => {}} />
        <Button variant="surface" full>Surface</Button>
        <Button variant="ghost" full>Ghost</Button>
        <Button variant="white" full>White</Button>
        <Button full>Accent sheen</Button>
        <ListRow thumb={{ kind: 'icon', icon: <Music /> }} title="Pressable row" onPress={() => {}} />
      </ResponsiveGrid>

      {h('Responsive grid + two-pane')}
      <TwoPane
        main={<Stagger><ResponsiveGrid base={1} md={2} xl={3}>{Array.from({ length: 6 }, (_, i) => <Card key={i} interactive onClick={() => {}}>Tile {i + 1}</Card>)}</ResponsiveGrid></Stagger>}
        aside={<><Reveal><Card variant="glow"><p className="text-section font-semibold">Right rail</p><p className="text-meta text-fg-2">360px on lg+</p></Card></Reveal><Card>Another card</Card></>}
      />

      {h('Rows & tiles')}
      <SectionHeader title="Trending" onSeeAll={() => {}} />
      <Carousel>
        <MediaTile thumb={{ kind: 'gradient', icon: <Flame /> }} title="Daily Mix" meta="12 min" liked onLike={() => {}} />
        <MediaTile thumb={{ kind: 'icon', icon: <Music /> }} title="Siren" meta="5 min" onLike={() => {}} />
        <MediaTile thumb={{ kind: 'gradient' }} title="Breath" meta="8 min" />
      </Carousel>
      <div className="mt-4 space-y-2">
        <ListRow thumb={{ kind: 'gradient', icon: <Mic2 /> }} title="Lip trill" subtitle="Warm-up" meta="3:00" playing={playing} progress={0.4} onPlay={() => setPlaying(!playing)} />
        <ListRow thumb={{ kind: 'icon', icon: <Music /> }} title="Five-note scale" subtitle="Pitch" meta="4:30" onPress={() => {}} />
      </div>
      <Card className="mt-4"><p className="text-body">Default card</p></Card>
      <Card variant="hero" className="mt-4"><p className="text-title">Hero glow</p><ProgressBar value={0.6} thumb className="mt-4" /></Card>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <StatTile value="12" label="Streak" /><StatTile value="86" label="Score" /><StatTile value="4h" label="Time" />
      </div>
      <div className="mt-4 flex items-center gap-6">
        <ProgressRing value={0.7} size={80} stroke={8}><span className="font-mono text-meta">70%</span></ProgressRing>
        <MicButton active={mic} onClick={() => setMic(!mic)} />
        <Button variant="white" onClick={() => setSheet(true)}>Sheet</Button>
        <Button variant="surface" size="sm" onClick={() => toast('Saved', 'ok')}>Toast</Button>
      </div>
      <EmptyState icon={<Library />} title="Nothing here yet" body="Complete an exercise to see it here." />
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Bottom sheet"><p className="text-body text-fg-2">Drag down or press Escape to close.</p></Sheet>

      {h('Select')}
      <div className="grid max-w-sm gap-3" data-testid="select-demo">
        <Select label="Key" value={sel} onChange={setSel} options={[
          { value: 'a', label: 'Alpha', description: 'First option' }, { value: 'b', label: 'Bravo' },
          { value: 'c', label: 'Charlie', disabled: true }, { value: 'd', label: 'Delta' }]} />
        <Select size="sm" aria-label="Small" value={sel} onChange={setSel} options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Bravo' }]} />
      </div>

      {h('Console')}
      <ConsolePanel>
        <LCD caption="Tempo" value={String(knob).padStart(3, '0')} subs={['BPM', '4/4']} />
        <div className="mt-5 flex items-center justify-between">
          <Knob value={knob} onChange={setKnob} min={40} max={220} label="Tempo" valueText={`${knob} BPM`} />
          <div className="flex flex-col items-center gap-3">
            <LedReadout value="440.0" unit="Hz" />
            <div className="flex items-center gap-3"><Led on /><Led color="amber" /><Led on={false} /><ToggleSwitch checked={tog} onChange={setTog} label="Click" /></div>
          </div>
        </div>
        <div className="mt-5 flex justify-around"><ConsoleButton icon={<Radio />} label="Source" active /><ConsoleButton icon={<Timer />} label="Tap" /><ConsoleButton icon={<Library />} label="Presets" /></div>
      </ConsolePanel>

      {h('PitchTrace')}
      <PitchTrace frames={frames} now={now} minMidi={55} maxMidi={69}
        targets={[0, 1, 2, 3, 4].map((i) => ({ midi: 60 + (i % 3) * 2, start: i * 2000, end: i * 2000 + 1500, label: ['C4', 'D4', 'E4'][i % 3] }))} />

      {h('Visuals')}
      <div className="space-y-4">
        <Visual spec={{ kind: 'keyboard', from: 'C3', to: 'B4', highlight: ['C4', 'E4', 'G4'], labels: 'note' }} caption="Keyboard" onKey={() => {}} />
        <Visual spec={{ kind: 'keyboard', from: 'C4', to: 'B4', highlight: ['C4'], labels: 'sargam' }} />
        <Visual spec={{ kind: 'staff', notes: ['C4', 'E4', 'G4', 'C6', 'A2'], clef: 'treble' }} caption="Staff" />
        <Visual spec={{ kind: 'staff', notes: ['G2', 'C3', 'E3', 'A1'], clef: 'bass' }} />
        <Visual spec={{ kind: 'beat-grid', beatsPerBar: 4, subdivision: 2, accents: [0, 4], hits: [0, 2, 4, 6, 7], bpm: 100 }} playing caption="Beat grid" />
        <Visual spec={{ kind: 'pitch-ladder', notes: ['C4', 'D4', 'E4', 'D4', 'C4'], highlight: 'E4' }} />
        <Visual spec={{ kind: 'waveform', compare: ['sine', 'bright', 'dark', 'breathy', 'pressed', 'vibrato'] }} />
        {(['diaphragm', 'larynx', 'folds', 'resonators', 'posture'] as const).map((f) => <Visual key={f} spec={{ kind: 'anatomy', focus: f }} caption={f} />)}
        <Visual spec={{ kind: 'register-map', voiceType: 'tenor' }} />
        <Visual spec={{ kind: 'chord', root: 'C4', quality: 'maj7' }} />
        <Visual spec={{ kind: 'interval', from: 'C4', semitones: 7 }} />
        <Visual spec={{ kind: 'tone-contour', tones: [{ label: 'Tone 1', points: [5, 5] }, { label: 'Tone 2', points: [3, 5] }, { label: 'Tone 3', points: [2, 1, 4] }, { label: 'Tone 4', points: [5, 1] }] }} />
      </div>
      <BottomNav items={[
        { to: '/', icon: <Home />, label: 'Home' }, { to: '/practice', icon: <Mic2 />, label: 'Practice' },
        { to: '/learn', icon: <BookOpen />, label: 'Learn' }, { to: '/profile', icon: <User />, label: 'Profile' },
      ]} />
    </Screen>
  )
}

/** Dev showcase. Route at /dev/ui. Provides its own ToastProvider; wraps in a Router only if none exists. */
export default function Showcase() {
  return (
    <ToastProvider>
      <Demo />
      <Toaster />
    </ToastProvider>
  )
}
