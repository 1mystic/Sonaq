import { useMemo, useState } from 'react'
import { noteToMidi, playNote, scoreSustain, usePitch } from '@/audio'
import { comfortableOf, sustainTarget } from '@/engine'
import { useSettings, useUser } from '@/store'
import { ProgressBar, ProgressRing } from '@/ui'
import type { Scored } from '@/audio'
import {
  LiveTrace, MicProblem, NoteBubble, Prompt, RepDots, aggregate, buzz, foreverBand, friendlyCents, liveStability,
  signedCents, traceRange, useCollector, useFlow, type RunnerProps,
} from '../shared'

type Phase = 'listen' | 'count' | 'sing' | 'rest'

export default function SustainRunner({ exercise, mech, onFinish, onProgress }: RunnerProps<'sustain'>) {
  const profile = useUser((s) => s.profile)
  const settings = useSettings()
  const target = useMemo(() => sustainTarget(mech, profile), [mech, profile])
  const targetMidi = noteToMidi(target)
  const range = useMemo(() => traceRange(comfortableOf(profile), [targetMidi]), [profile, targetMidi])
  const pitch = usePitch(true)
  const col = useCollector(pitch.getHistory)
  const [phase, setPhase] = useState<Phase>('listen')
  const [rep, setRep] = useState(0)
  const [count, setCount] = useState(3)
  const [elapsed, setElapsed] = useState(0)
  const [note, setNote] = useState('')

  useFlow(async (f) => {
    const results: Scored[] = []
    for (let r = 0; r < mech.reps; r++) {
      setRep(r); setElapsed(0); setNote(''); onProgress(r / mech.reps)
      setPhase('listen')
      playNote(target, 1.6, { timbre: settings.referenceTimbre })
      if (!(await f.wait(1900))) return
      setPhase('count')
      for (let c = 3; c >= 1; c--) { setCount(c); buzz(settings.haptics, 8); if (!(await f.wait(700))) return }
      setPhase('sing')
      const t0 = performance.now()
      col.start(t0)
      const total = mech.seconds * 1000
      while (performance.now() - t0 < total) {
        setElapsed(performance.now() - t0)
        if (!(await f.wait(50))) return
      }
      setElapsed(total)
      const frames = col.stop().filter((x) => x.t >= t0 + 400)
      const res = scoreSustain(frames, targetMidi)
      results.push(res)
      buzz(settings.haptics, [20, 40, 20])
      const dir = signedCents(frames, targetMidi)
      setNote(
        res.lowest == null
          ? "We didn't catch your voice that time. Move a little closer and try a gentle hum."
          : `${friendlyCents(res.centsMeanAbs ?? 0)}${dir != null && Math.abs(dir) > 15 ? (dir > 0 ? ' - a touch high' : ' - a touch low') : ''}`,
      )
      setPhase('rest')
      if (!(await f.wait(1600))) return
    }
    onProgress(1)
    const agg = aggregate(results)
    const { score, ...metrics } = agg
    onFinish({ score, metrics })
  })

  const secLeft = Math.max(0, Math.ceil(mech.seconds - elapsed / 1000))
  const stab = liveStability(pitch.getHistory())

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="min-h-14">
        {phase === 'listen' && <Prompt sub={`Reference note ${target}`}>Listen to the note</Prompt>}
        {phase === 'count' && (
          <div className="text-center" aria-live="assertive">
            <span key={count} className="text-display font-mono">{count}</span>
          </div>
        )}
        {phase === 'sing' && <Prompt sub={`Hold ${target}`}>Sing {exercise.syllable ? `"${exercise.syllable}"` : 'steadily'}</Prompt>}
        {phase === 'rest' && <Prompt sub={note}>Nice work</Prompt>}
      </div>

      <LiveTrace getFrames={pitch.getHistory} targets={foreverBand(targetMidi, target)} height={240} {...range} />
      {pitch.error && <MicProblem error={pitch.error} onRetry={() => void pitch.start()} />}

      <div className="flex items-center justify-between gap-4">
        <NoteBubble frame={pitch.frame} targetMidi={targetMidi} className="flex-1" />
        <ProgressRing value={phase === 'sing' || phase === 'rest' ? elapsed / (mech.seconds * 1000) : 0} size={96} stroke={8} label="Hold timer">
          <span className="font-mono text-title tabular-nums">{phase === 'sing' || phase === 'rest' ? secLeft : mech.seconds}</span>
        </ProgressRing>
      </div>

      <div>
        <div className="text-meta text-fg-2 mb-2 flex justify-between"><span>Steadiness</span><span className="font-mono">{Math.round(stab * 100)}%</span></div>
        <ProgressBar value={stab} label="Steadiness" />
      </div>
      <RepDots total={mech.reps} current={rep} />
    </div>
  )
}
