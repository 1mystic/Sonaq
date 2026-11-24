import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { playNote } from '@/audio'
import { useSettings } from '@/store'
import { Button, ProgressBar } from '@/ui'
import type { RunnerProps } from '../shared'
import { buzz, clamp } from '../shared'

const COPY: Record<string, string> = {
  inhale: 'Breathe in', hold: 'Hold gently', exhale: 'Breathe out', hiss: 'Hiss out slowly', sss: 'Steady "sss"', rest: 'Rest',
}
const GROW = new Set(['inhale'])
const HOLD = new Set(['hold'])

export default function BreathRunner({ mech, onFinish, onProgress }: RunnerProps<'breath'>) {
  const settings = useSettings()
  const cycle = useMemo(() => mech.phases.reduce((a, p) => a + p.seconds, 0), [mech])
  const total = cycle * mech.rounds * 1000
  const start = useRef(performance.now())
  const [elapsed, setElapsed] = useState(0)
  const done = useRef(false)
  const lastPhase = useRef(-1)

  useEffect(() => {
    const id = setInterval(() => setElapsed(performance.now() - start.current), 100)
    return () => clearInterval(id)
  }, [])

  const inCycle = (elapsed / 1000) % Math.max(1, cycle)
  const round = Math.min(mech.rounds, Math.floor(elapsed / 1000 / Math.max(1, cycle)) + 1)
  let acc = 0
  let pi = 0
  for (let i = 0; i < mech.phases.length; i++) {
    if (inCycle < acc + mech.phases[i].seconds) { pi = i; break }
    acc += mech.phases[i].seconds
    pi = i
  }
  const phase = mech.phases[pi]
  const left = Math.max(0, Math.ceil(acc + phase.seconds - inCycle))
  const key = round * 100 + pi
  const finished = elapsed >= total

  useEffect(() => {
    onProgress(clamp(elapsed / total, 0, 1))
    if (finished && !done.current) {
      done.current = true
      buzz(settings.haptics, [30, 60, 30])
      onFinish({ score: 100, metrics: { completedPct: 100 } })
    }
  }, [elapsed, total, finished, onProgress, onFinish, settings.haptics])

  useEffect(() => {
    if (key !== lastPhase.current && !finished) {
      lastPhase.current = key
      playNote('C5', 0.12, { timbre: 'sine', gain: 0.12 })
      buzz(settings.haptics, 10)
    }
  }, [key, finished, settings.haptics])

  const scale = GROW.has(phase.label) ? 1 : HOLD.has(phase.label) ? 1 : 0.55
  const ease = phase.label === 'inhale' || phase.label === 'exhale' ? 'easeInOut' : 'linear'
  const finishEarly = () => {
    if (done.current) return
    done.current = true
    onFinish({ score: Math.round(clamp(elapsed / total, 0, 1) * 100), metrics: { completedPct: Math.round(clamp(elapsed / total, 0, 1) * 100) } })
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-6 py-4">
      <div className="w-full">
        <div className="text-meta text-fg-2 mb-2 flex justify-between"><span>Round {round} of {mech.rounds}</span><span className="font-mono">{Math.round(clamp(elapsed / total, 0, 1) * 100)}%</span></div>
        <ProgressBar value={clamp(elapsed / total, 0, 1)} label="Breath progress" />
      </div>
      <div className="relative flex size-72 items-center justify-center">
        <motion.div
          aria-hidden
          className="bg-accent absolute size-64 rounded-full opacity-90 shadow-glow"
          initial={{ scale: 0.55 }}
          animate={{ scale }}
          transition={{ duration: HOLD.has(phase.label) ? 0.2 : phase.seconds, ease }}
        />
        <div className="relative text-center" aria-live="polite">
          <p className="text-title font-semibold text-on-accent">{COPY[phase.label] ?? phase.label}</p>
          <p className="font-mono text-display text-on-accent tabular-nums">{left}</p>
        </div>
      </div>
      <Button variant="ghost" onClick={finishEarly}>Stop here</Button>
    </div>
  )
}
