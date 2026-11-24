import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { HeartPulse, Library, Mic } from 'lucide-react'
import type { Exercise, ExerciseResult } from '@/types'
import { Button, ProgressRing, SegmentedControl, Sheet, StatTile, Stars, ToggleSwitch, cn } from '@/ui'
import { clamp, type RunResult } from './shared'

const TakeRecorder = lazy(() => import('@/screens/archive/TakeRecorder'))
const STAR = (s: number) => (s >= 85 ? 3 : s >= 65 ? 2 : s >= 40 ? 1 : 0)
const FRIENDLY_KINDS = new Set(['sustain', 'match', 'pattern', 'glide'])

export function displayScore(ex: Exercise, run: RunResult): number {
  const friendly = (ex.tags?.includes('tone-deaf-friendly') || ex.level === 1) && FRIENDLY_KINDS.has(ex.mechanic.kind)
  const c = run.metrics.centsMeanAbs
  if (friendly && run.metrics.lowest != null && c != null) {
    const closeness = clamp(100 - c / 2)
    return Math.round(Math.max(run.score, closeness * 0.8))
  }
  return Math.round(run.score)
}

export default function Results({ exercise, run, attempt, firstCents, onRetry, onContinue }: {
  exercise: Exercise
  run: RunResult
  attempt: number
  firstCents: number | null
  onRetry: () => void
  onContinue: (r: Pick<ExerciseResult, 'score' | 'feel' | 'strain'>) => void
}) {
  const [feel, setFeel] = useState<'easy' | 'right' | 'hard'>('right')
  const [strain, setStrain] = useState(false)
  const [recOpen, setRecOpen] = useState(false)
  const score = displayScore(exercise, run)
  const stars = STAR(score)
  const mt = run.metrics
  const friendly = exercise.tags?.includes('tone-deaf-friendly') || exercise.level === 1
  const voiced = mt.lowest != null
  const closer = firstCents != null && mt.centsMeanAbs != null && attempt > 0 ? Math.round(firstCents - mt.centsMeanAbs) : 0

  let headline = ['Every rep trains your ear', 'A good start', 'Solid work', 'Beautiful'][stars]
  let body: string
  if (closer >= 5) body = `You moved ${closer} cents closer than your first try!`
  else if (FRIENDLY_KINDS.has(exercise.mechanic.kind) && !voiced) { headline = "We couldn't hear you"; body = 'Check the mic, move a little closer and give it a gentle hum. No pressure, we will try again.' }
  else if (friendly && mt.centsMeanAbs != null) body = `On average you were ${Math.round(mt.centsMeanAbs)} cents from the note. That is a real starting point, and it gets easier with each repeat.`
  else body = stars >= 2 ? 'You are building real skill here.' : 'Small steps count. Try again whenever you like.'

  const tiles: { value: string; label: string }[] = []
  if (mt.inTunePct != null && voiced) tiles.push({ value: `${mt.inTunePct}%`, label: 'In tune' })
  if (mt.centsMeanAbs != null && voiced) tiles.push({ value: `${Math.round(mt.centsMeanAbs)}¢`, label: 'Avg cents off' })
  if (mt.stability != null && voiced) tiles.push({ value: `${Math.round(mt.stability * 100)}%`, label: 'Stability' })
  if (mt.timingMeanAbsMs != null) tiles.push({ value: `${mt.timingMeanAbsMs} ms`, label: 'Avg timing' })
  if (mt.correct != null && mt.total != null) tiles.push({ value: `${mt.correct}/${mt.total}`, label: 'Correct' })
  if (mt.completedPct != null) tiles.push({ value: `${mt.completedPct}%`, label: 'Completed' })
  if (mt.lowest && mt.highest) tiles.push({ value: `${mt.lowest}-${mt.highest}`, label: 'Range used' })

  return (
    <div className="flex flex-1 flex-col items-center pt-8 text-center">
      <Stars value={stars} size={32} />
      <h1 className="text-title mt-4" aria-live="polite">{headline}</h1>
      <p className="text-body text-fg-2 mt-2 max-w-[34ch]">{body}</p>

      <ProgressRing value={score / 100} size={160} stroke={10} className="mt-8" label="Score">
        <span className="font-mono text-display tabular-nums">{score}</span>
      </ProgressRing>

      {tiles.length > 0 && (
        <div className="mt-8 grid w-full grid-cols-2 gap-3">
          {tiles.map((t) => <StatTile key={t.label} value={<span className="font-mono">{t.value}</span>} label={t.label} />)}
        </div>
      )}

      <div className="mt-8 w-full text-left">
        <h2 className="text-section mb-3 font-semibold">How did that feel?</h2>
        <SegmentedControl
          aria-label="How did that feel"
          value={feel}
          onChange={setFeel}
          options={[{ value: 'easy', label: 'Easy' }, { value: 'right', label: 'Just right' }, { value: 'hard', label: 'Hard' }]}
        />
        <div className="surface-1 border-line mt-4 flex items-center justify-between gap-3 rounded-xl border p-4">
          <span className="text-body">Any strain or discomfort?</span>
          <ToggleSwitch checked={strain} onChange={setStrain} label="Strain or discomfort" />
        </div>
        {strain && (
          <div role="note" className={cn('border-near/40 bg-near/10 mt-3 flex gap-3 rounded-xl border p-4')}>
            <HeartPulse className="text-near mt-0.5 size-5 shrink-0" aria-hidden />
            <p className="text-meta">Thanks for telling us. Rest your voice, sip some water and keep the next session lighter. If the discomfort lasts more than a few days, check in with an ENT doctor or a speech-language pathologist.</p>
          </div>
        )}
      </div>

      <div className="mt-6 flex w-full flex-wrap items-center justify-center gap-2">
        <Button variant="ghost" size="sm" icon={<Mic />} onClick={() => setRecOpen(true)}>Save a take to your archive</Button>
        <Link to="/archive" className="text-meta text-fg-2 hover:text-fg inline-flex h-11 items-center gap-1.5 px-3"><Library className="size-4" aria-hidden />Voice Archive</Link>
      </div>
      <Sheet open={recOpen} onClose={() => setRecOpen(false)} title="Record a take">
        <Suspense fallback={null}>
          <TakeRecorder exerciseId={exercise.id} tags={['exercise']} onSaved={() => setRecOpen(false)} />
        </Suspense>
      </Sheet>

      <div className="mt-8 grid w-full grid-cols-2 gap-3 pb-6">
        <Button variant="surface" size="lg" onClick={onRetry}>Try again</Button>
        <Button variant="accent" size="lg" onClick={() => onContinue({ score, feel, strain })}>Continue</Button>
      </div>
    </div>
  )
}
