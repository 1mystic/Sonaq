import { useNavigate } from 'react-router-dom'
import { ArrowRight, AudioLines, Guitar, Hand, Piano, Waves, Wind, ArrowUpDown, Gauge, Ruler, Timer, Drum, KeyboardMusic, Compass, Music2, Flower2 } from 'lucide-react'
import { Card, ConsolePanel, Led, ResponsiveGrid, Reveal, Screen, Stagger, TopBar } from '@/ui'
import type { ReactNode } from 'react'

const TOOLS: { to: string; icon: ReactNode; title: string; desc: string }[] = [
  { to: 'tuner', icon: <Gauge />, title: 'Tuner', desc: 'Chromatic and instrument tuning with presets and A4 calibration.' },
  { to: 'chords', icon: <Guitar />, title: 'Chord library', desc: 'Guitar, ukulele and piano chord shapes with strum playback.' },
  { to: 'piano', icon: <Piano />, title: 'Piano', desc: 'A two-octave keyboard you can play by touch or computer keys.' },
  { to: 'pitch-pipe', icon: <Wind />, title: 'Pitch pipe', desc: 'Hold any of 12 notes, or an instrument string, as a reference.' },
  { to: 'drone', icon: <Waves />, title: 'Drone and tanpura', desc: 'A steady Sa for riyaz, with plucked tanpura patterns.' },
  { to: 'transpose', icon: <ArrowUpDown />, title: 'Transpose and capo', desc: 'Shift a chord progression and find an easy capo position.' },
]

const VOICE_TOOLS: typeof TOOLS = [
  { to: 'tempo', icon: <Hand />, title: 'Tap tempo', desc: 'Tap a beat, send it to the metronome, or train your speed.' },
  { to: 'metronome', icon: <Timer />, title: 'Metronome', desc: 'Steady click with time signatures, subdivisions and tap tempo.' },
  { to: 'range', icon: <Ruler />, title: 'Range finder', desc: 'Find your lowest and highest notes and estimate your voice type.' },
]

const INDIAN_TOOLS: typeof TOOLS = [
  { to: 'raga', icon: <Compass />, title: 'Raga explorer', desc: 'Twenty ragas by time of day and thaat. Hear them, then sing along.' },
  { to: 'tabla', icon: <Drum />, title: 'Tabla', desc: 'Teentaal, Ektaal, Jhaptaal and more, tuned to your Sa, with a live tala wheel.' },
  { to: 'harmonium', icon: <KeyboardMusic />, title: 'Harmonium', desc: 'A reed keyboard labelled in sargam from your Sa, with drone stops.' },
  { to: 'shruti-box', icon: <Flower2 />, title: 'Shruti box', desc: 'A steady reed drone: Sa Pa, Sa Ma, Sa Ni or Sa alone.' },
  { to: 'swarmandal', icon: <Music2 />, title: 'Swarmandal', desc: 'Strings tuned to a raga. Tap or swipe across them to ring.' },
]

export default function Instruments() {
  const nav = useNavigate()
  return (
    <Screen>
      <TopBar title="Instruments and tools" />
      <Reveal className="mt-6">
        <p className="text-meta text-fg-2">Your Sonaq toolkit</p>
        <h2 className="mt-1 max-w-[18ch] text-display font-bold md:max-w-none">Play along with <span className="italic text-accent">every</span> instrument</h2>
        <p className="mt-2 max-w-[56ch] text-body text-fg-2">Learn keys, tune up, find a chord or set a drone. Everything works offline once loaded.</p>
      </Reveal>

      <Reveal className="mt-6">
        <ConsolePanel className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between lg:p-7">
          <div className="min-w-0">
            <span className="flex items-center gap-2 text-micro uppercase text-white/60"><Led on color="amber" label="Featured" /> Featured course</span>
            <h2 className="mt-2 text-title font-bold text-white">Keys course</h2>
            <p className="mt-1 max-w-[52ch] text-body text-white/70">Learn the piano keyboard step by step: notes, scales, chords and simple songs, with your ear as the guide.</p>
          </div>
          <button
            type="button"
            onClick={() => nav('/instruments/keys')}
            className="interactive-accent inline-flex h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-accent px-6 text-body font-semibold text-on-accent shadow-glow active:scale-[0.97] md:self-center"
          >
            <Piano className="size-5" aria-hidden /> Start the course <ArrowRight className="size-4" aria-hidden />
          </button>
        </ConsolePanel>
      </Reveal>

      {[{ id: 'instrument', title: 'Instrument tools', icon: <AudioLines className="size-5 text-fg-2" aria-hidden />, list: TOOLS }, { id: 'indian', title: 'Classical Indian', icon: <Drum className="size-5 text-fg-2" aria-hidden />, list: INDIAN_TOOLS }, { id: 'voice', title: 'Voice and rhythm', icon: <Gauge className="size-5 text-fg-2" aria-hidden />, list: VOICE_TOOLS }].map((g) => (
        <section key={g.id}>
          <Reveal className="mt-8"><h2 className="mb-4 flex items-center gap-2 text-section font-semibold">{g.icon} {g.title}</h2></Reveal>
          <Stagger>
            <ResponsiveGrid base={1} md={2} xl={3} gap={4}>
              {g.list.map((t) => (
                <Card key={t.to} interactive onClick={() => nav(`/instruments/${t.to}`)} aria-label={t.title} className="h-full">
                  <div className="flex items-start gap-4">
                    <span className="surface-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md text-fg [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{t.icon}</span>
                    <div className="min-w-0">
                      <h3 className="text-body font-semibold">{t.title}</h3>
                      <p className="mt-0.5 text-meta text-fg-2">{t.desc}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </ResponsiveGrid>
          </Stagger>
        </section>
      ))}
    </Screen>
  )
}
