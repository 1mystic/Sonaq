import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, BookOpen, Flame, Gauge, Globe2, Heart, Layers, Mic, Music2, Piano, Play, Timer, Waves } from 'lucide-react'
import {
  Avatar, Card, Carousel, ConsoleButton, ListRow, MediaTile, ProgressBar, ProgressRing, Screen, SearchBar, SectionHeader, IconButton, Button, StatTile, Badge,
} from '@/ui'
import { useProgress, useUser } from '@/store'
import { allLessons, getTrack } from '@/content'
import { currentMilestone, recommendLessons, weeklyMinutes } from '@/engine'
import { cap, dayOfYear, greetingFor } from './core/format'
import { trackIcon } from './core/icons'

const HEADLINES: [string, string, string][] = [
  ['Train the voice', 'that', 'moves you'],
  ['Find your', 'sound', 'one day at a time'],
  ['Small steps,', 'bigger', 'voice'],
  ['Breathe in,', 'sing', 'it out'],
]
const EYEBROWS = ['Your voice . Your flow', 'Your music . Your flow', 'Your pace . Your practice']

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

  return (
    <Screen>
      <header className="flex h-14 items-center gap-3">
        <Avatar name={profile.name || 'You'} size={48} />
        <div className="min-w-0 flex-1">
          <p className="text-meta text-fg-2">{greetingFor()}</p>
          <p className="truncate text-body font-semibold">{profile.name || 'Singer'}</p>
        </div>
        <IconButton icon={<Bell />} aria-label="Tools" onClick={() => nav('/tools')} />
        <IconButton icon={<Heart />} aria-label="Practice library" onClick={() => nav('/practice')} />
      </header>

      <section className="mt-6">
        <p className="text-meta text-fg-2">{EYEBROWS[day % EYEBROWS.length]}</p>
        <h1 className="mt-2 text-display font-bold">
          {l1} <em className="text-accent italic">{accent}</em> {l2}
        </h1>
        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); goSearch() }}>
          <SearchBar value={q} onChange={setQ} placeholder="Search exercises, warm-ups" onPillClick={goSearch} />
        </form>
      </section>

      <section className="mt-8">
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
                  className={`h-1.5 flex-1 rounded-full ${session!.completed.includes(b.exerciseId) ? 'bg-white' : 'bg-white/20'}`}
                />
              ))}
            </div>
          )}
          <Button className="mt-5" variant="accent" size="lg" full icon={<Play />} disabled={!blocks.length} onClick={() => nav('/session')}>
            {ctaLabel}
          </Button>
        </Card>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <StatTile icon={<Flame />} value={streak} label={'day streak'} />
          <StatTile icon={<Timer />} value={week} label="min this week" />
        </div>
      </section>

      {track && (
        <section className="mt-8">
          <SectionHeader title="Your track" onSeeAll={() => nav('/tracks')} />
          <button type="button" onClick={() => nav(`/tracks/${track.id}`)} className="w-full text-left active:scale-[0.99]">
            <Card>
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
        </section>
      )}

      <section className="mt-8">
        <SectionHeader title="Quick tools" onSeeAll={() => nav('/tools')} />
        <div className="flex justify-between">
          <ConsoleButton icon={<Gauge />} label="Tuner" onClick={() => nav('/tools/tuner')} />
          <ConsoleButton icon={<Music2 />} label="Metronome" onClick={() => nav('/tools/metronome')} />
          <ConsoleButton icon={<Waves />} label="Range" onClick={() => nav('/tools/range')} />
          <ConsoleButton icon={<Mic />} label="Recorder" onClick={() => nav('/tools/recorder')} />
        </div>
      </section>

      {lessons.length > 0 && (
        <section className="mt-8">
          <SectionHeader title="Recommended lessons" onSeeAll={() => nav('/learn')} />
          <Carousel>
            {lessons.map((l) => (
              <MediaTile
                key={l.id}
                thumb={{ kind: 'gradient', icon: <BookOpen /> }}
                title={l.title}
                meta={`${l.minutes} min . Level ${l.level}`}
                cta="Open"
                onCta={() => nav(`/lesson/${l.id}`)}
                onPress={() => nav(`/lesson/${l.id}`)}
              />
            ))}
          </Carousel>
        </section>
      )}

      <section className="mt-8">
        <SectionHeader title="Explore" />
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
            title={`All tracks${profile.trackId ? ` . ${cap(profile.trackId.replace(/-/g, ' '))} active` : ''}`}
            subtitle="Career paths from hobbyist to pro"
            onPress={() => nav('/tracks')}
            playLabel="Open tracks"
          />
          <ListRow
            thumb={{ kind: 'icon', icon: <Piano /> }}
            title="Instruments"
            subtitle="Synth and keys lessons"
            meta="Soon"
            onPress={() => nav('/instruments')}
            playLabel="Open instruments"
          />
        </div>
      </section>
    </Screen>
  )
}
