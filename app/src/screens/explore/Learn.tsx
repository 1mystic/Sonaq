import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Play } from 'lucide-react'
import { Card, ProgressBar, Screen, SectionHeader } from '@/ui'
import { allLessons, lessonModules } from '@/content'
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
      <header className="pt-4">
        <h1 className="text-title font-bold">Learn</h1>
        <p className="mt-1 text-meta text-fg-2">Short lessons on how your voice, ear and rhythm work.</p>
      </header>

      {next && (
        <section className="mt-8">
          <SectionHeader title="Continue learning" />
          <button type="button" onClick={() => nav(`/lesson/${next.id}`)} className="block w-full text-left active:scale-[0.99]">
            <Card variant="hero">
              <p className="text-meta text-fg-2">{lessonModules.find((m) => m.id === next.module)?.title}</p>
              <h3 className="mt-1 text-title font-bold">{next.title}</h3>
              <p className="mt-1 text-meta text-fg-2">{next.summary}</p>
              <div className="mt-4 flex items-center gap-3 text-meta text-fg-2">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-white text-on-light"><Play className="size-4 fill-current" aria-hidden /></span>
                <span className="font-mono tabular-nums">{next.minutes} min</span>
                <span>Level {next.level}</span>
              </div>
            </Card>
          </button>
        </section>
      )}

      <section className="mt-8">
        <SectionHeader title="Modules" />
        <ul className="grid grid-cols-2 gap-3">
          {lessonModules.map((m) => {
            const ls = allLessons.filter((l) => l.module === m.id)
            const c = ls.filter((l) => done.includes(l.id)).length
            return (
              <li key={m.id}>
                <button type="button" onClick={() => nav(`/learn/${m.id}`)} className="surface-1 flex h-full min-h-[176px] w-full flex-col rounded-xl p-4 text-left active:scale-[0.97]">
                  <span className="surface-2 mb-4 inline-flex size-12 items-center justify-center rounded-md text-fg [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{iconByName(m.icon)}</span>
                  <span className="text-body font-semibold">{m.title}</span>
                  <span className="mt-1 line-clamp-2 flex-1 text-meta text-fg-2">{m.blurb}</span>
                  <span className="mb-2 mt-4 font-mono text-micro tabular-nums text-fg-2">{c}/{ls.length} lessons</span>
                  <ProgressBar value={ls.length ? c / ls.length : 0} label={`${m.title} progress`} />
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </Screen>
  )
}
