import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, RotateCcw, Volume2 } from 'lucide-react'
import { Button, KeyboardViz, MicButton, ProgressBar } from '@/ui'
import {
  midiToNote, noteToMidi, noteRange, playNote, resumeAudio, scoreMatch, scoreRhythm, stopAll, useMetronome, usePitch,
} from '@/audio'
import { comfortableFromRange } from '@/engine'
import { useSettings } from '@/store'
import { ContinueButton, SkipButton, StepShell, type StepProps } from './shared'

const LOW_BOUND = 36 // C2
const HIGH_BOUND = 84 // C6

/* (g) Mic permission */
export function MicStep({ next, skipAudio }: StepProps) {
  const [on, setOn] = useState(false)
  const [heard, setHeard] = useState(false)
  const { frame, error } = usePitch(on)
  useEffect(() => { if (on && frame?.note && frame.clarity > 0.85) setHeard(true) }, [on, frame])
  const toggle = () => { void resumeAudio(); setOn((v) => !v) }
  return (
    <StepShell
      title="Let's hear you"
      subtitle="Resona listens through your microphone to show your pitch live. Audio is analysed on this device and never uploaded."
      footer={
        <>
          <ContinueButton onClick={() => { setOn(false); next() }} disabled={!heard}>{heard ? 'Continue' : 'Waiting for your voice'}</ContinueButton>
          <SkipButton onClick={() => { setOn(false); skipAudio() }}>Skip audio tests</SkipButton>
        </>
      }
    >
      <div className="flex flex-col items-center gap-6 pt-6">
        <MicButton active={on} onClick={toggle} label={on ? 'Stop microphone test' : 'Start microphone test'} />
        <p className="font-mono text-display font-bold tabular-nums" aria-live="polite">{on && frame?.note && frame.clarity > 0.8 ? frame.note : '--'}</p>
        <p className="text-center text-meta text-fg-2">
          {error ? error : heard ? 'Great, we can hear you.' : on ? 'Sing or hum "ahh" to test.' : 'Tap the mic and allow access when asked.'}
        </p>
        {error && <p className="text-center text-meta text-off">You can still continue without audio tests.</p>}
      </div>
    </StepShell>
  )
}

