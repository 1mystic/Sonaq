import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Activity, Gauge, Info, Layers, Mic, MicOff, Music2, RotateCcw, Sparkles, TrendingUp } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Reveal, Screen, SegmentedControl, Sheet, Stagger, TopBar, cn } from '@/ui'
import { midiToNote, noteToMidi, usePitch } from '@/audio'
import { useUser } from '@/store'
import { useVoiceMap } from '@/voicemap/store'
import { flushVoiceMap } from '@/voicemap/capture'
import { dbfsOf, gridFrom, statsOf, weekOf, MIN_COUNT, type MapStats } from '@/voicemap/model'
import VoiceMapChart, { type HoverCell } from './VoiceMapChart'

type Mode = 'all' | 'compare'

const nm = (m: number | null) => (m == null ? '-' : midiToNote(m))

function insight(s: MapStats, first: MapStats | null): string {
  if (s.notes === 0) return 'Sing any exercise, or turn on Live, and your map starts to glow.'
  if (s.notes < 8) return 'A good start. Every note you sing adds a little more light to your map.'
  const parts: string[] = []
  if (first && first.notes > 0 && s.semitones > first.semitones) parts.push(`Your mapped range has grown by ${s.semitones - first.semitones} semitones since your first week.`)
  else if (first && first.notes > 0 && s.notes > first.notes) parts.push(`You have mapped ${s.notes - first.notes} more notes than in your first week.`)
  if (s.sweetLow != null && s.sweetHigh != null) parts.push(`You sound most expressive around ${nm(s.sweetLow)} to ${nm(s.sweetHigh)}. Playing with soft and strong there is a lovely place to practise.`)
  if (!parts.length) parts.push('Keep exploring softer and louder versions of the notes you already know, and the shape will widen.')
  return parts.join(' ')
}

function Stat({ icon, label, value, hint }: { icon: ReactNode; label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="flex flex-col gap-1 rounded-xl p-4">
      <span className="text-meta flex items-center gap-2 text-fg-2 [&>svg]:size-4" >{icon}{label}</span>
      <span className="text-title font-bold tabular-nums">{value}</span>
      {hint && <span className="text-meta text-fg-3">{hint}</span>}
    </Card>
  )
}

