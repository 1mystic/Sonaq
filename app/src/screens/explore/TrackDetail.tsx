import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Check, Target } from 'lucide-react'
import { Badge, Button, Card, Chip, EmptyState, LangBadge, ListRow, Reveal, Screen, SectionHeader, Stagger, TopBar, useToast } from '@/ui'
import { allExercises, getTrack, languagePacks } from '@/content'
import { currentMilestone } from '@/engine'
import { SKILL_LABEL } from '@/engine/planner'
import { useProgress, useUser } from '@/store'
import { categoryIcon, iconByName, mins } from './icons'
import { cn } from '@/ui'

export default function TrackDetail() {
  const nav = useNavigate()
  const { id } = useParams()
  const { toast } = useToast()
  const track = id ? getTrack(id) : undefined
  const profile = useUser((s) => s.profile)
  const patch = useUser((s) => s.patch)
  const skills = useProgress((s) => s.skills)
  const startedAt = useProgress((s) => s.trackStartedAt)
  const [busy, setBusy] = useState(false)

  const isMine = !!track && profile.trackId === track.id
  const cur = useMemo(() => (track && isMine ? currentMilestone(track, skills, startedAt, Date.now()) : null), [track, isMine, skills, startedAt])
  const suggested = useMemo(() => {
    if (!track) return []
    return allExercises
      .map((e) => ({ e, n: e.skills.filter((s) => track.focusSkills.includes(s)).length, p: track.focusSkills.includes(e.skills[0]) ? 1 : 0 }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.p - a.p || b.n - a.n || a.e.level - b.e.level)
      .slice(0, 6)
      .map((x) => x.e)
  }, [track])

  if (!track) {
    return (
      <Screen>
        <TopBar title="Track" onBack={() => nav('/tracks')} />
        <EmptyState icon={<Target />} title="Track not found" action={<Button variant="surface" onClick={() => nav('/tracks')}>All tracks</Button>} />
      </Screen>
    )
  }

  const choose = async () => {
    setBusy(true)
    patch({ trackId: track.id })
    try {
      await useProgress.getState().regenerateToday()
      toast(`${track.title} is now your track`, 'ok')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <TopBar title={track.title} onBack={() => nav('/tracks')} />

      <Reveal><Card variant="hero" className="mt-4">
        <span className="surface-2 mb-4 inline-flex size-14 items-center justify-center rounded-md [&>svg]:size-6 [&>svg]:stroke-[1.75]">{iconByName(track.icon)}</span>
        <h2 className="text-title font-bold lg:text-display">{track.title}</h2>
        <p className="mt-1 text-body text-fg">{track.tagline}</p>
        <p className="mt-2 text-meta text-fg-2">{track.description}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {track.focusSkills.map((s) => <Badge key={s}>{SKILL_LABEL[s]}</Badge>)}
        </div>
        <div className="mt-5">
          {isMine ? (
            <Badge tone="ok" className="h-8 gap-1.5 px-3 text-meta"><Check className="size-4" aria-hidden />Your current track</Badge>
          ) : (
            <Button full size="lg" className="lg:max-w-[320px]" loading={busy} onClick={() => void choose()}>Make this my track</Button>
          )}
        </div>
      </Card></Reveal>

      <div className="lg:mt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
      <Reveal className="mt-8">
        <SectionHeader title="Roadmap" />
        <ol className="relative flex flex-col gap-4">
          {track.milestones.map((m, i) => {
            const active = cur?.index === i
            const done = cur ? i < cur.index : false
            return (
              <li key={m.id} className="relative flex gap-4">
                {i < track.milestones.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-8px)] w-0.5 bg-ink-700" aria-hidden />}
                <span
                  className={cn(
                    'relative z-[1] inline-flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-meta font-bold tabular-nums',
                    active ? 'bg-accent text-on-accent shadow-glow' : done ? 'bg-ok/15 text-ok' : 'surface-2 text-fg-2',
                  )}
                >
                  {done ? <Check className="size-4" aria-label="Done" /> : i + 1}
                </span>
                <div className={cn('surface-1 min-w-0 flex-1 rounded-xl p-4', active && 'border-line-strong')}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-body font-semibold">{m.title}</h3>
                    <span className="shrink-0 font-mono text-micro tabular-nums text-fg-2">{m.weeks} wk</span>
                  </div>
                  <p className="mt-1 text-meta text-fg-2">{m.description}</p>
                  {active && cur && <p className="mt-2 font-mono text-micro tabular-nums text-fg">Progress {Math.round(cur.progressPct)}%</p>}
                  <ul className="mt-3 flex flex-col gap-2">
                    {m.goals.map((g) => (
                      <li key={g} className="flex gap-2 text-meta text-fg-2">
                        <span className={cn('mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-xs', done ? 'bg-ok/15 text-ok' : 'surface-2')} aria-hidden>
                          {done && <Check className="size-3" />}
                        </span>
                        {g}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            )
          })}
        </ol>
      </Reveal>

      <aside className="min-w-0 lg:sticky lg:top-8">
      {track.realWorldTips.length > 0 && (
        <Reveal className="mt-8">
          <SectionHeader title="Real-world tips" />
          <ul className="flex flex-col gap-2">
            {track.realWorldTips.map((t, i) => (
              <li key={i} className="surface-1 rounded-lg p-4 text-meta text-fg-2">{t}</li>
            ))}
          </ul>
        </Reveal>
      )}

      {!!track.recommendedLanguages?.length && (
        <Reveal className="mt-8">
          <SectionHeader title="Recommended languages" />
          <div className="flex flex-wrap gap-2">
            {track.recommendedLanguages.map((c) => {
              const p = languagePacks.find((l) => l.code === c)
              return p ? <Chip key={c} onClick={() => nav(`/languages/${c}`)}><LangBadge code={p.code} size="sm" /> {p.name}</Chip> : null
            })}
          </div>
        </Reveal>
      )}

      <Reveal className="mt-8">
        <SectionHeader title="Suggested exercises" />
        <Stagger className="flex flex-col gap-2">
          {suggested.map((e) => (
            <div key={e.id}>
              <ListRow
                thumb={{ kind: 'icon', icon: categoryIcon(e.category) }}
                title={e.title}
                subtitle={`Level ${e.level} · ${mins(e.durationSec)} min · ${SKILL_LABEL[e.skills[0]]}`}
                onPress={() => nav(`/exercise/${e.id}`)}
                onPlay={() => nav(`/exercise/${e.id}`)}
                playLabel={`Start ${e.title}`}
              />
            </div>
          ))}
        </Stagger>
      </Reveal>
      </aside>
      </div>
    </Screen>
  )
}