/* (h) Range finder */
type RangePhase = 'low' | 'high' | 'done'
export function RangeStep({ draft, update, next, skipAudio }: StepProps) {
  const [active, setActive] = useState(false)
  const [phase, setPhase] = useState<RangePhase>('low')
  const [low, setLow] = useState<number | null>(null)
  const [high, setHigh] = useState<number | null>(null)
  const { frame, error } = usePitch(active)
  const cand = useRef<{ midi: number; since: number } | null>(null)

  useEffect(() => {
    if (!active || !frame || phase === 'done') return
    if (frame.midi == null || frame.clarity < 0.9) { cand.current = null; return }
    const m = Math.round(frame.midi)
    if (cand.current?.midi !== m) { cand.current = { midi: m, since: frame.t }; return }
    if (frame.t - cand.current.since < 400) return
    if (phase === 'low') setLow((l) => (l == null ? m : Math.min(l, m)))
    else setHigh((h) => (h == null ? m : Math.max(h, m)))
  }, [frame, active, phase])

  const toggle = () => { void resumeAudio(); setActive((v) => !v) }
  const retry = () => { setLow(null); setHigh(null); setPhase('low'); cand.current = null }
  const lock = () => {
    if (phase === 'low' && low != null) { setPhase('high'); cand.current = null; return }
    if (phase === 'high' && high != null) {
      setActive(false)
      setPhase('done')
      update({ range: { low: midiToNote(low!), high: midiToNote(high) } })
    }
  }
  const live = active && frame?.midi != null && frame.clarity > 0.8 ? frame.midi : null
  const pos = (m: number) => `${Math.max(0, Math.min(1, (m - LOW_BOUND) / (HIGH_BOUND - LOW_BOUND))) * 100}%`
  const span = low != null && high != null ? high - low : 0
  const tooNarrow = phase === 'high' && high != null && low != null && span < 5
  const range = phase === 'done' ? draft.range : undefined

  const title = phase === 'low' ? 'Slide down to your lowest comfortable note' : phase === 'high' ? 'Now slide up to your highest' : 'Your range'
  return (
    <StepShell
      title={title}
      subtitle={phase === 'done' ? 'Here is the range we found. Nothing strained, nothing forced.' : 'Glide on "ooh" and hold the final note for half a second. Stay relaxed.'}
      footer={
        phase === 'done' ? (
          <>
            <ContinueButton onClick={next} />
            <Button size="lg" full variant="surface" icon={<RotateCcw />} onClick={() => { retry(); setActive(true) }}>Try again</Button>
          </>
        ) : (
          <>
            <Button size="lg" full disabled={(phase === 'low' ? low : high) == null || tooNarrow} onClick={lock}>
              {phase === 'low' ? 'Lock in lowest' : 'Lock in highest'}
            </Button>
            {(low != null || high != null) && <Button size="lg" full variant="surface" icon={<RotateCcw />} onClick={retry}>Retry</Button>}
            <SkipButton onClick={() => { setActive(false); if (draft.range) next(); else skipAudio() }}>Skip audio tests</SkipButton>
          </>
        )
      }
    >
      {phase === 'done' && range ? (
        <div className="flex flex-col items-center gap-6">
          <p className="font-mono text-title font-bold tabular-nums">{range.low} - {range.high}</p>
          <KeyboardViz
            from={midiToNote(Math.max(0, noteToMidi(range.low) - 2))}
            to={midiToNote(noteToMidi(range.high) + 2)}
            highlight={noteRange(range.low, range.high)}
            className="w-full"
          />
        </div>
      ) : (
        <div className="flex items-stretch gap-6">
          <div className="surface-2 relative h-72 w-10 shrink-0 rounded-full shadow-inset" role="img" aria-label="Pitch meter">
            {low != null && <span className="absolute inset-x-1 h-0.5 bg-white/70" style={{ bottom: pos(low) }} />}
            {high != null && <span className="absolute inset-x-1 h-0.5 bg-white/70" style={{ bottom: pos(high) }} />}
            {live != null && <span className="absolute left-1/2 size-6 -translate-x-1/2 translate-y-1/2 rounded-full bg-white shadow-glow" style={{ bottom: pos(live) }} />}
          </div>
          <div className="flex flex-1 flex-col items-center justify-between">
            <div className="text-center">
              <p className="font-mono text-display font-bold tabular-nums" aria-live="polite">{live != null ? midiToNote(Math.round(live)) : '--'}</p>
              <p className="text-micro text-fg-2">{live != null ? 'LIVE' : active ? 'LISTENING' : 'TAP MIC'}</p>
            </div>
            <MicButton active={active} onClick={toggle} />
            <div className="w-full text-center text-meta text-fg-2">
              <p>Lowest: <span className="font-mono tabular-nums text-fg">{low != null ? midiToNote(low) : '--'}</span></p>
              <p>Highest: <span className="font-mono tabular-nums text-fg">{high != null ? midiToNote(high) : '--'}</span></p>
              {tooNarrow && <p className="mt-2 text-near">That range is very small. Try gliding higher.</p>}
              {error && <p className="mt-2 text-off">{error}</p>}
            </div>
          </div>
        </div>
      )}
    </StepShell>
  )
}

