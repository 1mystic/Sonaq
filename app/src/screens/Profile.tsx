import { useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, ChevronRight, Flame, History, Mic, Music2, Plug, Settings, Timer } from 'lucide-react'
import { Avatar, Badge, Card, ListRow, Reveal, Screen, StatTile, TopBar, cn } from '@/ui'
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

const CARD = 'surface-1 h-full rounded-xl p-5'
const QUICK = ['Theme', 'Practice', 'Audio', 'Data']

export default function Profile() {
  const nav = useNavigate()
  const profile = useUser((s) => s.profile)
  const history = useProgress((s) => s.history)
  const skills = useProgress((s) => s.skills)

  const streak = useMemo(() => useProgress.getState().streak(), [history])
  const week = useMemo(() => weeklyMinutes(history, Date.now()).total, [history])
  const pb = useMemo(() => personalBests(history), [history])
  const track = careerTracks.find((t) => t.id === profile.trackId)
  const recent = useMemo(() => history.slice(-5).reverse(), [history])
  const bestPitch = pb.bestInTunePct !== undefined ? `${Math.round(pb.bestInTunePct)}%` : '-'
  const since = profile.createdAt ? new Date(profile.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : null

  return (
    <Screen>
      <TopBar title="Profile" />

      <div className="mt-2 grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6">
        {/* Identity hero: avatar + name on the left, stats on the right (lg), stacked below on phones and tablets */}
        <Reveal className="md:col-span-2">
          <Card padded={false} className="grid gap-5 rounded-xl p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-center lg:gap-8 lg:p-6">
            <div className="flex min-w-0 items-center gap-4 lg:gap-5">
              <div className="relative flex size-20 shrink-0 items-center justify-center">
                <span className="absolute inset-0 rounded-full border border-line opacity-50" />
                <span className="absolute inset-1.5 rounded-full border border-line-strong" />
                <Avatar name={profile.name || 'You'} size={64} className="relative" />
              </div>
              <div className="min-w-0">
                <h2 className="text-title truncate font-bold">{profile.name || 'Singer'}</h2>
                <p className="text-meta text-fg-2 mt-0.5">
                  {profile.voiceType !== 'unknown' ? `${cap(profile.voiceType)} (estimate)` : 'Voice type not measured yet'}
                  {since ? ` · Member since ${since}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {track && <Badge tone="accent">{track.title}</Badge>}
                  {profile.range && <Badge>{profile.range.low} - {profile.range.high}</Badge>}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <StatTile icon={<Flame />} value={streak.current} label="day streak" />
              <StatTile icon={<Music2 />} value={history.length} label="exercises" />
              <StatTile icon={<Timer />} value={week} label="min / week" />
            </div>
          </Card>
        </Reveal>

        <Reveal className="md:col-start-1 md:row-start-4"><AccountCard /></Reveal>

        <Reveal className="md:col-start-2 md:row-start-2">
          <div className={CARD}>
            <h2 className="text-section mb-4 font-semibold">Personal bests</h2>
            <div className="grid grid-cols-3 gap-3">
              <StatTile value={pb.lowest ?? profile.range?.low ?? '-'} label="lowest note" />
              <StatTile value={pb.highest ?? profile.range?.high ?? '-'} label="highest note" />
              <StatTile value={bestPitch} label="best in tune" />
            </div>
          </div>
        </Reveal>

        <Reveal className="md:col-start-1 md:row-span-2 md:row-start-2">
          <div className={CARD}>
            <h2 className="text-section mb-4 font-semibold">Skills</h2>
            {skills.length === 0 ? (
              <p className="text-meta text-fg-2">Finish setup and your first session to see your skills grow.</p>
            ) : (
              <div className="flex flex-col gap-5">
                {SKILL_GROUPS.map((g) => {
                  const rows = g.skills.map((k) => skills.find((s) => s.skill === k)).filter((s): s is NonNullable<typeof s> => !!s)
                  if (!rows.length) return null
                  return (
                    <div key={g.id}>
                      <h3 className="text-meta text-fg-2 mb-3 font-semibold">{g.title}</h3>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-8">
                        {rows.map((s) => <SkillBar key={s.skill} skill={s.skill} value={s.mastery} />)}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </Reveal>

        <Reveal className="md:col-start-2 md:row-start-3">
          <div className={CARD}>
            <h2 className="text-section mb-4 font-semibold">Recent practice</h2>
            {recent.length === 0 ? (
              <p className="text-meta text-fg-2 flex items-center gap-2"><History className="size-4" aria-hidden /> Your last exercises will show up here.</p>
            ) : (
              <div className="flex flex-col gap-2">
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
              </div>
            )}
          </div>
        </Reveal>

        <Reveal className="md:col-start-2 md:row-start-4">
          <div className={CARD}>
            <h2 className="text-section mb-4 font-semibold">Voice Map</h2>
            <Row icon={<Activity />} title="Voice Map" value="Your range and dynamics" onClick={() => nav('/voice-map')} />
            <h2 className="text-section mb-4 mt-6 font-semibold">Connected services</h2>
            <Row icon={<Plug />} title="Connectors" value="YouTube Music streaming" onClick={() => nav('/connectors')} />
            <h2 className="text-section mb-4 mt-6 font-semibold">Settings</h2>
            <Row icon={<Settings />} title="Settings" value="Preferences and data" onClick={() => nav('/settings')} />
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button key={q} type="button" onClick={() => nav('/settings')} className="surface-2 interactive text-meta h-11 rounded-md px-4 font-medium">{q}</button>
              ))}
            </div>
          </div>
        </Reveal>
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
