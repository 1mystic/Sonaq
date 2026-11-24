import { useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Layers, Music, PlayCircle, Target, TrendingUp } from 'lucide-react'
import { Button, Card, ProgressBar, ResponsiveGrid, Reveal, Screen, Stagger, TopBar, cn } from '@/ui'
import { KEYS_LESSONS, KEYS_MODULES } from '@/content/keys'
import { KEYS_BASE } from "./common"
import { useKeys } from './store'

const TOOLS = [
  { to: 'songs', icon: <Music />, title: 'Songs', sub: 'Play along, 12 pieces' },
  { to: 'chords', icon: <Layers />, title: 'Chords', sub: 'Build and hear any chord' },
  { to: 'scales', icon: <TrendingUp />, title: 'Scales', sub: 'Major, minor, ragas' },
  { to: 'practice', icon: <Target />, title: 'Practice', sub: 'Find notes, read the staff' },
]

export default function Home() {
  const nav = useNavigate()
  const done = useKeys((s) => s.done)
  const total = KEYS_LESSONS.length
  const count = KEYS_LESSONS.filter((l) => done[l.id]).length
  const next = KEYS_LESSONS.find((l) => !done[l.id]) ?? KEYS_LESSONS[0]
  const started = count > 0

  return (
    <Screen>
      <TopBar title="Keys course" onBack={() => nav('/instruments')} />
      <Reveal>
        <Card variant="hero" className="mt-2">
          <div className="grid items-center gap-5 lg:grid-cols-[1fr_auto]">
            <div>
              <p className="text-meta text-fg-2">{count} of {total} lessons done</p>
              <h2 className="mt-1 text-title font-bold">{count >= total ? 'Course complete' : started ? 'Pick up where you left off' : 'Learn the keyboard, key by key'}</h2>
              <p className="mt-1 text-body text-fg-2">{count >= total ? 'Replay any lesson, or play along with a song.' : `Next: ${next.title}`}</p>
              <ProgressBar value={count / total} className="mt-4" label="Course progress" />
            </div>
            <Button size="lg" icon={<PlayCircle />} onClick={() => nav(`${KEYS_BASE}/lesson/${next.id}`)} className="lg:min-w-52">
              {count >= total ? 'Review lesson 1' : started ? 'Continue' : 'Start lesson 1'}
            </Button>
          </div>
        </Card>
      </Reveal>

      <Reveal className="mt-8">
        <h2 className="mb-4 text-section font-semibold">Tools</h2>
        <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {TOOLS.map((t) => (
            <Card key={t.to} interactive onClick={() => nav(`${KEYS_BASE}/${t.to}`)} className="h-full" aria-label={t.title}>
              <span className="surface-2 inline-flex size-11 items-center justify-center rounded-md text-violet [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{t.icon}</span>
              <p className="mt-3 text-body font-semibold">{t.title}</p>
              <p className="text-meta text-fg-2">{t.sub}</p>
            </Card>
          ))}
        </Stagger>
      </Reveal>

      <section className="mt-8">
        <h2 className="mb-4 text-section font-semibold">Modules</h2>
        <ResponsiveGrid md={2} xl={3} gap={4} className="items-start">
          {KEYS_MODULES.map((m, mi) => {
            const md = m.lessons.filter((l) => done[l.id]).length
            return (
              <Reveal key={m.id} delay={Math.min(mi, 3) * 0.05}>
                <Card className="h-full">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-micro tabular-nums text-fg-3">MODULE {mi + 1}</p>
                      <h3 className="text-section font-semibold">{m.title}</h3>
                    </div>
                    <span className="shrink-0 font-mono text-meta tabular-nums text-fg-2">{md}/{m.lessons.length}</span>
                  </div>
                  <p className="mt-1 text-meta text-fg-2">{m.blurb}</p>
                  <ProgressBar value={md / m.lessons.length} className="mt-3" label={`${m.title} progress`} />
                  <ul className="mt-3 space-y-1">
                    {m.lessons.map((l) => (
                      <li key={l.id}>
                        <button type="button" onClick={() => nav(`${KEYS_BASE}/lesson/${l.id}`)} className="interactive flex min-h-11 w-full items-center gap-3 rounded-sm px-2 text-left">
                          <span className={cn('inline-flex size-6 shrink-0 items-center justify-center rounded-full', done[l.id] ? 'text-ok' : 'text-fg-3')}>
                            {done[l.id] ? <CheckCircle2 className="size-5" aria-label="Done" /> : <span className="size-2 rounded-full bg-current" aria-hidden />}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-body">{l.title}</span>
                          <span className="font-mono text-meta tabular-nums text-fg-3">{l.mins}m</span>
                          <ArrowRight className="size-4 shrink-0 text-fg-3" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              </Reveal>
            )
          })}
        </ResponsiveGrid>
      </section>
    </Screen>
  )
}