/* (i) Pitch-match test */
type PitchPhase = 'idle' | 'play' | 'listen' | 'result' | 'done'
export function PitchStep({ draft, update, next }: StepProps) {
  const timbre = useSettings((s) => s.referenceTimbre)
  const [phase, setPhase] = useState<PitchPhase>('idle')
  const [idx, setIdx] = useState(0)
  const [errs, setErrs] = useState<(number | null)[]>([])
  const [targets] = useState<number[]>(() => {
    const r = draft.range ? comfortableFromRange(draft.range) : { low: 'C3', high: 'C4' }
    const lo = noteToMidi(r.low)
    const hi = noteToMidi(r.high)
    return Array.from({ length: 5 }, () => lo + Math.floor(Math.random() * (hi - lo + 1)))
  })
  const winStart = useRef(0)
  const { getHistory, frame } = usePitch(phase === 'play' || phase === 'listen')

  useEffect(() => {
    if (phase !== 'play') return
    playNote(targets[idx], 1.2, { timbre })
    const t = setTimeout(() => { winStart.current = performance.now(); setPhase('listen') }, 1500)
    return () => clearTimeout(t)
  }, [phase, idx, targets, timbre])

  useEffect(() => {
    if (phase !== 'listen') return
    const t = setTimeout(() => {
      const frames = getHistory().filter((f) => f.t >= winStart.current)
      const voiced = frames.filter((f) => f.midi != null)
      let cents: number | null = null
      if (voiced.length >= 6) {
        const sorted = voiced.map((f) => f.midi as number).sort((a, b) => a - b)
        const med = sorted[Math.floor(sorted.length / 2)]
        const shift = Math.round((med - targets[idx]) / 12) * 12 // forgive octave
        const m = scoreMatch(frames, targets[idx] + shift)
        if (typeof m.centsMeanAbs === 'number') cents = Math.round(m.centsMeanAbs)
      }
      setErrs((e) => [...e, cents])
      setPhase('result')
    }, 3000)
    return () => clearTimeout(t)
  }, [phase, idx, targets, getHistory])

  useEffect(() => {
    if (phase !== 'result') return
    const t = setTimeout(() => {
      if (idx >= 4) setPhase('done')
      else { setIdx((i) => i + 1); setPhase('play') }
    }, 1400)
    return () => clearTimeout(t)
  }, [phase, idx])

  useEffect(() => () => stopAll(), [])

  const valid = errs.filter((e): e is number => e != null)
  const mean = valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : null
  const finish = () => {
    if (mean != null) update({ baseline: { ...draft.baseline, pitchCents: mean } })
    next()
  }
  const last = errs[errs.length - 1]

  return (
    <StepShell
      title="Pitch match"
      subtitle="Listen to each note, then sing it back. An octave higher or lower is fine."
      footer={
        phase === 'done' ? <ContinueButton onClick={finish} /> : (
          <>
            {phase === 'idle' && <Button size="lg" full icon={<Volume2 />} onClick={() => { void resumeAudio(); setPhase('play') }}>Start</Button>}
            <SkipButton onClick={next} />
          </>
        )
      }
    >
      <div className="flex flex-col items-center gap-4 pt-4">
        <ProgressBar className="max-w-60" value={(idx + (phase === 'result' || phase === 'done' ? 1 : 0)) / 5} label="Pitch test progress" />
        <p className="font-mono text-meta tabular-nums text-fg-2">{Math.min(idx + 1, 5)} / 5</p>
        <p className="font-mono text-display font-bold tabular-nums" aria-live="polite">
          {phase === 'listen' && frame?.note && frame.clarity > 0.8 ? frame.note : phase === 'idle' ? '--' : phase === 'play' ? 'Listen' : phase === 'listen' ? 'Sing' : ''}
        </p>
        {phase === 'result' && (
          <p className={`flex items-center gap-2 text-body font-semibold ${last == null ? 'text-near' : last <= 25 ? 'text-ok' : last <= 50 ? 'text-near' : 'text-off'}`}>
            {last == null ? 'We could not hear that one' : <><Check className="size-5" aria-hidden />{last} cents off</>}
          </p>
        )}
        {phase === 'done' && (
          <p className="text-center text-body text-fg-2">
            {mean == null ? 'We could not measure this. No problem, your plan will start gently.' : `Average distance: ${mean} cents. Every singer starts somewhere.`}
          </p>
        )}
        <div className="flex gap-2" aria-hidden>
          {errs.map((e, i) => <span key={i} className={`size-2.5 rounded-full ${e == null ? 'bg-fg-3' : e <= 25 ? 'bg-ok' : e <= 50 ? 'bg-near' : 'bg-off'}`} />)}
        </div>
      </div>
    </StepShell>
  )
}

