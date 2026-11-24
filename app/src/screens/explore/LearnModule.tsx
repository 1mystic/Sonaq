import { useNavigate, useParams } from 'react-router-dom'
import { Check, BookOpen } from 'lucide-react'
import { EmptyState, ListRow, ProgressBar, Reveal, Screen, Stagger, TopBar } from '@/ui'
import { allLessons, lessonModules } from '@/content'
import { iconByName } from './icons'
import { useLearn } from './learnStore'

export default function LearnModule() {
  const nav = useNavigate()
  const { moduleId } = useParams()
  const done = useLearn((s) => s.completedLessons)
  const mod = lessonModules.find((m) => m.id === moduleId)
  const lessons = allLessons.filter((l) => l.module === moduleId).sort((a, b) => a.order - b.order)
  const c = lessons.filter((l) => done.includes(l.id)).length

  if (!mod) {
    return (
      <Screen>
        <TopBar title="Learn" onBack={() => nav('/learn')} />
        <EmptyState icon={<BookOpen />} title="Module not found" />
      </Screen>
    )
  }
  return (
    <Screen>
      <TopBar title={mod.title} onBack={() => nav('/learn')} />
      <Reveal>
      <div className="mt-4 flex items-center gap-4">
        <span className="surface-2 inline-flex size-16 shrink-0 items-center justify-center rounded-xl [&>svg]:size-7 [&>svg]:stroke-[1.75]">{iconByName(mod.icon)}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-title font-bold">{mod.title}</h2>
          <p className="text-meta text-fg-2">{mod.blurb}</p>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <ProgressBar value={lessons.length ? c / lessons.length : 0} label="Module progress" />
        <span className="shrink-0 font-mono text-meta tabular-nums text-fg-2">{c}/{lessons.length}</span>
      </div>
      </Reveal>
      <Stagger className="mt-8 grid gap-2 md:grid-cols-2 md:gap-3 lg:grid-cols-3">
        {lessons.map((l, i) => {
          const isDone = done.includes(l.id)
          return (
            <div key={l.id}>
              <ListRow
                thumb={{ kind: 'icon', icon: isDone ? <Check className="text-ok" /> : <span className="font-mono text-body font-bold tabular-nums">{i + 1}</span> }}
                title={l.title}
                subtitle={`${l.minutes} min · Level ${l.level}${isDone ? ' · Done' : ''}`}
                onPress={() => nav(`/lesson/${l.id}`)}
                onPlay={() => nav(`/lesson/${l.id}`)}
                playLabel={`Open ${l.title}`}
              />
            </div>
          )
        })}
      </Stagger>
    </Screen>
  )
}
