import { useMemo, useRef, useState } from 'react'
import { getAudioContext, getMasterGain, midiToHz, scoreGlide, usePitch } from '@/audio'
import type { Scored } from '@/audio'
import { comfortableOf, glideCurve, rootForExercise } from '@/engine'
import { useSettings, useUser } from '@/store'
import {
  LiveTrace, MicProblem, NoteBubble, Prompt, RepDots, aggregate, buzz, friendlyCents, traceRange, useCollector, useFlow, type RunnerProps,
} from '../shared'

type Phase = 'listen' | 'count' | 'glide' | 'rest'

/** Tiny glide synth: a triangle oscillator following the sampled curve. Returns a stop fn. */
function playGlide(curve: { t: number; midi: number }[], seconds: number, gain = 0.3): () => void {
  const ctx = getAudioContext()
  void ctx.resume()
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = 'triangle'
  const t0 = ctx.currentTime + 0.05
  const at = (s: number) => midiAt(curve, s)
  osc.frequency.setValueAtTime(midiToHz(at(0)), t0)
  for (let s = 0.04; s <= seconds; s += 0.04) osc.frequency.linearRampToValueAtTime(midiToHz(at(s)), t0 + s)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(gain, t0 + 0.06)
  g.gain.setValueAtTime(gain, t0 + Math.max(0.06, seconds - 0.1))
  g.gain.linearRampToValueAtTime(0, t0 + seconds + 0.05)
  osc.connect(g).connect(getMasterGain())
  osc.start(t0)
  osc.stop(t0 + seconds + 0.1)
  const stop = () => { try { osc.stop() } catch { /* done */ } osc.disconnect(); g.disconnect() }
  osc.onended = stop
  return stop
}

function midiAt(curve: { t: number; midi: number }[], sec: number): number {
  if (!curve.length) return 60
  if (sec <= curve[0].t) return curve[0].midi
  for (let i = 1; i < curve.length; i++) {
    if (sec <= curve[i].t) {
      const a = curve[i - 1], b = curve[i]
      const k = b.t === a.t ? 1 : (sec - a.t) / (b.t - a.t)
      return a.midi + (b.midi - a.midi) * k
    }
  }
  return curve[curve.length - 1].midi
}

export default function GlideRunner({ exercise, mech, onFinish, onProgress }: RunnerProps<'glide'>) {
  const profile = useUser((s) => s.profile)
  const settings = useSettings()
  const root = useMemo(() => rootForExercise(exercise, profile), [exercise, profile])
  const curve = useMemo(() => glideCurve(mech, root), [mech, root])
  const range = useMemo(() => traceRange(comfortableOf(profile), curve.map((p) => p.midi)), [profile, curve])
  const pitch = usePitch(true)
  const col = useCollector(pitch.getHistory)
  const [phase, setPhase] = useState<Phase>('listen')
  const [rep, setRep] = useState(0)
  const [count, setCount] = useState(3)
  const [note, setNote] = useState('')
  const [shown, setShown] = useState<{ t: number; midi: number }[]>([])
  const tl = useRef(0)

  const toMs = (t0: number) => curve.map((p) => ({ t: t0 + p.t * 1000, midi: p.midi }))

  useFlow(async (f) => {
    const results: Scored[] = []
    const ms = mech.seconds * 1000
    for (let r = 0; r < mech.reps; r++) {
      setRep(r); setNote(''); onProgress(r / mech.reps)
      setPhase('listen')
      const d0 = performance.now() + 100
      setShown(toMs(d0))
      const stop = playGlide(curve, mech.seconds, 0.3)
      if (!(await f.wait(ms + 350))) { stop(); return }
      stop()
      setPhase('count')
      for (let c = 3; c >= 1; c--) { setCount(c); if (!(await f.wait(600))) return }
      const t0 = performance.now() + 150
      tl.current = t0
      setShown(toMs(t0))
      setPhase('glide')
      col.start(t0 - 100)
      if (!(await f.wait(150 + ms + 300))) return
      const frames = col.stop()
      const res = scoreGlide(frames, (tMs) => midiAt(curve, tMs / 1000), t0)
      results.push(res)
      buzz(settings.haptics, [20, 40, 20])
      setNote(res.lowest == null ? "We didn't catch your voice. Try a soft 'ng' or hum." : friendlyCents(res.centsMeanAbs ?? 0))
      setPhase('rest')
      if (!(await f.wait(1400))) return
    }
    onProgress(1)
    const { score, ...metrics } = aggregate(results)
    onFinish({ score, metrics })
  })

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="min-h-14">
        {phase === 'listen' && <Prompt sub="Follow the dotted path with your eyes">Listen to the glide</Prompt>}
        {phase === 'count' && <div className="text-center" aria-live="assertive"><span key={count} className="text-display font-mono">{count}</span></div>}
        {phase === 'glide' && <Prompt sub="Slide smoothly along the dotted line">Now you</Prompt>}
        {phase === 'rest' && <Prompt sub={note}>Nice slide</Prompt>}
      </div>
      <LiveTrace getFrames={pitch.getHistory} curve={shown} height={280} windowMs={Math.max(5000, mech.seconds * 1600)} {...range} />
      {pitch.error && <MicProblem error={pitch.error} onRetry={() => void pitch.start()} />}
      <NoteBubble frame={pitch.frame} />
      <RepDots total={mech.reps} current={rep} />
    </div>
  )
}
