import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ArrowRight, CheckCircle2, Eye, Headphones, RotateCcw, XCircle } from 'lucide-react'
import { getAudioContext, playNote, resumeAudio, stopAll } from '@/audio'
import { Button, Card, Chip, Stars, cn } from '@/ui'
import { mod12, nameOf, parseSteps, pcName, pretty, sargamOf, toMidi } from '@/content/keys'
import type { KeysMcqItem, Clef } from '@/content/keys'
import type { KeyInput, KeyboardHandle } from './PlayKeyboard'
import { useOnKey } from './PlayKeyboard'
import { Staff } from './Staff'
import type { SeqItem } from '@/content/keys'

type Status = { kind: 'next' | 'good' | 'bad' | 'done'; text: string }

function StatusLine({ s }: { s: Status | null }) {
  if (!s) return null
  const tone = s.kind === 'bad' ? 'text-off' : s.kind === 'good' || s.kind === 'done' ? 'text-ok' : 'text-fg-2'
  return (
    <p className={cn('flex min-h-6 items-start gap-2 text-body font-medium', tone)} aria-live="polite">
      {s.kind === 'bad' ? <XCircle className="mt-0.5 size-[18px] shrink-0" aria-hidden /> : s.kind === 'next' ? <ArrowRight className="mt-0.5 size-[18px] shrink-0" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-[18px] shrink-0" aria-hidden />}
      <span>{s.text}</span>
    </p>
  )
}

/** Schedules a list of timed MIDI notes on the audio clock; returns stop(). `on` fires in time with each note for highlighting. */
export function scheduleNotes(
  events: { m: number[]; at: number; dur: number; gain?: number; i?: number }[],
  hooks: { on?: (e: { m: number[]; i?: number }) => void; off?: (e: { m: number[]; i?: number }) => void; end?: () => void; endAt?: number },
): () => void {
  void resumeAudio()
  const ctx = getAudioContext()
  const t0 = ctx.currentTime + 0.08
  const timers: ReturnType<typeof setTimeout>[] = []
  events.forEach((e) => {
    e.m.forEach((m) => playNote(m, e.dur, { when: t0 + e.at, gain: e.gain ?? 0.55 / Math.sqrt(e.m.length) }))
    timers.push(setTimeout(() => hooks.on?.(e), (e.at + 0.08) * 1000))
    timers.push(setTimeout(() => hooks.off?.(e), (e.at + 0.08 + e.dur * 0.9) * 1000))
  })
  const end = hooks.endAt ?? Math.max(0, ...events.map((e) => e.at + e.dur))
  timers.push(setTimeout(() => hooks.end?.(), (end + 0.2) * 1000))
  return () => { timers.forEach(clearTimeout); stopAll() }
}

/* ---------------- play task ---------------- */
export function PlayDrill({ seq, fingers, input, kb, onDone, prompt }: { seq: string; fingers?: string; input: KeyInput; kb: RefObject<KeyboardHandle | null>; onDone?: (stars: number) => void; prompt?: string }) {
  const steps = useMemo(() => parseSteps(seq, fingers), [seq, fingers])
  const [i, setI] = useState(0)
  const [got, setGot] = useState<number[]>([])
  const [miss, setMiss] = useState(0)
  const [done, setDone] = useState(false)
  const [guide, setGuide] = useState(true)
  const [anyOct, setAnyOct] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [lastBad, setLastBad] = useState<string | null>(null)
  const [stars, setStars] = useState(0)
  const stopRef = useRef<(() => void) | null>(null)

  // reset when the sequence changes
  useEffect(() => { setI(0); setGot([]); setMiss(0); setDone(false); setLastBad(null); setStars(0) }, [seq])

  useEffect(() => {
    const st = steps[i]
    if (!st || done || playing) { kb.current?.setHint([]); return }
    const left = st.notes.filter((n) => !got.includes(n))
    kb.current?.setHint(guide ? left : [], guide && st.finger ? new Map([[st.notes[0], st.finger]]) : null)
  }, [i, got, guide, done, playing, steps, kb])
  useEffect(() => () => { stopRef.current?.(); kb.current?.setHint([]) }, [kb])

  useOnKey(input, (m) => {
    if (done || playing) return
    const st = steps[i]
    if (!st) return
    const match = st.notes.find((n) => !got.includes(n) && (anyOct ? mod12(n - m) === 0 : n === m))
    if (match !== undefined) {
      kb.current?.flash(m, 'good')
      setLastBad(null)
      const ng = [...got, match]
      if (ng.length === st.notes.length) {
        setGot([])
        if (i + 1 >= steps.length) {
          const s = miss === 0 ? 3 : miss <= 3 ? 2 : 1
          setDone(true); setStars(s); onDone?.(s)
        } else setI(i + 1)
      } else setGot(ng)
    } else if (!st.notes.includes(m)) {
      setMiss((x) => x + 1)
      kb.current?.flash(m, 'bad')
      setLastBad(`That was ${pretty(pcName(m))}. Look for ${st.text}${guide ? ' (the lit key)' : ''}.`)
    }
  })

  const restart = () => { setI(0); setGot([]); setMiss(0); setDone(false); setLastBad(null); setStars(0) }
  const listen = () => {
    if (playing) return
    setPlaying(true)
    let t = 0
    const ev = steps.map((s, idx) => { const e = { m: s.notes, at: t, dur: 0.5, i: idx }; t += s.notes.length > 1 ? 0.75 : 0.52; return e })
    stopRef.current = scheduleNotes(ev, {
      on: (e) => { setI(e.i ?? 0); e.m.forEach((n) => kb.current?.show(n, true)) },
      off: (e) => e.m.forEach((n) => kb.current?.show(n, false)),
      end: () => { setPlaying(false); setI(0) },
      endAt: t,
    })
  }

  const st = steps[i]
  const status: Status | null = done
    ? { kind: 'done', text: stars === 3 ? 'Perfect!' : stars === 2 ? 'Nicely done!' : 'Done. Try again for more stars.' }
    : lastBad
      ? { kind: 'bad', text: lastBad }
      : st
        ? { kind: 'next', text: `Step ${i + 1} of ${steps.length}: play ${st.text}${st.notes.length > 1 ? ' together' : ''}${st.finger ? ` with finger ${st.finger}` : ''}` }
        : null

  return (
    <div className="space-y-4">
      {prompt && <p className="text-body text-fg-2">{prompt}</p>}
      <div className="flex flex-wrap gap-2" role="list" aria-label="Notes to play">
        {steps.map((s, idx) => {
          const ok = idx < i || done
          const cur = idx === i && !done
          return (
            <span
              key={idx}
              role="listitem"
              className={cn(
                'inline-flex min-w-11 flex-col items-center justify-center rounded-sm border px-2.5 py-1.5 text-body font-semibold transition-colors',
                cur ? 'bg-accent border-line-strong text-on-accent shadow-glow' : ok ? 'surface-2 border-ok/40 text-ok' : 'surface-2 text-fg-2',
              )}
            >
              <span>{s.text}</span>
              {s.finger && <small className={cn('font-mono text-micro', cur ? 'text-on-accent' : 'text-fg-3')}>{s.finger}</small>}
            </span>
          )
        })}
      </div>
      <StatusLine s={status} />
      {done && (
        <div className="flex items-center gap-3">
          <Stars value={stars} />
          <span className="font-mono text-meta tabular-nums text-fg-2">{miss} wrong {miss === 1 ? 'key' : 'keys'}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="surface" icon={<Headphones />} onClick={listen} disabled={playing}>Listen first</Button>
        <Button size="sm" variant={done ? 'accent' : 'surface'} icon={<RotateCcw />} onClick={restart}>{done ? 'Play again' : 'Restart'}</Button>
        <Chip selected={guide} onClick={() => setGuide((g) => !g)}>Light up next key</Chip>
        <Chip selected={anyOct} onClick={() => setAnyOct((g) => !g)}>Any octave</Chip>
      </div>
    </div>
  )
}

/* ---------------- staff-reading quiz ---------------- */
export function NoteQuiz({ pool, clef, count, input, kb, onDone }: { pool: string; clef: Clef; count: number; input: KeyInput; kb: RefObject<KeyboardHandle | null>; onDone?: (stars: number) => void }) {
  const notes = useMemo(() => pool.split(/\s+/).filter(Boolean), [pool])
  const [cur, setCur] = useState('C4')
  const [n, setN] = useState(0)
  const [score, setScore] = useState(0)
  const [tries, setTries] = useState(0)
  const [anyOct, setAnyOct] = useState(true)
  const [wait, setWait] = useState(false)
  const [msg, setMsg] = useState<Status>({ kind: 'next', text: 'Play this note on the keyboard.' })
  const [done, setDone] = useState(false)
  const [stars, setStars] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prev = useRef('')

  const ask = () => {
    let c = cur
    do { c = notes[Math.floor(Math.random() * notes.length)] } while (c === prev.current && notes.length > 1)
    prev.current = c
    setCur(c); setTries(0); kb.current?.setHint([])
    setMsg({ kind: 'next', text: 'Play this note on the keyboard.' })
    const m = toMidi(c); if (m != null) kb.current?.centerOn(m)
  }
  useEffect(() => { ask(); return () => { if (timer.current) clearTimeout(timer.current); kb.current?.setHint([]) } }, [pool]) // eslint-disable-line react-hooks/exhaustive-deps

  useOnKey(input, (m) => {
    if (done || wait) return
    const t = toMidi(cur)
    if (t == null) return
    const ok = anyOct ? mod12(t - m) === 0 : t === m
    if (ok) {
      kb.current?.flash(m, 'good')
      const ns = tries === 0 ? score + 1 : score
      setScore(ns)
      setMsg({ kind: 'good', text: `Yes, that is ${pretty(cur.replace(/-?\d+$/, ''))}.` })
      const nn = n + 1
      setN(nn); setWait(true)
      timer.current = setTimeout(() => {
        setWait(false)
        if (nn >= count) {
          const r = ns / count, s = r >= 0.9 ? 3 : r >= 0.6 ? 2 : 1
          setDone(true); setStars(s); onDone?.(s)
        } else ask()
      }, 650)
    } else {
      setTries((x) => x + 1)
      kb.current?.flash(m, 'bad')
      setMsg({ kind: 'bad', text: `Not quite, that was ${pretty(pcName(m))}. Try again.` })
    }
  })

  const item: SeqItem[] = useMemo(() => [{ n: cur, d: 4, m: toMidi(cur) }], [cur])
  const again = () => { setN(0); setScore(0); setDone(false); setStars(0); ask() }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-meta tabular-nums text-fg-2">Note {Math.min(n + 1, count)} of {count}</span>
        <span className="font-mono text-meta tabular-nums text-fg-2">{score} correct first time</span>
      </div>
      <div className="surface-2 rounded-lg p-3">
        <Staff items={item} clef={clef} noteW={44} className="mx-auto max-w-[200px]" label={`Read this note in the ${clef} clef`} />
      </div>
      <StatusLine s={done ? { kind: 'done', text: `${score} / ${count} first time` } : msg} />
      {done && <Stars value={stars} />}
      <div className="flex flex-wrap items-center gap-2">
        <Chip selected={anyOct} onClick={() => setAnyOct((v) => !v)}>Any octave counts</Chip>
        {!done ? (
          <Button size="sm" variant="surface" icon={<Eye />} onClick={() => { setTries((x) => x + 1); const m = toMidi(cur); if (m != null) { kb.current?.setHint([m]); setMsg({ kind: 'next', text: `It is ${pretty(cur)}. Play it to continue.` }) } }}>Show me</Button>
        ) : (
          <Button size="sm" icon={<RotateCcw />} onClick={again}>New round</Button>
        )}
      </div>
    </div>
  )
}

/* ---------------- note-finding drill: name -> key ---------------- */
export function NoteFinder({ input, kb, mode, count = 10 }: { input: KeyInput; kb: RefObject<KeyboardHandle | null>; mode: 'names' | 'sargam'; count?: number }) {
  const [target, setTarget] = useState(60)
  const [n, setN] = useState(0)
  const [score, setScore] = useState(0)
  const [tries, setTries] = useState(0)
  const [done, setDone] = useState(false)
  const [wait, setWait] = useState(false)
  const [msg, setMsg] = useState<Status>({ kind: 'next', text: 'Find and press this key.' })
  const prev = useRef(-1)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ask = () => {
    let m = 60
    do { m = 48 + Math.floor(Math.random() * 25) } while (m === prev.current)
    prev.current = m
    setTarget(m); setTries(0); kb.current?.setHint([]); kb.current?.centerOn(m)
    setMsg({ kind: 'next', text: 'Find and press this key.' })
  }
  useEffect(() => { ask(); return () => { if (timer.current) clearTimeout(timer.current); kb.current?.setHint([]) } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useOnKey(input, (m) => {
    if (done || wait) return
    if (mod12(m) === mod12(target)) {
      kb.current?.flash(m, 'good')
      const ns = tries === 0 ? score + 1 : score
      setScore(ns)
      setMsg({ kind: 'good', text: `Yes, ${pretty(nameOf(m))}.` })
      const nn = n + 1
      setN(nn); setWait(true)
      timer.current = setTimeout(() => { setWait(false); if (nn >= count) setDone(true); else ask() }, 600)
    } else {
      setTries((x) => x + 1)
      kb.current?.flash(m, 'bad')
      setMsg({ kind: 'bad', text: `That was ${pretty(pcName(m))}. Try again.` })
    }
  })
  const label = mode === 'sargam' ? sargamOf(target) : pretty(pcName(target))
  const stars = score / count >= 0.9 ? 3 : score / count >= 0.6 ? 2 : 1
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-meta tabular-nums text-fg-2">Note {Math.min(n + 1, count)} of {count}</span>
        <span className="font-mono text-meta tabular-nums text-fg-2">{score} correct first time</span>
      </div>
      <div className="surface-2 flex flex-col items-center rounded-lg py-6">
        <span className="text-display font-bold">{label}</span>
        <span className="text-meta text-fg-2">{mode === 'sargam' ? `Sa = C, that is ${pretty(pcName(target))}` : `Sargam ${sargamOf(target)}`}</span>
      </div>
      <StatusLine s={done ? { kind: 'done', text: `${score} / ${count} first time` } : msg} />
      {done && <Stars value={stars} />}
      <div className="flex flex-wrap gap-2">
        {!done && <Button size="sm" variant="surface" icon={<Eye />} onClick={() => { setTries((x) => x + 1); kb.current?.setHint([target]) }}>Show me</Button>}
        {done && <Button size="sm" icon={<RotateCcw />} onClick={() => { setN(0); setScore(0); setDone(false); ask() }}>New round</Button>}
      </div>
    </div>
  )
}

/* ---------------- multiple choice ---------------- */
export function McqBlock({ items, onDone }: { items: KeysMcqItem[]; onDone?: (stars: number) => void }) {
  const [picked, setPicked] = useState<(number | null)[]>(() => items.map(() => null))
  const [first, setFirst] = useState<(boolean | null)[]>(() => items.map(() => null))
  const [answered, setAnswered] = useState<boolean[]>(() => items.map(() => false))
  const [stars, setStars] = useState(0)
  const choose = (qi: number, oi: number) => {
    if (answered[qi]) return
    const right = oi === items[qi].answer
    setPicked((p) => p.map((v, k) => (k === qi ? oi : v)))
    const nf = first.map((v, k) => (k === qi && v === null ? right : v))
    setFirst(nf)
    if (right) {
      const na = answered.map((v, k) => (k === qi ? true : v))
      setAnswered(na)
      if (na.every(Boolean)) {
        const c = nf.filter(Boolean).length
        const s = c === items.length ? 3 : c >= items.length - 1 ? 2 : 1
        setStars(s); onDone?.(s)
      }
    }
  }
  return (
    <div className="space-y-6">
      {items.map((it, qi) => (
        <div key={qi}>
          <p className="text-body font-semibold">{qi + 1}. {it.q}</p>
          <div className="mt-3 flex flex-col gap-2">
            {it.options.map((o, oi) => {
              const p = picked[qi] === oi
              const right = p && oi === it.answer
              const wrong = p && oi !== it.answer
              return (
                <button
                  key={oi}
                  type="button"
                  disabled={answered[qi]}
                  onClick={() => choose(qi, oi)}
                  aria-pressed={p}
                  className={cn('surface-1 interactive flex min-h-12 w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-body font-medium', right ? 'border-ok' : wrong ? 'border-off' : 'border-transparent', answered[qi] && !right && 'opacity-50')}
                >
                  <span className="flex-1">{o}</span>
                  {right && <CheckCircle2 className="size-5 text-ok" aria-label="Correct" />}
                  {wrong && <XCircle className="size-5 text-off" aria-label="Not quite" />}
                </button>
              )
            })}
          </div>
          {picked[qi] !== null && <p className={cn('mt-2 text-meta', picked[qi] === it.answer ? 'text-ok' : 'text-near')}>{picked[qi] === it.answer ? 'Correct. ' : 'Not quite. '}<span className="text-fg-2">{it.explain}</span></p>}
        </div>
      ))}
      {stars > 0 && (
        <Card className="flex items-center gap-3">
          <Stars value={stars} />
          <span className="text-body font-semibold">{first.filter(Boolean).length} of {items.length} right first time</span>
        </Card>
      )}
    </div>
  )
}