/* (j) Rhythm tap test */
const COUNT_IN = 4
const BEATS = 8
export function RhythmStep({ draft, update, next }: StepProps) {
  const latency = useSettings((s) => s.latencyOffsetMs)
  const m = useMetronome()
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle')
  const [ms, setMs] = useState<number | null>(null)
  const beats = useRef<number[]>([])
  const taps = useRef<number[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const finish = useCallback(() => {
    m.stop()
    const expected = beats.current.slice(COUNT_IN, COUNT_IN + BEATS)
    const r = scoreRhythm(taps.current, expected)
    setMs((r.correct ?? 0) >= 3 ? (r.timingMeanAbsMs ?? null) : null)
    setPhase('done')
  }, [m])

  const start = () => {
    void resumeAudio()
    beats.current = []
    taps.current = []
    setPhase('run')
    m.start(80, 4, undefined, (_b, _t, perf) => {
      beats.current.push(perf)
      if (beats.current.length === COUNT_IN + BEATS) timer.current = setTimeout(finish, 650)
    })
  }
  useEffect(() => () => { clearTimeout(timer.current) }, [])

  const tap = () => { if (phase === 'run') taps.current.push(performance.now() - latency) }
  const n = beats.current.length
  const label = phase === 'idle' ? 'Tap along to the beat' : phase === 'run' ? (n <= COUNT_IN ? 'Get ready' : 'TAP') : 'Done'
  const finishNow = () => { if (ms != null) update({ baseline: { ...draft.baseline, rhythmMs: ms } }); next() }

  return (
    <StepShell
      title="Rhythm test"
      subtitle="Four beats of count-in, then tap the pad on each of the next eight beats."
      footer={
        phase === 'done' ? <ContinueButton onClick={finishNow} /> : (
          <>
            {phase === 'idle' && <Button size="lg" full onClick={start}>Start</Button>}
            <SkipButton onClick={() => { m.stop(); clearTimeout(timer.current); next() }} />
          </>
        )
      }
    >
      <div className="flex flex-col items-center gap-6 pt-4">
        <button
          type="button"
          onPointerDown={tap}
          aria-label="Tap pad"
          className={`flex size-52 select-none items-center justify-center rounded-full text-title font-bold transition duration-100 active:scale-[0.97] ${phase === 'run' && m.beat >= 0 && n > COUNT_IN ? 'bg-accent text-white shadow-glow' : 'surface-2 text-fg-2'}`}
          style={{ touchAction: 'manipulation' }}
        >
          {label}
        </button>
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: COUNT_IN + BEATS }, (_, i) => <span key={i} className={`size-2.5 rounded-full ${i < n ? 'bg-white' : 'bg-white/20'}`} />)}
        </div>
        {phase === 'done' && (
          <p className="text-center text-body text-fg-2">
            {ms == null ? 'We could not read enough taps. No worries, you can retest later.' : <>Average timing error: <span className="font-mono tabular-nums text-fg">{ms} ms</span></>}
          </p>
        )}
        {phase === 'done' && <Button variant="surface" icon={<RotateCcw />} onClick={() => { setPhase('idle'); setMs(null) }}>Try again</Button>}
      </div>
    </StepShell>
  )
}

/* (k) Ear test */
interface Q { a: number; b: number }
export function EarStep({ draft, update, next }: StepProps) {
  const timbre = useSettings((s) => s.referenceTimbre)
  const [qs] = useState<Q[]>(() =>
    Array.from({ length: 5 }, () => {
      const a = 52 + Math.floor(Math.random() * 15)
      const d = (1 + Math.floor(Math.random() * 5)) * (Math.random() < 0.5 ? -1 : 1)
      return { a, b: a + d }
    }),
  )
  const [i, setI] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [picked, setPicked] = useState<'higher' | 'lower' | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const done = i >= qs.length

  const play = useCallback((q: Q) => {
    void resumeAudio()
    playNote(q.a, 0.8, { timbre })
    timers.current.push(setTimeout(() => playNote(q.b, 0.8, { timbre }), 1000))
  }, [timbre])
  useEffect(() => () => { timers.current.forEach(clearTimeout); stopAll() }, [])

  const answer = (v: 'higher' | 'lower') => {
    if (picked || done) return
    const right = (qs[i].b > qs[i].a) === (v === 'higher')
    setPicked(v)
    if (right) setCorrect((c) => c + 1)
    timers.current.push(setTimeout(() => { setPicked(null); setI((x) => x + 1) }, 900))
  }
  const finish = () => { update({ baseline: { ...draft.baseline, earScore: correct / qs.length } }); next() }
  const q = qs[Math.min(i, qs.length - 1)]
  const wasRight = picked != null && (q.b > q.a) === (picked === 'higher')

  return (
    <StepShell
      title="Ear test"
      subtitle="You will hear two notes. Was the second higher or lower?"
      footer={done ? <ContinueButton onClick={finish} /> : <SkipButton onClick={next} />}
    >
      {done ? (
        <div className="flex flex-col items-center gap-3 pt-6 text-center">
          <p className="font-mono text-display font-bold tabular-nums">{correct}/{qs.length}</p>
          <p className="text-body text-fg-2">{correct >= 4 ? 'Sharp ears.' : 'Ears are trainable. We will build on this.'}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 pt-4">
          <p className="font-mono text-meta tabular-nums text-fg-2">{i + 1} / {qs.length}</p>
          <Button variant="surface" size="lg" icon={<Volume2 />} onClick={() => play(q)}>Play notes</Button>
          <div className="grid w-full grid-cols-2 gap-3">
            <Button size="lg" variant="surface" onClick={() => answer('higher')} disabled={!!picked}>Higher</Button>
            <Button size="lg" variant="surface" onClick={() => answer('lower')} disabled={!!picked}>Lower</Button>
          </div>
          <p className={`h-6 text-body font-semibold ${wasRight ? 'text-ok' : 'text-near'}`} aria-live="polite">
            {picked ? (wasRight ? 'Correct' : q.b > q.a ? 'It was higher' : 'It was lower') : ''}
          </p>
        </div>
      )}
    </StepShell>
  )
}

