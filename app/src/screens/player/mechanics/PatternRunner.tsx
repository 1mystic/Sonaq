import { useMemo, useRef, useState } from 'react'
import { labelFor, noteToMidi, playSequence, scorePattern, usePitch } from '@/audio'
import type { Scored } from '@/audio'
import { comfortableOf, patternTargets, rootForExercise } from '@/engine'
import { useSettings, useUser } from '@/store'
import { cn } from '@/ui'
import type { PitchTarget } from '@/ui'
import {
  LiveTrace, MicProblem, Prompt, RepDots, aggregate, buzz, useCollector, useFlow, useNow, type RunnerProps,
} from '../shared'

type Phase = 'listen' | 'ready' | 'sing' | 'rest'

export default function PatternRunner({ exercise, mech, onFinish, onProgress }: RunnerProps<'pattern'>) {
  const profile = useUser((s) => s.profile)
  const settings = useSettings()
  const comfortable = useMemo(() => comfortableOf(profile), [profile])
  const root = useMemo(() => rootForExercise(exercise, profile), [exercise, profile])
  const reps = useMemo(() => patternTargets(mech, root, comfortable, exercise.level), [mech, root, comfortable, exercise.level])
  const range = useMemo(() => {
    const all = reps.flat().map(noteToMidi)
    const lo = Math.min(noteToMidi(comfortable.low) - 4, Math.min(...all) - 2)
    const hi = Math.max(noteToMidi(comfortable.high) + 4, Math.max(...all) + 2)
    return { minMidi: lo, maxMidi: hi }
  }, [reps, comfortable])
  const pitch = usePitch(true)
  const col = useCollector(pitch.getHistory)
  const [phase, setPhase] = useState<Phase>('listen')
  const [rep, setRep] = useState(0)
  const [targets, setTargets] = useState<PitchTarget[]>([])
  const [note, setNote] = useState('')
  const timeline = useRef<{ start: number } | null>(null)
  const noteMs = mech.noteMs
  const windowMs = Math.min(10000, Math.max(4500, noteMs * 7))

  const build = (notes: string[], start: number): PitchTarget[] =>
    notes.map((n, i) => ({
      midi: noteToMidi(n),
      start: start + i * noteMs,
      end: start + (i + 1) * noteMs,
      label: labelFor(n, root, settings.pitchLabels),
    }))

  useFlow(async (f) => {
    const results: Scored[] = []
    for (let r = 0; r < reps.length; r++) {
      const notes = reps[r]
      setRep(r); setNote(''); onProgress(r / reps.length)
      setPhase('listen')
      const demoStart = performance.now() + 120
      timeline.current = { start: demoStart }
      setTargets(build(notes, demoStart))
      const seq = playSequence(notes, 60000 / noteMs, { timbre: settings.referenceTimbre })
      if (!(await f.wait(notes.length * noteMs + 250))) return
      seq.stop()
      setPhase('ready')
      timeline.current = null
      if (!(await f.wait(900))) return
      const t0 = performance.now() + 250
      timeline.current = { start: t0 }
      const tg = build(notes, t0)
      setTargets(tg)
      setPhase('sing')
      col.start(t0 - 100)
      if (!(await f.wait(250 + notes.length * noteMs + 150))) return
      const frames = col.stop()
      const res = scorePattern(frames, tg)
      results.push(res)
      buzz(settings.haptics, [20, 40, 20])
      setNote(res.lowest == null ? "We didn't hear a voice that rep. Try a bit louder." : `${res.correct} of ${res.total} notes landed`)
      setPhase('rest')
      if (!(await f.wait(1300))) return
    }
    onProgress(1)
    const { score, ...metrics } = aggregate(results)
    onFinish({ score, metrics })
  })

  const notes = reps[Math.min(rep, reps.length - 1)]
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="min-h-14">
        {phase === 'listen' && <Prompt sub="Watch the notes scroll in">Listen first</Prompt>}
        {phase === 'ready' && <Prompt>Your turn: get ready</Prompt>}
        {phase === 'sing' && <Prompt sub="Sing along the notes as they reach the line">Sing it back</Prompt>}
        {phase === 'rest' && <Prompt sub={note}>Nice</Prompt>}
      </div>
      <LiveTrace getFrames={pitch.getHistory} targets={targets} height={260} windowMs={windowMs} {...range} />
      {pitch.error && <MicProblem error={pitch.error} onRetry={() => void pitch.start()} />}
      <NoteStrip
        items={notes.map((n, i) => ({ label: labelFor(n, root, settings.pitchLabels), syl: mech.syllables?.[i] ?? exercise.syllable ?? '' }))}
        timeline={timeline}
        noteMs={noteMs}
      />
      <RepDots total={reps.length} current={rep} />
    </div>
  )
}

function NoteStrip({ items, timeline, noteMs }: { items: { label: string; syl: string }[]; timeline: React.RefObject<{ start: number } | null>; noteMs: number }) {
  const now = useNow()
  const tl = timeline.current
  const active = tl ? Math.floor((now - tl.start) / noteMs) : -1
  return (
    <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" aria-label="Notes in this pattern">
      {items.map((it, i) => (
        <div
          key={i}
          aria-current={i === active ? 'step' : undefined}
          className={cn(
            'rounded-lg flex min-w-14 shrink-0 flex-col items-center border px-3 py-2 transition-colors duration-200',
            i === active ? 'border-line-strong bg-white/10' : 'border-line surface-1',
          )}
        >
          <span className={cn('font-mono text-body font-semibold', i === active ? 'text-fg' : 'text-fg-2')}>{it.label}</span>
          <span className="text-meta text-fg-2">{it.syl}</span>
        </div>
      ))}
    </div>
  )
}
