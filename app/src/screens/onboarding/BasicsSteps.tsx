import { useMemo } from 'react'
import { motion } from 'motion/react'
import { Briefcase, Check, Ear, Heart, Mic2, Music, PartyPopper, Timer, TrendingUp, Users, Wand2, Waves } from 'lucide-react'
import { LogoMark } from '@/brand'
import { Card, Chip, LangBadge, SegmentedControl } from '@/ui'
import { careerTracks, languagePacks } from '@/content'
import type { Goal, TrackId } from '@/types'
import { trackIcon } from '../core/icons'
import { ContinueButton, StepShell, type StepProps } from './shared'

/* (a) Welcome */
export function WelcomeStep({ next }: StepProps) {
  const bullets = [
    [<Wand2 key="a" />, 'A plan that adapts to your voice every day'],
    [<Mic2 key="b" />, 'Live pitch feedback you can see as you sing'],
    [<Heart key="c" />, 'Gentle, evidence-based training for every level'],
  ] as const
  return (
    <div className="flex min-h-[calc(100dvh-120px)] flex-col justify-between">
      <div className="pt-6">
        <LogoMark size={56} className="mb-4" />
        <p className="text-meta text-fg-2">Welcome to Sonaq</p>
        <h1 className="mt-2 text-display font-bold">
          Find your <em className="text-accent italic">voice.</em>
        </h1>
        <p className="mt-4 text-body text-fg-2">Five minutes of setup, then a daily practice built around you.</p>
        <ul className="mt-8 flex flex-col gap-2">
          {bullets.map(([icon, text], i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08, duration: 0.3 }}
              className="surface-1 flex items-center gap-3 rounded-lg p-3"
            >
              <span className="surface-2 inline-flex size-10 items-center justify-center rounded-sm text-fg-2 [&>svg]:size-5">{icon}</span>
              <span className="text-body">{text}</span>
            </motion.li>
          ))}
        </ul>
      </div>
      <div className="mt-8"><ContinueButton onClick={next}>Get started</ContinueButton></div>
    </div>
  )
}

/* (b) Name */
export function NameStep({ draft, update, next }: StepProps) {
  return (
    <StepShell
      title="What should we call you?"
      subtitle="Just a first name or nickname."
      footer={<ContinueButton onClick={next} disabled={!draft.name.trim()} />}
    >
      <div className="surface-1 flex h-14 items-center rounded-full px-5">
        <input
          autoFocus
          value={draft.name}
          onChange={(e) => update({ name: e.target.value.slice(0, 24) })}
          onKeyDown={(e) => e.key === 'Enter' && draft.name.trim() && next()}
          placeholder="Your name"
          aria-label="Your name"
          className="h-full w-full bg-transparent text-body text-fg placeholder:text-fg-3 focus:outline-none"
        />
      </div>
    </StepShell>
  )
}

/* (c) Goals */
const GOALS: { id: Goal; label: string; sub?: string; icon: React.ReactNode }[] = [
  { id: 'sing-better', label: 'Sing better', icon: <Music /> },
  { id: 'fix-pitch', label: 'Fix my pitch', icon: <Ear /> },
  { id: 'extend-range', label: 'Extend my range', icon: <TrendingUp /> },
  { id: 'speak-better', label: 'Speak better', icon: <Mic2 /> },
  { id: 'career', label: 'Build a career', icon: <Briefcase /> },
  { id: 'fun', label: 'Just for fun', icon: <PartyPopper /> },
  { id: 'choir', label: 'Sing in a choir', icon: <Users /> },
  { id: 'rhythm', label: 'Improve rhythm', icon: <Timer /> },
  { id: 'professional-voice', label: 'Professional voice', sub: 'Leadership, tech, corporate', icon: <Briefcase /> },
]
const GOAL_TRACK: [Goal, TrackId][] = [['fix-pitch', 'tone-deaf-starter'], ['choir', 'choir'], ['speak-better', 'podcast-presenter'], ['professional-voice', 'executive-presence'], ['fun', 'hobbyist']]

export function GoalsStep({ draft, update, next }: StepProps) {
  const toggle = (g: Goal) => update({ goals: draft.goals.includes(g) ? draft.goals.filter((x) => x !== g) : [...draft.goals, g] })
  const go = () => {
    if (!draft.trackTouched) {
      const hit = GOAL_TRACK.find(([g]) => draft.goals.includes(g))
      if (hit) update({ trackId: hit[1] })
    }
    next()
  }
  return (
    <StepShell title="What brings you here?" subtitle="Pick everything that fits." footer={<ContinueButton onClick={go} disabled={!draft.goals.length} />}>
      <div className="flex flex-wrap gap-2">
        {GOALS.map((g) => (
          <Chip key={g.id} icon={g.icon} selected={draft.goals.includes(g.id)} onClick={() => toggle(g.id)}>
            {g.label}
            {g.sub && <span className="block text-meta font-normal text-fg-3">{g.sub}</span>}
          </Chip>
        ))}
      </div>
    </StepShell>
  )
}

