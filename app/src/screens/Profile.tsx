import { useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AudioWaveform, ChevronRight, Flame, History, Mic, Music2, Settings, Timer } from 'lucide-react'
import { Avatar, Badge, Card, EmptyState, ListRow, Reveal, Screen, SectionHeader, Stagger, StatTile, TopBar, cn } from '@/ui'
import { useProgress, useUser } from '@/store'
import { AccountCard } from '@/screens/auth/AccountCard'
import { careerTracks, getExercise } from '@/content'
import { SKILL_LABEL, personalBests, weeklyMinutes } from '@/engine'
import type { Skill } from '@/types'
import { SKILL_GROUPS, cap } from './core/format'
import { CARD_HOVER } from './core/fx'

function Row({ icon, title, value, onClick }: { icon: ReactNode; title: string; value?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn('surface-1 flex min-h-14 w-full items-center gap-3 rounded-lg border border-transparent p-3 text-left', CARD_HOVER)}>
      <span className="surface-2 inline-flex size-10 shrink-0 items-center justify-center rounded-sm text-fg-2 [&>svg]:size-5">{icon}</span>
      <span className="flex-1 text-body font-semibold">{title}</span>
      {value && <span className="max-w-[40%] truncate text-meta text-fg-2">{value}</span>}
      <ChevronRight className="size-5 shrink-0 text-fg-3" aria-hidden />
    </button>
  )
}

export default function Profile() {
  const nav = useNavigate()
  const profile = useUser((s) => s.profile)
  const history = useProgress((s) => s.history)
  const skills = useProgress((s) => s.skills)

  const streak = useMemo(() => useProgress.getState().streak(), [history])
  const week = useMemo(() => weeklyMinutes(history, Date.now()).total, [history])
  const pb = useMemo(() => personalBests(history), [history])
  const track = careerTracks.find((t) => t.id === profile.trackId)
  const recent = useMemo(() => history.slice(-10).reverse(), [history])
  const bestPitch = pb.bestInTunePct !== undefined ? `${Math.round(pb.bestInTunePct)}%` : '-'

  return (
    <Screen>
      <TopBar title="Profile" />

      <div className="lg:mt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div className="min-w-0">
          <Reveal className="mt-4 flex flex-col items-center">
            <div className="relative flex size-40 items-center justify-center" aria-hidden={false}>
              <span className="absolute inset-0 rounded-full border border-line opacity-40" />
              <span className="absolute inset-4 rounded-full border border-line opacity-70" />
              <span className="absolute inset-8 rounded-full border border-line-strong" />
              <Avatar name={profile.name || 'You'} size={64} className="relative" />
            </div>
            <Card className="-mt-2 w-full rounded-xl p-5 text-center">
              <h1 className="text-title font-bold">{profile.name || 'Singer'}</h1>
              <p className="mt-1 text-meta text-fg-2">
                {profile.voiceType !== 'unknown' ? `${cap(profile.voiceType)} (estimate)` : 'Voice type not measured yet'}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {track && <Badge tone="accent">{track.title}</Badge>}
                {profile.range && <Badge>{profile.range.low} - {profile.range.high}</Badge>}
              </div>
            </Card>
          </Reveal>

          <Stagger className="mt-8 grid grid-cols-3 gap-3" itemClassName="h-full [&>*]:h-full">
            <StatTile icon={<Flame />} value={streak.current} label="day streak" />
            <StatTile icon={<Music2 />} value={history.length} label="exercises" />
            <StatTile icon={<Timer />} value={week} label="min / week" />
          </Stagger>

          <Reveal className="mt-8"><AccountCard /></Reveal>

          <Reveal className="mt-8">
            <SectionHeader title="Skills" />
            {skills.length === 0 ? (
              <EmptyState icon={<AudioWaveform />} title="No skills yet" body="Finish setup and your first session to see your skills grow." />
            ) : (
              <div className="flex flex-col gap-6">
                {SKILL_GROUPS.map((g) => {
                  const rows = g.skills.map((k) => skills.find((s) => s.skill === k)).filter((s): s is NonNullable<typeof s> => !!s)
                  if (!rows.length) return null
                  return (
                    <div key={g.id}>
                      <h3 className="mb-3 text-meta font-semibold text-fg-2">{g.title}</h3>
                      <div className="surface-1 grid grid-cols-1 gap-4 rounded-xl p-4 md:grid-cols-2 md:gap-x-8">
                        {rows.map((s) => <SkillBar key={s.skill} skill={s.skill} value={s.mastery} />)}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Reveal>
        </div>

        <div className="min-w-0">
          <Reveal className="mt-8 lg:mt-4">
            <SectionHeader title="Personal bests" />
            <div className="grid grid-cols-3 gap-3">
              <StatTile value={pb.lowest ?? profile.range?.low ?? '-'} label="lowest note" />
              <StatTile value={pb.highest ?? profile.range?.high ?? '-'} label="highest note" />
              <StatTile value={bestPitch} label="best in tune" />
            </div>
          </Reveal>

          <Reveal className="mt-8">
            <SectionHeader title="Recent practice" />
            {recent.length === 0 ? (
              <EmptyState icon={<History />} title="Nothing yet" body="Your last 10 exercises will show up here." />
            ) : (
              <Stagger className="flex flex-col gap-2">
                {recent.map((r, i) => {
                  const ex = getExercise(r.exerciseId)
                  return (
                    <ListRow
                      key={`${r.at}-${i}`}
                      thumb={{ kind: 'icon', icon: <Mic /> }}
                      title={ex?.title ?? r.exerciseId}
                      subtitle={new Date(r.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      meta={String(Math.round(r.score))}
                      trailing={<span className="size-1" aria-hidden />}
                    />
                  )
                })}
              </Stagger>
            )}
          </Reveal>

          <Reveal className="mt-8">
            <Row icon={<Settings />} title="Settings" value="Theme, practice, audio, data" onClick={() => nav('/settings')} />
          </Reveal>
        </div>
      </div>

    </Screen>
  )
}

function SkillBar({ skill, value }: { skill: Skill; value: number }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-meta">{cap(SKILL_LABEL[skill])}</span>
        <span className="font-mono text-meta tabular-nums text-fg-2">{Math.round(pct)}</span>
      </div>
      <div role="progressbar" aria-label={SKILL_LABEL[skill]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-2 w-full rounded-full bg-ink-700">
        <div className="bg-accent h-full rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
