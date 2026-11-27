import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { stopAll, stopSpeaking } from '@/audio'
import type { Exercise, ExerciseResult } from '@/types'
import { IconButton } from '@/ui'
import Intro from './Intro'
import Results from './Results'
import { Meter, type RunResult, type RunnerProps } from './shared'
import SustainRunner from './mechanics/SustainRunner'
import PatternRunner from './mechanics/PatternRunner'
import GlideRunner from './mechanics/GlideRunner'
import MatchRunner from './mechanics/MatchRunner'
import RhythmRunner from './mechanics/RhythmRunner'
import EarRunner from './mechanics/EarRunner'
import BreathRunner from './mechanics/BreathRunner'
import ReadRunner from './mechanics/ReadRunner'
import GuidedRunner from './mechanics/GuidedRunner'

export interface ExercisePlayerProps {
  exercise: Exercise
  onDone: (result: ExerciseResult) => void
  onExit: () => void
  embedded?: boolean
  positionLabel?: string
}

type Phase = 'intro' | 'active' | 'results'

function Runner({ exercise, ...rest }: { exercise: Exercise } & Pick<RunnerProps<'sustain'>, 'onFinish' | 'onProgress' | 'tapOnly'>) {
  const m = exercise.mechanic
  switch (m.kind) {
    case 'sustain': return <SustainRunner exercise={exercise} mech={m} {...rest} />
    case 'pattern': return <PatternRunner exercise={exercise} mech={m} {...rest} />
    case 'glide': return <GlideRunner exercise={exercise} mech={m} {...rest} />
    case 'match': return <MatchRunner exercise={exercise} mech={m} {...rest} />
    case 'rhythm': return <RhythmRunner exercise={exercise} mech={m} {...rest} />
    case 'ear': return <EarRunner exercise={exercise} mech={m} {...rest} />
    case 'breath': return <BreathRunner exercise={exercise} mech={m} {...rest} />
    case 'read': return <ReadRunner exercise={exercise} mech={m} {...rest} />
    case 'guided': return <GuidedRunner exercise={exercise} mech={m} {...rest} />
  }
}

export default function ExercisePlayer({ exercise, onDone, onExit, embedded, positionLabel }: ExercisePlayerProps) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [attempt, setAttempt] = useState(0)
  const [run, setRun] = useState<RunResult | null>(null)
  const [tapOnly, setTapOnly] = useState(false)
  const [progress, setProgress] = useState(0)
  const firstCents = useRef<number | null>(null)
  const startedAt = useRef(0)
  const duration = useRef(0)
  const finished = useRef(false)
  const doneOnce = useRef(false)

  useEffect(() => () => { stopAll(); stopSpeaking() }, [])

  const start = (skipMic: boolean) => {
    setTapOnly(skipMic && exercise.mechanic.kind === 'rhythm')
    finished.current = false
    startedAt.current = Date.now()
    setProgress(0)
    setPhase('active')
  }
  const onFinish = useCallback((r: RunResult) => {
    if (finished.current) return
    finished.current = true
    duration.current = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000))
    if (firstCents.current == null && r.metrics.centsMeanAbs != null && r.metrics.lowest != null) firstCents.current = r.metrics.centsMeanAbs
    setRun(r)
    setPhase('results')
  }, [])
  const retry = () => { setAttempt((a) => a + 1); start(tapOnly) }
  const cont = (r: Pick<ExerciseResult, 'score' | 'feel' | 'strain'>) => {
    if (doneOnce.current || !run) return
    doneOnce.current = true
    onDone({
      exerciseId: exercise.id,
      at: Date.now(),
      score: r.score,
      metrics: run.metrics,
      durationSec: duration.current,
      feel: r.feel,
      strain: r.strain,
    })
  }

  
  return (
    <div className={embedded ? 'flex min-h-full flex-col' : 'bg-app min-h-dvh'}>
      <div className={`${embedded ? '' : 'safe-top'} mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5 pb-8 md:max-w-[680px] md:px-8 lg:px-10 xl:max-w-[760px]`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${phase}-${attempt}`}
            className="flex flex-1 flex-col"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
          >
            {phase === 'intro' && <Intro exercise={exercise} positionLabel={positionLabel} onExit={onExit} onStart={({ skipMic }) => start(skipMic)} />}
            {phase === 'active' && (
              <>
                <header className="grid h-14 grid-cols-[48px_1fr_48px] items-center gap-2 lg:h-16">
                  <IconButton icon={<X />} aria-label="Exit exercise" onClick={onExit} />
                  <div className="min-w-0 text-center">
                    <p className="text-micro text-fg-2 uppercase tracking-wide">{exercise.category}</p>
                    <h1 className="text-body truncate font-semibold">{exercise.title}</h1>
                  </div>
                  <p className="text-meta text-fg-2 text-right font-mono">{positionLabel ?? ''}</p>
                </header>
                <Meter value={progress} label="Exercise progress" className="mt-1 mb-6 h-1" />
                <div className="flex flex-1 flex-col lg:justify-center lg:pb-16 lg:[&>div]:flex-none">
                  <Runner key={attempt} exercise={exercise} tapOnly={tapOnly} onFinish={onFinish} onProgress={setProgress} />
                </div>
              </>
            )}
            {phase === 'results' && run && (
              <Results exercise={exercise} run={run} attempt={attempt} firstCents={firstCents.current} onRetry={retry} onContinue={cont} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