/* (d) Track */
export function TrackStep({ draft, update, next }: StepProps) {
  return (
    <StepShell
      title="Choose your track"
      subtitle="Your plan leans toward this path. You can change it any time."
      footer={<ContinueButton onClick={next} />}
    >
      <div className="flex flex-col gap-2">
        {careerTracks.map((t) => {
          const sel = t.id === draft.trackId
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={sel}
              onClick={() => update({ trackId: t.id, trackTouched: true })}
              className={`surface-1 flex items-center gap-3 rounded-lg p-3 text-left transition active:scale-[0.99] ${sel ? 'border-line-strong ring-1 ring-line-strong' : ''}`}
            >
              <span className={`inline-flex size-12 shrink-0 items-center justify-center rounded-sm ${sel ? 'bg-accent text-on-accent shadow-glow' : 'surface-2 text-fg-2'}`}>{trackIcon(t.icon)}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{t.title}</span>
                <span className="block text-meta text-fg-2">{t.tagline}</span>
              </span>
              {sel && <Check className="size-5 shrink-0" aria-hidden />}
            </button>
          )
        })}
      </div>
    </StepShell>
  )
}

/* (e) Experience, minutes, languages */
export function ExperienceStep({ draft, update, next }: StepProps) {
  const exp = useMemo(() => [
    { value: 'new' as const, label: 'New' }, { value: 'some' as const, label: 'Some' }, { value: 'trained' as const, label: 'Trained' },
  ], [])
  return (
    <StepShell title="Tell us about you" footer={<ContinueButton onClick={next} />}>
      <h2 className="mb-3 text-section font-semibold">Singing experience</h2>
      <SegmentedControl aria-label="Experience" options={exp} value={draft.experience} onChange={(v) => update({ experience: v })} />
      <h2 className="mb-3 mt-8 text-section font-semibold">Daily practice</h2>
      <SegmentedControl
        aria-label="Daily minutes"
        value={String(draft.dailyMinutes) as '10' | '20' | '30' | '45'}
        onChange={(v) => update({ dailyMinutes: Number(v) as 10 | 20 | 30 | 45 })}
        options={(['10', '20', '30', '45'] as const).map((m) => ({ value: m, label: `${m}m` }))}
      />
      <h2 className="mb-1 mt-8 text-section font-semibold">Languages to explore</h2>
      <p className="mb-3 text-meta text-fg-2">Optional. New sounds are great vocal training.</p>
      <div className="flex flex-wrap gap-2">
        {languagePacks.map((l) => (
          <Chip
            key={l.code}
            selected={draft.languages.includes(l.code)}
            onClick={() => update({ languages: draft.languages.includes(l.code) ? draft.languages.filter((c) => c !== l.code) : [...draft.languages, l.code] })}
          >
            <LangBadge code={l.code} size="sm" /> {l.name}
          </Chip>
        ))}
      </div>
    </StepShell>
  )
}

/* (f) Tone deaf worry */
export function ToneDeafStep({ draft, update, next }: StepProps) {
  const opts = [
    { v: 'yes' as const, label: 'Yes, I worry about it' },
    { v: 'not-sure' as const, label: 'Not sure' },
    { v: 'no' as const, label: 'No, not really' },
  ]
  return (
    <StepShell title="Do you worry you're tone deaf?" footer={<ContinueButton onClick={next} disabled={!draft.toneDeafAnswer} />}>
      <div className="flex flex-col gap-2">
        {opts.map((o) => {
          const sel = draft.toneDeafAnswer === o.v
          return (
            <button
              key={o.v}
              type="button"
              aria-pressed={sel}
              onClick={() => update({ toneDeafAnswer: o.v, toneDeafConcern: o.v !== 'no' })}
              className={`surface-1 flex h-14 items-center justify-between rounded-lg px-4 text-left text-body font-semibold ${sel ? 'border-line-strong ring-1 ring-line-strong' : ''}`}
            >
              {o.label}{sel && <Check className="size-5" aria-hidden />}
            </button>
          )
        })}
      </div>
      <Card className="mt-6">
        <p className="flex items-start gap-3 text-meta text-fg-2">
          <Waves className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>
            True tone deafness (amusia) affects only about 1.5% of people. Most people who struggle to match pitch can train it, usually by
            connecting what they hear to what they sing. We will lean on visual feedback to help.
          </span>
        </p>
      </Card>
      {draft.toneDeafAnswer && draft.toneDeafAnswer !== 'no' && (
        <p className="mt-3 text-meta text-fg-2">We will add extra listening and matching practice to your plan.</p>
      )}
    </StepShell>
  )
}

