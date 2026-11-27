import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Globe2, Play } from 'lucide-react'
import { Card, LangBadge, ProgressBar, Reveal, PageHeader, Screen, SectionHeader, Stagger } from '@/ui'
import { allLessons, languagePacks, lessonModules } from '@/content'
import { CARD_HOVER } from '../core/fx'
import { cn } from '@/ui'
import { iconByName } from './icons'
import { useLearn } from './learnStore'

export default function Learn() {
  const nav = useNavigate()
  const done = useLearn((s) => s.completedLessons)

  const next = useMemo(() => {
    for (const m of lessonModules) {
      const l = allLessons.filter((x) => x.module === m.id).sort((a, b) => a.order - b.order).find((x) => !done.includes(x.id))
      if (l) return l
    }
    return null
  }, [done])

  return (
    <Screen>
      <PageHeader title="Learn" subtitle="Short lessons on how your voice, ear and rhythm work." />

      {next && (
        <Reveal className="mt-8">
          <SectionHeader title="Continue learning" />
          <button type="button" onClick={() => nav(`/lesson/${next.id}`)} className="block w-full text-left">
            <Card variant="hero" className={cn('border border-transparent', CARD_HOVER)}>
              <p className="text-meta text-fg-2">{lessonModules.find((m) => m.id === next.module)?.title}</p>
              <h3 className="mt-1 text-title font-bold">{next.title}</h3>
              <p className="mt-1 text-meta text-fg-2">{next.summary}</p>
              <div className="mt-4 flex items-center gap-3 text-meta text-fg-2">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-accent text-on-accent"><Play className="size-4 fill-current" aria-hidden /></span>
                <span className="font-mono tabular-nums">{next.minutes} min</span>
                <span>Level {next.level}</span>
              </div>
            </Card>
          </button>
        </Reveal>
      )}

      <Reveal className="mt-8">
        <SectionHeader title="Modules" />
        <Stagger className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3" itemClassName="h-full">
          {lessonModules.map((m) => {
            const ls = allLessons.filter((l) => l.module === m.id)
            const c = ls.filter((l) => done.includes(l.id)).length
            return (
              <div key={m.id} className="h-full">
                <button type="button" onClick={() => nav(`/learn/${m.id}`)} className={cn('surface-1 flex h-full min-h-[176px] w-full flex-col rounded-xl border border-transparent p-4 text-left', CARD_HOVER)}>
                  <span className="surface-2 mb-4 inline-flex size-12 items-center justify-center rounded-md text-fg [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{iconByName(m.icon)}</span>
                  <span className="text-body font-semibold">{m.title}</span>
                  <span className="mt-1 line-clamp-2 flex-1 text-meta text-fg-2">{m.blurb}</span>
                  <span className="mb-2 mt-4 font-mono text-micro tabular-nums text-fg-2">{c}/{ls.length} lessons</span>
                  <ProgressBar value={ls.length ? c / ls.length : 0} label={`${m.title} progress`} />
                </button>
              </div>
            )
          })}
        </Stagger>
      </Reveal>

      <Reveal className="mt-8">
        <SectionHeader title="World Voice" />
        <button type="button" onClick={() => nav('/languages')} className={cn('surface-1 flex w-full flex-col gap-4 rounded-xl border border-transparent p-5 text-left sm:flex-row sm:items-center sm:gap-6', CARD_HOVER)}>
          <span className="bg-accent inline-flex size-14 shrink-0 items-center justify-center rounded-2xl shadow-glow" aria-hidden><Globe2 className="size-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-body font-semibold">Sing beyond your mother tongue</span>
            <span className="mt-1 block text-meta text-fg-2">{languagePacks.length} language packs with pure vowels, rolled r's, tones and aspirated consonants. Each one widens your articulation and carries over to every song.</span>
            <span className="mt-3 flex flex-wrap gap-1.5" aria-hidden>
              {languagePacks.slice(0, 8).map((l) => <LangBadge key={l.code} code={l.code} size="sm" />)}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-meta font-semibold text-fg-2">Explore languages<ChevronRight className="size-4" aria-hidden /></span>
        </button>
      </Reveal>
    </Screen>
  )
}
