import { useMemo, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { noteToMidi, playNote, scoreSustain, usePitch } from '@/audio'
import type { Scored } from '@/audio'
import { comfortableOf, matchTargets, seededRng } from '@/engine'
import { useSettings, useUser } from '@/store'
import { Button } from '@/ui'
import {
  LiveTrace, MicProblem, NoteBubble, Prompt, RepDots, aggregate, buzz, foldCents, foreverBand, median, traceRange, useFlow,
  type RunnerProps,
} from '../shared'

type Phase = 'listen' | 'sing' | 'result'

function encourage(err: number, voiced: boolean, shown: boolean): string {
  if (!voiced) return "I didn't hear you that time. Try a soft hum, a little closer to the mic."
  const a = Math.abs(err)
  if (a <= 15) return 'Spot on. Your ear and voice agree.'
  if (a <= 35) return `Very close: only ${Math.round(a)} cents ${err > 0 ? 'high' : 'low'}.`
  if (a <= 100) return `Getting there: about ${Math.round(a)} cents ${err > 0 ? 'high' : 'low'}. ${err > 0 ? 'Ease down' : 'Lift up'} a touch next time.`
  return `That was ${err > 0 ? 'above' : 'below'} the note. ${shown ? 'Watch the band on the trace and slide toward it.' : 'Listen again and try to sense where it sits.'}`
}

export default function MatchRunner({ exercise, mech, onFinish, onProgress }: RunnerProps<'match'>) {
  const profile = useUser((s) => s.profile)
  const settings = useSettings()
  const comfortable = useMemo(() => comfortableOf(profile), [profile])
  const targets = useMemo(() => matchTargets(mech, comfortable, seededRng(Date.now())), [mech, comfortable])
  const range = useMemo(() => traceRange(comfortable, targets.map(noteToMidi)), [comfortable, targets])
  const pitch = usePitch(true)
  const hist = pitch.getHistory
  const [phase, setPhase] = useState<Phase>('listen')
  const [idx, setIdx] = useState(0)
  const [msg, setMsg] = useState('')
  const [lastErr, setLastErr] = useState<number | null>(null)
  const ignoreBefore = useRef(0)
  const replayReq = useRef(false)
  const current = targets[Math.min(idx, targets.length - 1)]
  const curMidi = noteToMidi(current)

  useFlow(async (f) => {
    const results: Scored[] = []
    let correct = 0
    for (let i = 0; i < targets.length; i++) {
      const tNote = targets[i]
      const tMidi = noteToMidi(tNote)
      setIdx(i); setMsg(''); setLastErr(null); onProgress(i / targets.length)
      setPhase('listen')
      playNote(tNote, 1.2, { timbre: settings.referenceTimbre })
      ignoreBefore.current = performance.now() + 1350
      if (!(await f.wait(1350))) return
      setPhase('sing')
      let stableMs = 0
      let locked: { frames: ReturnType<typeof hist>; midi: number } | null = null
      let fallback: ReturnType<typeof hist> = []
      while (performance.now() < ignoreBefore.current + 5000) {
        if (!(await f.wait(50))) return
        if (replayReq.current) {
          replayReq.current = false
          playNote(tNote, 1.2, { timbre: settings.referenceTimbre })
          ignoreBefore.current = performance.now() + 1350
          stableMs = 0
          if (!(await f.wait(1350))) return
          continue
        }
        const now = performance.now()
        const win = hist().filter((x) => x.t >= Math.max(now - 600, ignoreBefore.current))
        const v = win.filter((x) => x.midi != null)
        fallback = hist().filter((x) => x.t >= Math.max(now - 1500, ignoreBefore.current))
        if (now - ignoreBefore.current < 600 || win.length < 15 || v.length / win.length < 0.8) { stableMs = 0; continue }
        const ms = v.map((x) => x.midi as number)
        const med = median(ms)
        const spread = Math.max(...ms.map((m) => Math.abs(foldCents(m, med))))
        if (spread > 60) { stableMs = 0; continue }
        stableMs += 50
        const err = foldCents(med, tMidi)
        if (Math.abs(err) <= 40 || stableMs >= 900) { locked = { frames: win, midi: med }; break }
      }
      const frames = locked ? locked.frames : fallback
      const voiced = frames.filter((x) => x.midi != null).length >= 8
      let res: Scored
      let err = 0
      if (voiced) {
        res = scoreSustain(frames, tMidi)
        err = foldCents(median(frames.filter((x) => x.midi != null).map((x) => x.midi as number)), tMidi)
      } else res = { score: 0 }
      if (voiced && Math.abs(err) <= 35) correct++
      results.push({ ...res, correct: voiced && Math.abs(err) <= 35 ? 1 : 0, total: 1 })
      setLastErr(voiced ? err : null)
      setMsg(encourage(err, voiced, mech.showTarget))
      buzz(settings.haptics, voiced && Math.abs(err) <= 35 ? [20, 40, 20] : 12)
      setPhase('result')
      if (!(await f.wait(2100))) return
    }
    onProgress(1)
    const agg = aggregate(results)
    const { score, ...metrics } = agg
    onFinish({ score, metrics: { ...metrics, correct, total: targets.length } })
  })

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="min-h-14">
        {phase === 'listen' && <Prompt sub={`Note ${idx + 1} of ${targets.length}`}>Listen closely</Prompt>}
        {phase === 'sing' && <Prompt sub="Hum or sing it back and hold it steady">Sing it back</Prompt>}
        {phase === 'result' && <Prompt sub={msg}>{lastErr != null && Math.abs(lastErr) <= 35 ? 'Matched' : 'Good try'}</Prompt>}
      </div>
      <LiveTrace
        getFrames={hist}
        targets={mech.showTarget ? foreverBand(curMidi, current) : undefined}
        height={240}
        {...range}
      />
      {pitch.error && <MicProblem error={pitch.error} onRetry={() => void pitch.start()} />}
      <div className="flex items-center justify-between gap-4">
        <NoteBubble frame={pitch.frame} targetMidi={mech.showTarget ? curMidi : undefined} className="flex-1" />
        <Button variant="surface" icon={<Volume2 />} onClick={() => { replayReq.current = true }} disabled={phase !== 'sing'} aria-label="Hear the note again">
          Hear again
        </Button>
      </div>
      <RepDots total={targets.length} current={idx} />
      <span className="sr-only" aria-live="polite">{exercise.title} {msg}</span>
    </div>
  )
}
