import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, BookOpen, CheckCircle2, Lightbulb, Pause, Play, Sparkles, TriangleAlert, Volume2, XCircle } from 'lucide-react'
import { Button, Card, EmptyState, ProgressBar, Screen, Stars, TopBar, Visual } from '@/ui'
import { playSequence, resumeAudio, stopAll } from '@/audio'
import { allLessons, getExercise, getLesson } from '@/content'
import type { LessonSection, NoteName, QuizQuestion } from '@/types'
import { cn } from '@/ui'
import { Markdown } from './md'
import { useLearn } from './learnStore'

type Notes = (NoteName | NoteName[])[]

function useSequencePlayer() {
  const h = useRef<{ stop(): void } | null>(null)
  const [playing, setPlaying] = useState(false)
  useEffect(() => () => { h.current?.stop(); h.current = null }, [])
  const play = async (notes: Notes, bpm: number) => {
    h.current?.stop()
    await resumeAudio()
    const s = playSequence(notes, bpm)
    h.current = s
    setPlaying(true)
    void s.done.then(() => { if (h.current === s) { h.current = null; setPlaying(false) } })
  }
  const stop = () => { h.current?.stop(); h.current = null; setPlaying(false) }
  return { playing, play, stop }
}

function ListenCard({ label, notes, bpm }: { label: string; notes: Notes; bpm: number }) {
  const p = useSequencePlayer()
  return (
    <Card className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => (p.playing ? p.stop() : void p.play(notes, bpm))}
        aria-label={p.playing ? `Stop ${label}` : `Play ${label}`}
        className={cn('inline-flex size-14 shrink-0 items-center justify-center rounded-full active:scale-[0.97]', p.playing ? 'bg-accent text-on-accent shadow-glow' : 'bg-accent text-on-accent')}
      >
        {p.playing ? <Pause className="size-6 fill-current" /> : <Play className="size-6 fill-current" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold">{label}</p>
        <p className="font-mono text-meta tabular-nums text-fg-2">{p.playing ? 'Playing…' : `${notes.length} notes · ${bpm} bpm`}</p>
      </div>
      <span className={cn('inline-flex h-6 items-end gap-0.5 text-flare', !p.playing && 'opacity-30')} aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="w-1 origin-bottom rounded-full bg-current" style={{ height: '100%', transform: p.playing ? undefined : 'scaleY(0.25)', animation: p.playing ? `les-eq ${0.6 + i * 0.12}s ease-in-out ${i * 0.08}s infinite alternate` : undefined }} />
        ))}
        <style>{`@keyframes les-eq{from{transform:scaleY(.2)}to{transform:scaleY(1)}}`}</style>
      </span>
    </Card>
  )
}

const CALLOUT = {
  tip: { icon: <Lightbulb />, label: 'Tip', color: 'text-ok' },
  warning: { icon: <TriangleAlert />, label: 'Careful', color: 'text-near' },
  'fun-fact': { icon: <Sparkles />, label: 'Fun fact', color: 'text-violet' },
} as const

function Section({ s }: { s: LessonSection }) {
  const vis = useSequencePlayer()
  switch (s.type) {
    case 'text':
      return <Markdown md={s.md} />
    case 'visual':
      return <Visual spec={s.visual} caption={s.caption} onPlay={(notes) => void vis.play(notes, 90)} />
    case 'listen':
      return <ListenCard label={s.label} notes={s.notes} bpm={s.bpm} />
    case 'callout': {
      const c = CALLOUT[s.tone]
      return (
        <div className={cn('surface-1 rounded-xl border-l-4 border-current p-4', c.color)}>
          <div className="mb-2 flex items-center gap-2 text-micro font-semibold uppercase [&>svg]:size-4">
            {c.icon}
            {c.label}
          </div>
          <Markdown md={s.md} />
        </div>
      )
    }
    case 'try': {
      const ex = getExercise(s.exerciseId)
      if (!ex) return null
      return (
        <Link to={`/exercise/${ex.id}`} className="surface-2 flex items-center gap-4 rounded-xl p-4 active:scale-[0.99]">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent"><Play className="size-5 fill-current" aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-micro font-semibold uppercase text-fg-2">{s.label ?? 'Try it'}</span>
            <span className="block truncate text-body font-semibold">{ex.title}</span>
            <span className="block truncate text-meta text-fg-2">{ex.summary}</span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-fg-2" aria-hidden />
        </Link>
      )
    }
  }
}

