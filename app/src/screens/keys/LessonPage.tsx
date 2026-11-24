import { useEffect, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Music } from 'lucide-react'
import { stopAll } from '@/audio'
import { Button, Card, EmptyState, Reveal, Screen, Stars, TopBar, TwoPane } from '@/ui'
import { KEYS_LESSONS, KEYS_MODULES, KEYS_SONGS, getKeysLesson, parseSteps } from '@/content/keys'
import type { KeysLesson } from '@/content/keys'
import { KEYS_BASE, LabelSwitch, LessonBody } from './common'
import { McqBlock, NoteQuiz, PlayDrill } from './Drills'
import { useIsLg } from './hooks'
import { PlayKeyboard, useKeyInput } from './PlayKeyboard'
import type { KeyboardHandle } from './PlayKeyboard'
import { useKeys } from './store'
import { LessonVisual } from './Visuals'

function TaskCard({ lesson, input, kb, onDone }: { lesson: KeysLesson; input: ReturnType<typeof useKeyInput>; kb: React.RefObject<KeyboardHandle | null>; onDone: (s: number) => void }) {
  const t = lesson.task
  const complete = useKeys((s) => s.completeLesson)
  const done = useKeys((s) => s.done[lesson.id])
  if (t.type === 'mcq') return <McqBlock key={lesson.id} items={t.items} onDone={onDone} />
  if (t.type === 'quiz') return <NoteQuiz key={lesson.id} pool={t.pool} clef={t.clef} count={t.count} input={input} kb={kb} onDone={onDone} />
  if (t.type === 'play') return <PlayDrill key={lesson.id} seq={t.seq} fingers={t.fingers} prompt={t.prompt} input={input} kb={kb} onDone={onDone} />
  return (
    <div className="space-y-3">
      <p className="text-body text-fg-2">{t.prompt}</p>
      <Button icon={<CheckCircle2 />} variant={done ? 'surface' : 'accent'} onClick={() => { complete(lesson.id, 3); onDone(3) }}>{done ? 'Completed' : 'Mark complete'}</Button>
    </div>
  )
}

export default function LessonPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const isLg = useIsLg()
  const lesson = id ? getKeysLesson(id) : undefined
  const input = useKeyInput()
  const kb = useRef<KeyboardHandle>(null)
  const labels = useKeys((s) => s.labels)
  const done = useKeys((s) => s.done)
  const complete = useKeys((s) => s.completeLesson)

  useEffect(() => { window.scrollTo(0, 0); return () => stopAll() }, [id])

  if (!lesson) {
    return (
      <Screen width="focus">
        <TopBar title="Lesson" onBack={() => nav(KEYS_BASE)} />
        <EmptyState icon={<BookOpen />} title="Lesson not found" action={<Button variant="surface" onClick={() => nav(KEYS_BASE)}>Back to course</Button>} />
      </Screen>
    )
  }

  const mod = KEYS_MODULES.find((m) => m.id === lesson.moduleId)!
  const prev = KEYS_LESSONS[lesson.index - 1]
  const next = KEYS_LESSONS[lesson.index + 1]
  const song = lesson.song ? KEYS_SONGS.find((s) => s.id === lesson.song) : undefined
  const isKeyTask = lesson.task.type === 'play' || lesson.task.type === 'quiz'
  const stars = done[lesson.id] ?? 0
  const first = lesson.task.type === 'play' ? parseSteps(lesson.task.seq)[0]?.notes[0] : lesson.task.type === 'quiz' ? 60 : undefined
  const onDone = (s: number) => complete(lesson.id, s)

  const visual = lesson.visual ? <LessonVisual v={lesson.visual} /> : null

  const main = (
    <div className="space-y-6">
      <Reveal>
        <p className="font-mono text-micro tabular-nums text-fg-3">MODULE {KEYS_MODULES.indexOf(mod) + 1} · LESSON {lesson.index + 1} OF {KEYS_LESSONS.length} · {lesson.mins} MIN</p>
        <h1 className="mt-1 text-title font-bold lg:text-display">{lesson.title}</h1>
        {stars > 0 && <div className="mt-2 flex items-center gap-2 text-meta text-ok"><CheckCircle2 className="size-4" aria-hidden />Completed <Stars value={stars} size={16} /></div>}
      </Reveal>
      <Reveal delay={0.04}><LessonBody md={lesson.body} /></Reveal>
      {visual && (isKeyTask || !isLg) && <Reveal delay={0.06}>{visual}</Reveal>}
      {song && (
        <Reveal>
          <Link to={`${KEYS_BASE}/songs/${song.id}`} className="surface-2 interactive lift flex items-center gap-4 rounded-xl p-4">
            <span className="bg-accent inline-flex size-12 shrink-0 items-center justify-center rounded-md"><Music className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block text-micro font-semibold uppercase text-fg-2">Play along</span><span className="block truncate text-body font-semibold">{song.title}</span></span>
            <ArrowRight className="size-5 shrink-0 text-fg-2" aria-hidden />
          </Link>
        </Reveal>
      )}
      {!isKeyTask && (
        <Reveal>
          <Card>
            <h2 className="mb-4 text-section font-semibold">{lesson.task.type === 'mcq' ? 'Check yourself' : 'Finish'}</h2>
            <TaskCard lesson={lesson} input={input} kb={kb} onDone={onDone} />
          </Card>
        </Reveal>
      )}
      <Reveal>
        <div className="grid grid-cols-2 gap-3">
          {prev ? <Button variant="surface" icon={<ArrowLeft />} onClick={() => nav(`${KEYS_BASE}/lesson/${prev.id}`)} className="justify-start overflow-hidden"><span className="truncate">Previous</span></Button> : <span />}
          {next ? <Button variant={stars > 0 ? 'accent' : 'surface'} onClick={() => nav(`${KEYS_BASE}/lesson/${next.id}`)} className="[&>span:last-child]:truncate"><span className="truncate">Next lesson</span><ArrowRight className="size-[18px]" aria-hidden /></Button> : <Button variant="accent" onClick={() => nav(KEYS_BASE)}>Back to course</Button>}
        </div>
      </Reveal>
    </div>
  )

  const aside = isKeyTask ? (
    <Card variant="hero" className="[&>:last-child]:space-y-4">
      <div>
        <h2 className="text-section font-semibold">Your turn</h2>
      </div>
      <TaskCard lesson={lesson} input={input} kb={kb} onDone={onDone} />
      <div className="space-y-3">
        <LabelSwitch />
        <PlayKeyboard ref={kb} input={input} labels={labels} initialHint={first != null ? [first] : undefined} />
      </div>
    </Card>
  ) : isLg && visual ? (
    visual
  ) : isLg ? (
    <Card>
      <h2 className="mb-3 text-section font-semibold">{mod.title}</h2>
      <ul className="space-y-1">
        {mod.lessons.map((l) => (
          <li key={l.id}>
            <Link to={`${KEYS_BASE}/lesson/${l.id}`} className="interactive flex min-h-11 items-center gap-3 rounded-sm px-2 text-body" aria-current={l.id === lesson.id ? 'page' : undefined}>
              <CheckCircle2 className={done[l.id] ? 'size-5 text-ok' : 'size-5 text-fg-3'} aria-hidden />
              <span className={l.id === lesson.id ? 'truncate font-semibold' : 'truncate text-fg-2'}>{l.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  ) : null

  return (
    <Screen>
      <TopBar title={mod.title} onBack={() => nav(KEYS_BASE)} />
      {aside ? <TwoPane className="mt-2" main={main} aside={aside} /> : <div className="mt-2">{main}</div>}
    </Screen>
  )
}