export default function VoiceMap() {
  const cells = useVoiceMap((s) => s.cells)
  const weeks = useVoiceMap((s) => s.weeks)
  const reset = useVoiceMap((s) => s.reset)
  const comfortable = useUser((s) => s.profile.comfortable)
  const [mode, setMode] = useState<Mode>('all')
  const [liveOn, setLiveOn] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [fit, setFit] = useState<'fit' | 'full'>('fit')
  const [hover, setHover] = useState<HoverCell | null>(null)
  const { frame, error } = usePitch(liveOn)

  // keep the map fresh while Live is running
  useEffect(() => {
    if (!liveOn) { flushVoiceMap(); return }
    const id = setInterval(flushVoiceMap, 1000)
    return () => { clearInterval(id); flushVoiceMap() }
  }, [liveOn])

  const grid = useMemo(() => gridFrom(cells), [cells])
  const stats = useMemo(() => statsOf(grid), [grid])
  const first = weeks[0]
  const cur = weeks.length ? weeks[weeks.length - 1] : undefined
  const thisWeek = cur && cur.w === weekOf(Date.now()) ? cur : undefined
  const canCompare = weeks.length > 1 && !!first && !!thisWeek && first.w !== thisWeek.w
  const firstGrid = useMemo(() => gridFrom(first?.cells), [first])
  const nowGrid = useMemo(() => gridFrom(thisWeek?.cells), [thisWeek])
  const firstStats = useMemo(() => (first ? statsOf(firstGrid) : null), [first, firstGrid])
  const comfort = useMemo(() => {
    if (!comfortable) return null
    try { return { low: noteToMidi(comfortable.low), high: noteToMidi(comfortable.high) } } catch { return null }
  }, [comfortable])

  const compare = mode === 'compare' && canCompare ? { now: nowGrid, first: firstGrid } : null
  const live = liveOn && frame?.midi != null ? { midi: frame.midi, db: dbfsOf(frame.rms) } : null
  const empty = stats.notes === 0

  const summary = empty
    ? 'Voice map chart. No notes mapped yet.'
    : `Voice map chart of pitch against loudness. ${stats.notes} notes mapped from ${nm(stats.lowMidi)} to ${nm(stats.highMidi)}, ${stats.semitones} semitones. ` +
      `Dynamic range at your strongest pitch ${nm(stats.strongMidi)} is about ${stats.dynamicDb} dB.` +
      (stats.sweetLow != null ? ` Most expressive region ${nm(stats.sweetLow)} to ${nm(stats.sweetHigh)}.` : '')

  const growth = firstStats && firstStats.notes > 0 && weeks.length > 1 ? stats.semitones - firstStats.semitones : null
  const liveDb = frame && frame.midi != null ? Math.round(dbfsOf(frame.rms)) : null

  return (
    <Screen>
      <TopBar title="Voice Map" />
      <p className="text-meta mt-1 max-w-[72ch] text-fg-2">
        A live map of how high, low, soft and loud you sing. It fills in from every note you sing anywhere in Sonaq.
      </p>

      <div className="mt-4 flex min-w-0 flex-col gap-4 lg:gap-6">
        <Reveal className="min-w-0">
          <Card className="min-w-0 rounded-xl p-4 lg:p-5">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <SegmentedControl<Mode>
                aria-label="Chart view"
                className="w-full sm:w-72"
                value={mode}
                onChange={setMode}
                options={[{ value: 'all', label: 'All time' }, { value: 'compare', label: 'Then vs now' }]}
              />
              <SegmentedControl<'fit' | 'full'>
                aria-label="Axis zoom"
                className="w-full sm:w-72"
                value={fit}
                onChange={setFit}
                options={[{ value: 'fit', label: 'Fit to my voice' }, { value: 'full', label: 'Full range' }]}
              />
              <Button
                size="sm"
                variant={liveOn ? 'accent' : 'surface'}
                icon={liveOn ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                onClick={() => setLiveOn((v) => !v)}
                aria-pressed={liveOn}
                className="ml-auto"
              >
                {liveOn ? 'Stop live' : 'Live'}
              </Button>
            </div>

            {liveOn && (
              <div className="surface-2 mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-3 py-2" aria-live="off">
                <span className="font-mono text-section font-bold tabular-nums">{frame?.note ?? '--'}</span>
                <span className="font-mono text-meta tabular-nums text-fg-2">{liveDb != null ? `${liveDb} dBFS` : 'Listening'}</span>
                <span className="text-meta text-fg-3">Headphones not needed. The mic only listens, nothing plays.</span>
              </div>
            )}
            {error && <p role="alert" className="text-meta mb-3 text-fg-2">{error}</p>}
            {mode === 'compare' && !canCompare && (
              <p className="text-meta mb-3 flex items-center gap-2 text-fg-2"><Info className="size-4 shrink-0" aria-hidden />Your first week comparison appears after you sing in a second week.</p>
            )}

            <div className="relative">
              <VoiceMapChart grid={grid} maxCount={stats.maxCount} comfort={comfort} compare={compare} live={live} fit={fit === 'fit'} summary={summary} onHover={setHover} />
              {empty && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="glass pointer-events-auto rounded-xl">
                    <EmptyState
                      icon={<Activity />}
                      title="Your map is empty"
                      body="Sing any exercise, or tap Live and hum a few notes, soft and loud."
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-meta text-fg-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-2 w-16 rounded-full" style={{ background: 'linear-gradient(90deg, var(--color-line-strong), var(--color-violet), var(--color-ember))' }} />
                  less to more time sung
                </span>
                {comfort && <span className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-sm border border-dashed" style={{ borderColor: 'var(--color-violet)', background: 'color-mix(in srgb, var(--color-violet) 15%, transparent)' }} />comfort range</span>}
                {compare && <span>solid: this week, dashed: first week</span>}
              </div>
              <span className="font-mono tabular-nums" aria-hidden>
                {hover ? `${midiToNote(hover.midi)}  ${Math.round(hover.db)} dBFS${hover.count >= MIN_COUNT ? `  ${Math.round(hover.count)} samples` : ''}` : 'Hover or touch to inspect'}
              </span>
            </div>
            <p className="sr-only">{summary}</p>
            <p className="text-meta mt-3 text-fg-3">
              Loudness is relative to your device mic, so compare it with your own earlier maps, not with other phones.
            </p>
          </Card>
        </Reveal>

        <div className="flex flex-col gap-4 lg:gap-6">
          <Stagger step={0.05} className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            <Stat icon={<Music2 />} label="Total range" value={empty ? '-' : `${nm(stats.lowMidi)} to ${nm(stats.highMidi)}`} hint={empty ? undefined : `${stats.semitones} semitones`} />
            <Stat icon={<Gauge />} label="Dynamic range" value={empty ? '-' : `${stats.dynamicDb} dB`} hint={empty ? undefined : `at ${nm(stats.strongMidi)}, your strongest`} />
            <Stat icon={<Sparkles />} label="Sweet spot" value={stats.sweetLow == null ? '-' : `${nm(stats.sweetLow)}-${nm(stats.sweetHigh)}`} hint="most loudness variety" />
            <Stat icon={<Layers />} label="Notes mapped" value={stats.notes} hint="of 61 on the map" />
            <Stat icon={<TrendingUp />} label="Growth" value={growth == null ? 'New' : growth > 0 ? `+${growth} st` : 'Steady'} hint={growth == null ? 'Check back next week to see growth' : 'since your first week'} />
          </Stagger>

          <Reveal>
            <Card className="rounded-xl p-4">
              <div className="mb-2 flex items-center gap-2"><Sparkles className="size-4 text-fg-2" aria-hidden /><h2 className="text-meta font-semibold">Insight</h2></div>
              <p className="text-body max-w-[72ch]">{insight(stats, firstStats && weeks.length > 1 ? firstStats : null)}</p>
              <div className="mt-3"><Badge>Practice map, not a medical test</Badge></div>
            </Card>
          </Reveal>

          <Reveal>
            <Button variant="surface" size="sm" icon={<RotateCcw className="size-4" />} onClick={() => setConfirm(true)} disabled={empty} className={cn('w-full sm:w-auto')}>Reset map</Button>
          </Reveal>
        </div>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Reset your Voice Map?">
        <p className="text-body text-fg-2">This clears every mapped note and your weekly history on this device. Your recordings and progress stay as they are.</p>
        <div className="mt-5 flex gap-3">
          <Button variant="surface" full onClick={() => setConfirm(false)}>Keep it</Button>
          <Button full onClick={() => { reset(); setConfirm(false) }}>Reset map</Button>
        </div>
      </Sheet>
    </Screen>
  )
}
