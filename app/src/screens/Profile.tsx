import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AudioWaveform, ChevronRight, Clock, Flame, Globe2, History, Layers, Mic, Music2, RotateCcw, Smartphone, Timer, Trash2, Type, Waves,
} from 'lucide-react'
import {
  Avatar, Badge, Button, Card, Chip, EmptyState, LangBadge, ListRow, Reveal, Screen, SectionHeader, SegmentedControl, Sheet, Stagger, StatTile, ToggleSwitch, TopBar, cn, useToast,
} from '@/ui'
import { useProgress, useSettings, useUser } from '@/store'
import { careerTracks, getExercise, languagePacks } from '@/content'
import { SKILL_LABEL, personalBests, weeklyMinutes } from '@/engine'
import type { LangCode, Skill, TrackId } from '@/types'
import { SKILL_GROUPS, cap } from './core/format'
import { trackIcon } from './core/icons'
import { CARD_HOVER } from './core/fx'

type SheetId = 'labels' | 'timbre' | 'minutes' | 'track' | 'languages' | 'latency' | 'reset' | null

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
  const { toast } = useToast()
  const profile = useUser((s) => s.profile)
  const patch = useUser((s) => s.patch)
  const history = useProgress((s) => s.history)
  const skills = useProgress((s) => s.skills)
  const settings = useSettings()
  const [sheet, setSheet] = useState<SheetId>(null)
  const close = () => setSheet(null)

  const streak = useMemo(() => useProgress.getState().streak(), [history])
  const week = useMemo(() => weeklyMinutes(history, Date.now()).total, [history])
  const pb = useMemo(() => personalBests(history), [history])
  const track = careerTracks.find((t) => t.id === profile.trackId)
  const recent = useMemo(() => history.slice(-10).reverse(), [history])
  const bestPitch = pb.bestInTunePct !== undefined ? `${Math.round(pb.bestInTunePct)}%` : '-'

  const toggleLang = (c: LangCode) =>
    patch({ languages: profile.languages.includes(c) ? profile.languages.filter((x) => x !== c) : [...profile.languages, c] })

  const doReset = () => {
    useProgress.getState().resetProgress()
    useUser.getState().reset()
    close()
    toast('Progress reset', 'ok')
    nav('/onboarding', { replace: true })
  }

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
            <SectionHeader title="Settings" />
            <div className="surface-1 mb-3 flex flex-col gap-3 rounded-lg p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-body font-semibold">Theme</span>
              </div>
              <SegmentedControl
                aria-label="Theme"
                value={settings.theme}
                onChange={(v) => settings.set({ theme: v })}
                options={[{ value: 'system', label: 'System' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Row icon={<Type />} title="Pitch labels" value={cap(settings.pitchLabels)} onClick={() => setSheet('labels')} />
              <Row icon={<Waves />} title="Reference sound" value={cap(settings.referenceTimbre)} onClick={() => setSheet('timbre')} />
              <Row icon={<Clock />} title="Daily practice" value={`${profile.dailyMinutes} min`} onClick={() => setSheet('minutes')} />
              <Row icon={<Layers />} title="Career track" value={track?.title} onClick={() => setSheet('track')} />
              <Row icon={<Globe2 />} title="Languages" value={`${profile.languages.length} selected`} onClick={() => setSheet('languages')} />
              <Row icon={<Smartphone />} title="Haptics" value={settings.haptics ? 'On' : 'Off'} onClick={() => settings.set({ haptics: !settings.haptics })} />
              <Row icon={<AudioWaveform />} title="Latency offset" value={`${settings.latencyOffsetMs} ms`} onClick={() => setSheet('latency')} />
              <Row icon={<Mic />} title="Re-test my range" onClick={() => nav('/onboarding?step=range')} />
              <Row icon={<Trash2 />} title="Reset progress" onClick={() => setSheet('reset')} />
            </div>
          </Reveal>
        </div>
      </div>

      <Sheet open={sheet === 'labels'} onClose={close} title="Pitch labels">
        <SegmentedControl
          aria-label="Pitch labels"
          value={settings.pitchLabels}
          onChange={(v) => settings.set({ pitchLabels: v })}
          options={[{ value: 'note', label: 'Note' }, { value: 'sargam', label: 'Sargam' }, { value: 'solfege', label: 'Solfege' }]}
        />
        <p className="mt-3 text-meta text-fg-2">Choose how notes are named across the app: C D E, Sa Re Ga, or Do Re Mi.</p>
      </Sheet>

      <Sheet open={sheet === 'timbre'} onClose={close} title="Reference sound">
        <SegmentedControl
          aria-label="Reference sound"
          value={settings.referenceTimbre}
          onChange={(v) => settings.set({ referenceTimbre: v })}
          options={[{ value: 'piano', label: 'Piano' }, { value: 'voice', label: 'Voice' }, { value: 'sine', label: 'Sine' }]}
        />
        <p className="mt-3 text-meta text-fg-2">The tone used when the app plays a note for you to match.</p>
      </Sheet>

      <Sheet open={sheet === 'minutes'} onClose={close} title="Daily practice">
        <SegmentedControl
          aria-label="Daily minutes"
          value={String(profile.dailyMinutes) as '10' | '20' | '30' | '45'}
          onChange={(v) => { patch({ dailyMinutes: Number(v) as 10 | 20 | 30 | 45 }); void useProgress.getState().regenerateToday() }}
          options={(['10', '20', '30', '45'] as const).map((m) => ({ value: m, label: `${m}m` }))}
        />
        <p className="mt-3 text-meta text-fg-2">Your plan is rebuilt to fit this time.</p>
      </Sheet>

      <Sheet open={sheet === 'track'} onClose={close} title="Career track">
        <div className="flex flex-col gap-2">
          {careerTracks.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => { patch({ trackId: t.id as TrackId }); void useProgress.getState().regenerateToday(); close() }}
              className={`surface-2 flex items-center gap-3 rounded-lg p-3 text-left ${t.id === profile.trackId ? 'border-line-strong' : ''}`}
            >
              <span className="inline-flex size-10 items-center justify-center text-fg-2">{trackIcon(t.icon, 22)}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{t.title}</span>
                <span className="block truncate text-meta text-fg-2">{t.tagline}</span>
              </span>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'languages'} onClose={close} title="Languages to explore">
        <div className="flex flex-wrap gap-2">
          {languagePacks.map((l) => (
            <Chip key={l.code} selected={profile.languages.includes(l.code)} onClick={() => toggleLang(l.code)}>
              <LangBadge code={l.code} size="sm" /> {l.name}
            </Chip>
          ))}
        </div>
        <Button className="mt-6" full variant="surface" onClick={() => { void useProgress.getState().regenerateToday(); close() }}>Done</Button>
      </Sheet>

      <Sheet open={sheet === 'latency'} onClose={close} title="Latency offset">
        <div className="flex items-center justify-between">
          <span className="text-meta text-fg-2">Shifts tap timing to match your device</span>
          <span className="font-mono text-body tabular-nums">{settings.latencyOffsetMs} ms</span>
        </div>
        <input
          type="range" min={-200} max={200} step={5} value={settings.latencyOffsetMs}
          aria-label="Latency offset in milliseconds"
          onChange={(e) => settings.set({ latencyOffsetMs: Number(e.target.value) })}
          className="mt-4 h-11 w-full accent-[var(--color-flare)]"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-meta text-fg-2">Haptics</span>
          <ToggleSwitch checked={settings.haptics} onChange={(v) => settings.set({ haptics: v })} label="Haptics" />
        </div>
        <Button className="mt-4" full variant="ghost" icon={<RotateCcw />} onClick={() => settings.set({ latencyOffsetMs: 0 })}>Reset to 0</Button>
      </Sheet>

      <Sheet open={sheet === 'reset'} onClose={close} title="Reset progress?">
        <p className="text-body text-fg-2">This clears your history, skills and profile on this device, and restarts setup. It cannot be undone.</p>
        <div className="mt-6 flex flex-col gap-3">
          <Button full variant="white" onClick={doReset}>Yes, reset everything</Button>
          <Button full variant="surface" onClick={close}>Cancel</Button>
        </div>
      </Sheet>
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