function Quiz({ questions, onFinish }: { questions: QuizQuestion[]; onFinish: (correct: number) => void }) {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const p = useSequencePlayer()
  const q = questions[i]
  const revealed = pick !== null

  const choose = (n: number) => {
    if (revealed) return
    setPick(n)
    if (n === q.answer) setCorrect((c) => c + 1)
  }
  const next = () => {
    p.stop()
    if (i + 1 >= questions.length) onFinish(correct)
    else { setI(i + 1); setPick(null) }
  }

  return (
    <div>
      <p className="font-mono text-meta tabular-nums text-fg-2">Question {i + 1} of {questions.length}</p>
      <h2 className="mt-2 text-title font-bold">{q.q}</h2>
      {q.audio && (
        <Button className="mt-4" variant="surface" size="sm" icon={<Volume2 />} onClick={() => void p.play(q.audio!, 90)}>
          {p.playing ? 'Playing…' : 'Play sound'}
        </Button>
      )}
      <ul className="mt-6 flex flex-col gap-2">
        {q.options.map((o, n) => {
          const isAns = revealed && n === q.answer
          const isWrong = revealed && n === pick && n !== q.answer
          return (
            <li key={n}>
              <button
                type="button"
                onClick={() => choose(n)}
                disabled={revealed && !isAns && !isWrong}
                aria-pressed={pick === n}
                className={cn(
                  'surface-1 flex min-h-14 w-full items-center gap-3 rounded-lg border p-4 text-left text-body font-medium active:scale-[0.99]',
                  isAns ? 'border-ok' : isWrong ? 'border-off' : 'border-transparent',
                  revealed && !isAns && !isWrong && 'opacity-50',
                )}
              >
                <span className="flex-1">{o}</span>
                {isAns && <CheckCircle2 className="size-5 text-ok" aria-label="Correct" />}
                {isWrong && <XCircle className="size-5 text-off" aria-label="Incorrect" />}
              </button>
            </li>
          )
        })}
      </ul>
      {revealed && (
        <div className="mt-4">
          <Card>
            <p className={cn('mb-1 text-body font-semibold', pick === q.answer ? 'text-ok' : 'text-near')}>{pick === q.answer ? 'Correct' : 'Not quite'}</p>
            <p className="text-meta text-fg-2">{q.explain}</p>
          </Card>
          <Button className="mt-4" full size="lg" onClick={next} icon={<ArrowRight />}>
            {i + 1 >= questions.length ? 'See result' : 'Next question'}
          </Button>
        </div>
      )}
    </div>
  )
}

export default function LessonScreen() {
  const nav = useNavigate()
  const { id } = useParams()
  const lesson = id ? getLesson(id) : undefined
  const complete = useLearn((s) => s.complete)
  const [phase, setPhase] = useState<'read' | 'quiz' | 'result'>('read')
  const [score, setScore] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    setPhase('read'); setScore(0); window.scrollTo(0, 0)
    return () => stopAll()
  }, [id])

  useEffect(() => {
    if (phase !== 'read') return
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 1)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [phase, id])

  if (!lesson) {
    return (
      <Screen width="focus">
        <TopBar title="Lesson" onBack={() => nav('/learn')} />
        <EmptyState icon={<BookOpen />} title="Lesson not found" action={<Button variant="surface" onClick={() => nav('/learn')}>Back to Learn</Button>} />
      </Screen>
    )
  }

  const quiz = lesson.quiz ?? []
  const siblings = allLessons.filter((l) => l.module === lesson.module).sort((a, b) => a.order - b.order)
  const nextLesson = siblings[siblings.findIndex((l) => l.id === lesson.id) + 1]
  const finish = (correct: number) => {
    const frac = quiz.length ? correct / quiz.length : 1
    setScore(correct)
    complete(lesson.id, frac)
    setPhase('result')
    window.scrollTo(0, 0)
  }
  const frac = quiz.length ? score / quiz.length : 1
  const stars = frac >= 0.9 ? 3 : frac >= 0.6 ? 2 : frac > 0 ? 1 : 0

  return (
    <Screen width="focus">
      <TopBar title={lesson.title} onBack={() => nav(`/learn/${lesson.module}`)} />
      <div className="sticky top-0 z-10 -mx-5 bg-ink-900/80 px-5 py-2 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10 backdrop-blur">
        <ProgressBar value={phase === 'read' ? progress : 1} label="Lesson progress" />
      </div>

      {phase === 'read' && (
        <>
          <div className="mt-4">
            <p className="font-mono text-meta tabular-nums text-fg-2">{lesson.minutes} min · Level {lesson.level}</p>
            <h2 className="mt-1 text-title font-bold">{lesson.title}</h2>
            <p className="mt-1 text-meta text-fg-2">{lesson.summary}</p>
          </div>
          <div className="mt-8 flex flex-col gap-4">
            {lesson.sections.map((s, i) => <Section key={i} s={s} />)}
          </div>
          <div className="mt-8">
            {quiz.length > 0 ? (
              <Button full size="lg" onClick={() => { setPhase('quiz'); window.scrollTo(0, 0) }}>Take the quiz · {quiz.length} questions</Button>
            ) : (
              <Button full size="lg" onClick={() => finish(0)} icon={<CheckCircle2 />}>Mark lesson complete</Button>
            )}
          </div>
        </>
      )}

      {phase === 'quiz' && <div className="mt-8"><Quiz questions={quiz} onFinish={finish} /></div>}

      {phase === 'result' && (
        <div className="mt-8 flex flex-col items-center text-center">
          <Stars value={stars} size={40} />
          <h2 className="mt-4 text-title font-bold">{quiz.length ? 'Lesson complete' : 'Lesson complete'}</h2>
          {quiz.length > 0 && <p className="mt-1 font-mono text-section tabular-nums">{score} / {quiz.length}</p>}
          <p className="mt-2 max-w-[300px] text-meta text-fg-2">{frac >= 0.6 ? 'Nicely done. This lesson is saved as finished.' : 'Saved as finished. You can retake it any time to build confidence.'}</p>
          <div className="mt-8 flex w-full flex-col gap-2">
            {nextLesson ? (
              <Button full size="lg" icon={<ArrowRight />} onClick={() => nav(`/lesson/${nextLesson.id}`)}>Next: {nextLesson.title}</Button>
            ) : (
              <Button full size="lg" onClick={() => nav('/learn')}>Back to Learn</Button>
            )}
            {quiz.length > 0 && <Button full variant="surface" onClick={() => { setPhase('quiz'); window.scrollTo(0, 0) }}>Retake quiz</Button>}
          </div>
        </div>
      )}
    </Screen>
  )
}
