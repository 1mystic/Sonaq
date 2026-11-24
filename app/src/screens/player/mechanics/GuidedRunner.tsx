import { useEffect, useRef, useState } from 'react'
import { Check, Pause, Play, SkipForward } from 'lucide-react'
import { playNote } from '@/audio'
import { useSettings } from '@/store'
import { Button, ProgressRing, cn } from '@/ui'
import { buzz, type RunnerProps } from '../shared'

export default function GuidedRunner({ mech, onFinish, onProgress }: RunnerProps<'guided'>) {
  const settings = useSettings()
  const steps = mech.steps
  const [i, setI] = useState(0)
  const [ms, setMs] = useState(0)
  const [paused, setPaused] = useState(false)
  const done = useRef(false)
  const last = useRef(performance.now())

  useEffect(() => {
    last.current = performance.now()
    if (paused) return
    const id = setInterval(() => {
      const n = performance.now()
      setMs((m) => m + (n - last.current))
      last.current = n
    }, 100)
    return () => clearInterval(id)
  }, [paused])

  const step = steps[i]
  const finish = (pct: number) => {
    if (done.current) return
    done.current = true
    buzz(settings.haptics, [30, 60, 30])
    onFinish({ score: Math.round(pct), metrics: { completedPct: Math.round(pct) } })
  }
  const advance = () => {
    playNote('C5', 0.12, { timbre: 'sine', gain: 0.12 })
    buzz(settings.haptics, 10)
    if (i + 1 >= steps.length) finish(100)
    else { setI(i + 1); setMs(0); onProgress((i + 1) / steps.length) }
  }
  useEffect(() => {
    if (step && ms >= step.seconds * 1000) advance()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms])

  const left = step ? Math.max(0, Math.ceil(step.seconds - ms / 1000)) : 0
  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="text-center" aria-live="polite">
        <p className="text-meta text-fg-2 font-mono">Step {i + 1} of {steps.length}</p>
        <p className="text-title mt-2 font-semibold">{step?.text}</p>
      </div>
      <div className="flex justify-center">
        <ProgressRing value={step ? ms / (step.seconds * 1000) : 1} size={176} stroke={10} label="Step timer">
          <span className="font-mono text-display tabular-nums">{left}</span>
        </ProgressRing>
      </div>
      <div className="flex justify-center gap-3">
        <Button variant="surface" size="lg" icon={paused ? <Play /> : <Pause />} onClick={() => setPaused((p) => !p)}>{paused ? 'Resume' : 'Pause'}</Button>
        <Button variant="surface" size="lg" icon={<SkipForward />} onClick={advance}>Skip</Button>
      </div>
      <ol className="flex flex-col gap-2">
        {steps.map((s, k) => (
          <li key={k} className={cn('surface-1 border-line text-meta flex items-center gap-3 rounded-lg border p-3', k === i ? 'text-fg border-line-strong' : 'text-fg-2')}>
            <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-micro', k < i ? 'bg-ok/20 text-ok' : 'surface-2')}>
              {k < i ? <Check className="size-4" aria-label="done" /> : k + 1}
            </span>
            <span className="flex-1">{s.text}</span>
            <span className="font-mono">{s.seconds}s</span>
          </li>
        ))}
      </ol>
      <Button variant="ghost" onClick={() => finish(((i) / steps.length) * 100)}>Finish early</Button>
    </div>
  )
}
