import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Flame, Gauge, Globe2, Layers, Library, Mic, Music2, Piano, Play, Settings, Timer, Waves } from 'lucide-react'
import {
  Avatar, Card, ConsoleButton, ConsolePanel, ListRow, MediaTile, ProgressBar, ProgressRing, Screen, SearchBar, SectionHeader, IconButton, Button, StatTile, Badge, Reveal, Stagger, cn, LessonArt,
} from '@/ui'
import { useProgress, useUser } from '@/store'
import { allLessons, getTrack } from '@/content'
import { currentMilestone, recommendLessons, weeklyMinutes } from '@/engine'
import { NowPlayer } from '@/connectors/NowPlayer'
import { cap, dayOfYear, greetingFor } from './core/format'
import { trackIcon } from './core/icons'
import { CARD_HOVER } from './core/fx'

const HEADLINES: [string, string, string][] = [
  ['Train the voice', 'that', 'moves you'],
  ['Find your', 'sound', 'one day at a time'],
  ['Small steps,', 'bigger', 'voice'],
  ['Breathe in,', 'sing', 'it out'],
]
const EYEBROWS = ['Your voice · Your flow', 'Your music · Your flow', 'Your pace · Your practice']

export default function Home() {
  const nav = useNavigate()
  const profile = useUser((s) => s.profile)
  const session = useProgress((s) => s.todaySession)
  const skills = useProgress((s) => s.skills)
  const history = useProgress((s) => s.history)
  const trackStartedAt = useProgress((s) => s.trackStartedAt)
  const ensureToday = useProgress((s) => s.ensureToday)
  const [q, setQ] = useState('')

  useEffect(() => { void ensureToday() }, [ensureToday])

  const now = Date.now()
  const day = dayOfYear()
  const [l1, accent, l2] = HEADLINES[day % HEADLINES.length]
  const streak = useMemo(() => useProgress.getState().streak().current, [history])
  const week = useMemo(() => weeklyMinutes(history, now).total, [history, now])
  const track = getTrack(profile.trackId)
  const mp = useMemo(
    () => (track ? currentMilestone(track, skills, trackStartedAt || now, now) : null),
    [track, skills, trackStartedAt, now],
  )
  const lessons = useMemo(() => recommendLessons(skills, allLessons, 6), [skills])

  const blocks = session?.blocks ?? []
  const done = session ? blocks.filter((b) => session.completed.includes(b.exerciseId)).length : 0
  const allDone = blocks.length > 0 && done >= blocks.length
  const ctaLabel = allDone ? 'Review session' : done > 0 ? 'Continue session' : 'Start session'

  const goSearch = () => nav(`/practice${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)

  const sessionCard = (
    <Card variant="glow" className="rounded-2xl p-5">
      <div className="flex items-center gap-4">
        <ProgressRing value={blocks.length ? done / blocks.length : 0} size={88} stroke={8} label="Session progress">
          <span className="font-mono text-section font-bold tabular-nums">{done}/{blocks.length || 0}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="text-micro uppercase text-fg-2">Today's session</p>
          <h2 className="mt-1 text-title font-bold">{session ? `${session.estimatedMin} min` : 'Planning...'}</h2>
          <p className="mt-1 line-clamp-2 text-meta text-fg-2">
            {session?.focusMessage ?? 'Building a plan around your voice.'}
          </p>
        </div>
      </div>
      {blocks.length > 0 && (
        <div className="mt-4 flex items-center gap-1.5" aria-label={`${done} of ${blocks.length} blocks done`}>
          {blocks.map((b, i) => (
            <span
              key={i}
              className={cn('h-1.5 flex-1 rounded-full', session!.completed.includes(b.exerciseId) ? 'bg-accent' : 'bg-fg/15')}
            />
          ))}
        </div>
      )}
      <Button className="mt-5 lg:max-w-[320px]" variant="accent" size="lg" full icon={<Play />} disabled={!blocks.length} onClick={() => nav('/session')}>
        {ctaLabel}
      </Button>
    </Card>
  )

  const stats = (
    <div className="grid grid-cols-2 gap-3">
      <StatTile icon={<Flame />} value={streak} label={'day streak'} />
      <StatTile icon={<Timer />} value={week} label="min this week" />
    </div>
  )

  const tools = (
    <ConsolePanel className="grid grid-cols-4 justify-items-center gap-3 !p-4 md:grid-cols-4 lg:grid-cols-2 lg:gap-y-5">
      <ConsoleButton icon={<Gauge />} label="Tuner" onClick={() => nav('/instruments/tuner')} />
      <ConsoleButton icon={<Music2 />} label="Metronome" onClick={() => nav('/instruments/metronome')} />
      <ConsoleButton icon={<Waves />} label="Range" onClick={() => nav('/instruments/range')} />
      <ConsoleButton icon={<Piano />} label="Piano" onClick={() => nav('/instruments/piano')} />
    </ConsolePanel>
  )

  const studio = (
    <div className="flex flex-col gap-2">
      <ListRow
        thumb={{ kind: 'icon', icon: <Mic /> }}
        title="Record a take"
        subtitle="Sing, listen back and save it to your archive"
        onPress={() => nav('/archive')}
        playLabel="Open Voice Archive"
      />
      <ListRow
        thumb={{ kind: 'icon', icon: <Library /> }}
        title="Learn a song"
        subtitle="Work through songs you love, phrase by phrase"
        onPress={() => nav('/songs')}
        playLabel="Open Song Studio"
      />
    </div>
  )

  const explore = (
    <div className="flex flex-col gap-2">
      <ListRow
        thumb={{ kind: 'icon', icon: <Globe2 /> }}
        title="World Voice"
        subtitle="Train with the sounds of other languages"
        onPress={() => nav('/languages')}
        playLabel="Open World Voice"
      />
      <ListRow
        thumb={{ kind: 'icon', icon: <Layers /> }}
        title={`All tracks${profile.trackId ? ` · ${cap(profile.trackId.replace(/-/g, ' '))} active` : ''}`}
        subtitle="Career paths from hobbyist to pro"
        onPress={() => nav('/tracks')}
        playLabel="Open tracks"
      />
      <ListRow
        thumb={{ kind: 'icon', icon: <Piano /> }}
        title="Instruments"
        subtitle="Tuner, chords, piano, drone & Keys course"
        onPress={() => nav('/instruments')}
        playLabel="Open instruments"
      />
    </div>
  )

  return (
    <Screen>
      <header className="flex h-14 items-center gap-3">
        <button type="button" onClick={() => nav('/profile')} aria-label="Open profile" className="rounded-full lg:hidden"><Avatar name={profile.name || 'You'} size={48} /></button>
        <div className="min-w-0 flex-1">
          <p className="text-meta text-fg-2">{greetingFor()}</p>
          <p className="truncate text-body font-semibold">{profile.name || 'Singer'}</p>
        </div>
        <IconButton icon={<Settings />} aria-label="Settings" className="lg:hidden" onClick={() => nav('/settings')} />
      </header>

      <div className="lg:mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
        <div className="min-w-0">
          <Reveal className="mt-6 lg:mt-2">
            <p className="text-meta text-fg-2">{EYEBROWS[day % EYEBROWS.length]}</p>
            <h1 className="mt-2 text-display text-balance font-bold md:text-[44px] md:leading-[48px] lg:text-[52px] lg:leading-[56px]">
              {l1} <em className="text-accent italic">{accent}</em> {l2}
            </h1>
            <form className="mt-6 md:max-w-[520px]" onSubmit={(e) => { e.preventDefault(); goSearch() }}>
              <SearchBar value={q} onChange={setQ} placeholder="Search exercises, warm-ups" onPillClick={goSearch} />
            </form>
          </Reveal>

          <Reveal className="mt-8">{sessionCard}</Reveal>

          <Reveal className="mt-8"><NowPlayer /></Reveal>

          <Reveal className="mt-8 lg:hidden">{stats}</Reveal>

          {track && (
            <Reveal className="mt-8">
              <SectionHeader title="Your track" onSeeAll={() => nav('/tracks')} />
              <button type="button" onClick={() => nav(`/tracks/${track.id}`)} className="block w-full text-left">
                <Card className={cn('border border-transparent', CARD_HOVER)}>
                  <div className="flex items-center gap-3">
                    <span className="surface-2 inline-flex size-14 shrink-0 items-center justify-center rounded-sm text-fg-2">{trackIcon(track.icon)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body font-semibold">{track.title}</p>
                      <p className="truncate text-meta text-fg-2">{mp ? mp.milestone.title : track.tagline}</p>
                    </div>
                    {mp && <Badge tone="neutral">{`Step ${mp.index + 1}/${track.milestones.length}`}</Badge>}
                  </div>
                  {mp && (
                    <>
                      <ProgressBar className="mt-4" value={mp.progressPct / 100} label="Milestone progress" />
                      <ul className="mt-3 space-y-1">
                        {mp.milestone.goals.slice(0, 2).map((g) => (
                          <li key={g} className="truncate text-meta text-fg-2">- {g}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </Card>
              </button>
            </Reveal>
          )}

          {lessons.length > 0 && (
            <Reveal className="mt-8">
              <SectionHeader title="Recommended lessons" onSeeAll={() => nav('/learn')} />
              <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-3" itemClassName="min-w-0 [&>*]:!w-full">
                {lessons.slice(0, 6).map((l) => (
                  <MediaTile
                    key={l.id}
                    thumb={{ kind: 'art', node: <LessonArt module={l.module} seed={l.id} /> }}
                    title={l.title}
                    meta={`${l.minutes} min · Level ${l.level}`}
                    cta="Open"
                    onCta={() => nav(`/lesson/${l.id}`)}
                    onPress={() => nav(`/lesson/${l.id}`)}
                  />
                ))}
              </Stagger>
            </Reveal>
          )}
        </div>

        <aside className="mt-8 min-w-0 lg:sticky lg:top-8 lg:mt-2 lg:flex lg:flex-col lg:gap-8">
          <Reveal className="hidden lg:block">
            <SectionHeader title="This week" />
            {stats}
          </Reveal>
          <Reveal>
            <SectionHeader title="Studio" onSeeAll={() => nav('/studio')} />
            {studio}
          </Reveal>
          <Reveal className="mt-8 lg:mt-0">
            <SectionHeader title="Quick tools" onSeeAll={() => nav('/instruments')} />
            {tools}
          </Reveal>
          <Reveal className="mt-8 lg:hidden">
            <SectionHeader title="Explore" />
            {explore}
          </Reveal>
        </aside>
      </div>
    </Screen>
  )
}
