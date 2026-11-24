import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Volume2, X } from 'lucide-react'
import { chordNotes, getAudioContext, intervalName, midiToNote, playChord, playNote, playSequence, resumeAudio } from '@/audio'
import type { ChordQuality } from '@/audio'
import { seededRng } from '@/engine'
import type { Rng } from '@/engine'
import { useSettings } from '@/store'
import type { Mechanic } from '@/types'
import { Button, cn } from '@/ui'
import { buzz, type RunnerProps } from '../shared'

interface Q { answer: number; play: () => void; explain: string }

const CHORD_Q = (name: string): ChordQuality => {
  const n = name.toLowerCase()
  if (/(major 7|maj7|maj 7)/.test(n)) return 'maj7'
  if (/(minor 7|min7|min 7)/.test(n)) return 'min7'
  if (/(dominant|^7$|7th)/.test(n)) return '7'
  if (n.includes('dim')) return 'dim'
  if (n.includes('aug')) return 'aug'
  if (n.includes('sus2')) return 'sus2'
  if (n.includes('sus4')) return 'sus4'
  if (n.includes('min')) return 'min'
  return 'maj'
}
const SCALES: [RegExp, number[]][] = [
  [/harmonic/, [0, 2, 3, 5, 7, 8, 11, 12]],
  [/melodic/, [0, 2, 3, 5, 7, 9, 11, 12]],
  [/pent/, [0, 2, 4, 7, 9, 12]],
  [/blues/, [0, 3, 5, 6, 7, 10, 12]],
  [/whole/, [0, 2, 4, 6, 8, 10, 12]],
  [/chrom/, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
  [/dorian/, [0, 2, 3, 5, 7, 9, 10, 12]],
  [/mixo/, [0, 2, 4, 5, 7, 9, 10, 12]],
  [/minor/, [0, 2, 3, 5, 7, 8, 10, 12]],
  [/major|ionian/, [0, 2, 4, 5, 7, 9, 11, 12]],
]
const scaleOf = (name: string) => SCALES.find(([r]) => r.test(name.toLowerCase()))?.[1] ?? SCALES[SCALES.length - 1][1]
const semisOf = (name: string): number | null => {
  for (let s = 0; s <= 12; s++) if (intervalName(s).toLowerCase() === name.trim().toLowerCase()) return s
  return null
}

function makeQuestion(mech: Extract<Mechanic, { kind: 'ear' }>, level: number, rng: Rng, prev: number, qi: number, timbre: 'piano' | 'voice' | 'sine'): Q {
  const opts = mech.options
  const pick = () => {
    let a = Math.floor(rng() * opts.length)
    if (opts.length > 1 && a === prev) a = (a + 1 + Math.floor(rng() * (opts.length - 1))) % opts.length
    return a
  }
  const root = 48 + Math.floor(rng() * 13) // C3..C4
  const answer = pick()
  const name = opts[answer]
  const lower = name.toLowerCase()
  switch (mech.mode) {
    case 'interval': {
      let semis: number
      if (lower === 'same') semis = 0
      else if (lower === 'different') semis = (qi < mech.questions / 2 ? 2 + Math.floor(rng() * 5) : 1 + Math.floor(rng() * 3)) * (rng() < 0.5 ? 1 : -1)
      else semis = semisOf(name) ?? 7
      const a = root, b = root + semis
      return {
        answer,
        play: () => { playSequence([midiToNote(a), midiToNote(b)], 80, { timbre }) },
        explain: lower === 'same' ? `Both notes were ${midiToNote(a)}.` : lower === 'different' ? `${midiToNote(a)} then ${midiToNote(b)}: ${Math.abs(semis)} semitone${Math.abs(semis) === 1 ? '' : 's'} apart.` : `${midiToNote(a)} up to ${midiToNote(b)} is a ${intervalName(semis)} (${semis} semitones).`,
      }
    }
    case 'higher-lower': {
      const dir = lower.includes('high') ? 1 : lower.includes('low') ? -1 : 0
      const maxD = level <= 1 ? 7 : level === 2 ? 5 : 3
      const minD = level <= 1 ? 3 : level === 2 ? 2 : 1
      const d = dir === 0 ? 0 : (minD + Math.floor(rng() * (maxD - minD + 1))) * dir
      return {
        answer,
        play: () => { playSequence([midiToNote(root), midiToNote(root + d)], 80, { timbre }) },
        explain: d === 0 ? 'The two notes were the same.' : `The second note (${midiToNote(root + d)}) was ${d > 0 ? 'higher' : 'lower'} than the first (${midiToNote(root)}).`,
      }
    }
    case 'chord': {
      const q = CHORD_Q(name)
      const notes = chordNotes(midiToNote(root), q)
      return { answer, play: () => playChord(notes, 1.8, { timbre }), explain: `That was ${name}: ${notes.join(' - ')}.` }
    }
    case 'scale': {
      const sc = scaleOf(name)
      const notes = sc.map((s) => midiToNote(root + s))
      return { answer, play: () => { playSequence(notes, 150, { timbre }) }, explain: `That was a ${name.toLowerCase()} scale starting on ${notes[0]}.` }
    }
    case 'beat-count': {
      const n = Math.max(1, parseInt(name, 10) || 4)
      return {
        answer,
        play: () => {
          const ctx = getAudioContext()
          void ctx.resume()
          const t0 = ctx.currentTime + 0.1
          for (let i = 0; i < n; i++) playNote(84, 0.08, { when: t0 + i * 0.55, timbre: 'sine', gain: 0.45 })
        },
        explain: `You heard ${n} clicks.`,
      }
    }
  }
}

const PROMPT: Record<string, string> = {
  interval: 'What interval was that?',
  chord: 'What kind of chord?',
  'higher-lower': 'Was the second note...',
  scale: 'Which scale was that?',
  'beat-count': 'How many beats did you hear?',
}

export default function EarRunner({ exercise, mech, onFinish, onProgress }: RunnerProps<'ear'>) {
  const settings = useSettings()
  const rng = useMemo(() => seededRng(Date.now()), [])
  const [qi, setQi] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const prev = useRef(-1)
  const q = useMemo(() => {
    const nq = makeQuestion(mech, exercise.level, rng, prev.current, qi, settings.referenceTimbre)
    return nq
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qi])
  useEffect(() => { prev.current = q.answer }, [q])
  useEffect(() => {
    let dead = false
    const id = setTimeout(() => { void resumeAudio().then(() => { if (!dead) q.play() }) }, 450)
    return () => { dead = true; clearTimeout(id) }
  }, [q])

  const answer = (i: number) => {
    if (picked != null) return
    setPicked(i)
    const ok = i === q.answer
    if (ok) setCorrect((c) => c + 1)
    buzz(settings.haptics, ok ? 12 : [30, 40, 30])
  }
  const next = () => {
    const done = qi + 1 >= mech.questions
    onProgress((qi + 1) / mech.questions)
    if (done) {
      const total = mech.questions
      onFinish({ score: Math.round((correct / total) * 100), metrics: { correct, total } })
    } else { setQi(qi + 1); setPicked(null) }
  }

  const ok = picked === q.answer
  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="text-center">
        <p className="text-meta text-fg-2 font-mono">Question {qi + 1} of {mech.questions}</p>
        <p className="text-section mt-1 font-semibold">{PROMPT[mech.mode] ?? 'What did you hear?'}</p>
      </div>
      <div className="flex justify-center">
        <Button variant="white" size="lg" icon={<Volume2 />} onClick={() => q.play()} aria-label="Play the sound again">Play again</Button>
      </div>
      <div className={cn('grid gap-2', mech.options.length > 4 ? 'grid-cols-2' : 'grid-cols-1')}>
        {mech.options.map((o, i) => {
          const state = picked == null ? 'idle' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim'
          return (
            <button
              key={o}
              type="button"
              disabled={picked != null}
              onClick={() => answer(i)}
              className={cn(
                'text-body flex min-h-14 items-center justify-between gap-2 rounded-lg border px-4 font-semibold transition duration-200 active:scale-[0.97]',
                state === 'idle' && 'surface-2 border-line',
                state === 'right' && 'border-ok bg-ok/15 text-ok',
                state === 'wrong' && 'border-off bg-off/15 text-off',
                state === 'dim' && 'surface-1 border-line text-fg-3',
              )}
            >
              <span>{o}</span>
              {state === 'right' && <Check className="size-5" aria-label="Correct" />}
              {state === 'wrong' && <X className="size-5" aria-label="Not this one" />}
            </button>
          )
        })}
      </div>
      <div className="min-h-16" aria-live="polite">
        {picked != null && (
          <div className="surface-1 border-line rounded-xl border p-4">
            <p className={cn('text-body font-semibold', ok ? 'text-ok' : 'text-fg')}>{ok ? 'Nice ear.' : 'Not quite, and that is how ears grow.'}</p>
            <p className="text-meta text-fg-2 mt-1">{q.explain}</p>
          </div>
        )}
      </div>
      {picked != null && <Button variant="accent" size="lg" full onClick={next}>{qi + 1 >= mech.questions ? 'See results' : 'Next'}</Button>}
    </div>
  )
}
