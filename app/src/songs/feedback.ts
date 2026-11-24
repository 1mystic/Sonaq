/** Per-phrase scoring of a sung take against the reference melody. Pure. */
import type { FeedbackItem } from '../archive/types'
import type { Phrase } from './types'

export interface SungFrame {
  /** Song time in seconds (latency already applied). */
  songSec: number
  /** Fractional MIDI, null when unvoiced. */
  midi: number | null
}

export interface PhraseReport {
  index: number
  start: number
  end: number
  inTunePct: number
  coveragePct: number
  score: number
  /** Median onset offset against the reference note, ms (positive = late). */
  timingMs: number | null
  /** Pitch trend over the phrase in cents per second (negative = sagging). */
  driftCentsPerSec: number | null
  /** Mean signed error in cents (negative = flat). */
  biasCents: number | null
}

export interface TakeReport {
  score: number
  inTunePct: number
  coveragePct: number
  timingMs: number | null
  /** Offset on notes that fall on the beat grid, ms. */
  gridMs: number | null
  driftCentsPerSec: number | null
  biasCents: number | null
  octaveSlips: number
  phrases: PhraseReport[]
  items: FeedbackItem[]
}

export interface ScoreOpts {
  beats: number[]
  /** Semitones the user is singing above the original key. */
  transpose: number
  /** In-tune window in cents (default 35). */
  windowCents?: number
}

const median = (a: number[]) => {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y)
  return s[Math.floor(s.length / 2)]
}
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0)

function slope(xs: number[], ys: number[]): number {
  const mx = mean(xs)
  const my = mean(ys)
  let n = 0
  let d = 0
  for (let i = 0; i < xs.length; i++) {
    n += (xs[i] - mx) * (ys[i] - my)
    d += (xs[i] - mx) ** 2
  }
  return d > 0 ? n / d : 0
}

export function scoreTake(frames: SungFrame[], phrases: Phrase[], opts: ScoreOpts): TakeReport {
  const win = opts.windowCents ?? 35
  const sorted = [...frames].sort((a, b) => a.songSec - b.songSec)
  const reports: PhraseReport[] = []
  const allErr: { t: number; cents: number; ref: number }[] = []
  const timings: number[] = []
  const gridOffsets: number[] = []
  let hitsW = 0
  let expected = 0
  let voiced = 0
  let octave = 0

  phrases.forEach((ph, index) => {
    let pHit = 0
    let pExp = 0
    let pVoiced = 0
    const errs: { t: number; cents: number }[] = []
    const pTimings: number[] = []
    for (const note of ph.notes) {
      const ref = note.midi + opts.transpose
      const from = note.start + 0.12
      const inNote = sorted.filter((f) => f.songSec >= from && f.songSec <= note.end)
      const dt = inNote.length > 1 ? Math.max(0.01, (inNote[inNote.length - 1].songSec - inNote[0].songSec) / (inNote.length - 1)) : 0.02
      const expFrames = Math.max(1, Math.round((note.end - from) / dt))
      pExp += expFrames
      for (const f of inNote) {
        if (f.midi === null) continue
        pVoiced++
        const d = f.midi - ref
        const k = Math.round(d / 12)
        const e = d - 12 * k
        const cents = e * 100
        errs.push({ t: f.songSec, cents })
        allErr.push({ t: f.songSec, cents, ref })
        if (Math.abs(cents) <= win) {
          if (k === 0) pHit += 1
          else {
            pHit += 0.5
            octave++
          }
        }
      }
      // onset: first voiced frame near the note start that is roughly on pitch
      const onset = sorted.find((f) => f.midi !== null && f.songSec >= note.start - 0.25 && f.songSec <= note.start + 0.6 && Math.abs(((f.midi as number) - ref + 6) % 12 - 6) < 1.5)
      if (onset) {
        const off = (onset.songSec - note.start) * 1000
        pTimings.push(off)
        timings.push(off)
        const nearest = opts.beats.reduce((b, t) => (Math.abs(t - note.start) < Math.abs(b - note.start) ? t : b), Infinity)
        if (Math.abs(nearest - note.start) < 0.08) gridOffsets.push((onset.songSec - nearest) * 1000)
      }
    }
    hitsW += pHit
    expected += pExp
    voiced += pVoiced
    const span = errs.length ? errs[errs.length - 1].t - errs[0].t : 0
    reports.push({
      index,
      start: ph.start,
      end: ph.end,
      inTunePct: pVoiced ? Math.round((pHit / pVoiced) * 100) : 0,
      coveragePct: pExp ? Math.min(100, Math.round((pVoiced / pExp) * 100)) : 0,
      score: pExp ? Math.min(100, Math.round((pHit / pExp) * 100)) : 0,
      timingMs: pTimings.length ? Math.round(median(pTimings)) : null,
      driftCentsPerSec: errs.length > 10 && span > 1.2 ? Math.round(slope(errs.map((e) => e.t), errs.map((e) => e.cents))) : null,
      biasCents: errs.length ? Math.round(mean(errs.map((e) => e.cents))) : null,
    })
  })

  const biasCents = allErr.length ? Math.round(mean(allErr.map((e) => e.cents))) : null
  const timingMs = timings.length ? Math.round(median(timings)) : null
  const gridMs = gridOffsets.length >= 2 ? Math.round(median(gridOffsets)) : null
  const withDrift = reports.map((r) => r.driftCentsPerSec).filter((d): d is number => d !== null)
  const driftCentsPerSec = withDrift.length ? Math.round(mean(withDrift)) : null
  const report: TakeReport = {
    score: expected ? Math.min(100, Math.round((hitsW / expected) * 100)) : 0,
    inTunePct: voiced ? Math.round((hitsW / voiced) * 100) : 0,
    coveragePct: expected ? Math.min(100, Math.round((voiced / expected) * 100)) : 0,
    timingMs,
    gridMs,
    driftCentsPerSec,
    biasCents,
    octaveSlips: octave,
    phrases: reports,
    items: [],
  }

  // ---- written feedback ----
  const items: FeedbackItem[] = []
  const refs = allErr.map((e) => e.ref).sort((a, b) => a - b)
  if (refs.length > 20) {
    const hiCut = refs[Math.floor(refs.length * 0.7)]
    const loCut = refs[Math.floor(refs.length * 0.3)]
    const hi = allErr.filter((e) => e.ref >= hiCut && e.ref > loCut)
    const lo = allErr.filter((e) => e.ref <= loCut && e.ref < hiCut)
    if (hi.length > 8 && mean(hi.map((e) => e.cents)) < -25)
      items.push({ tone: 'tip', title: 'The high notes run flat', detail: 'Your top notes land under the target. Think of the pitch as "up and over" and keep the breath moving.', suggestedExerciseIds: ['tech-head-ooh-octave', 'tech-hum-scale-5note'] })
    if (lo.length > 8 && mean(lo.map((e) => e.cents)) < -25 && !items.length)
      items.push({ tone: 'tip', title: 'The low notes sag', detail: 'Low notes drift under the target. Support with steady air and avoid pushing down on the sound.', suggestedExerciseIds: ['tech-chest-low-sustain'] })
  }
  if (!items.length && biasCents !== null && voiced > 20) {
    if (biasCents <= -25) items.push({ tone: 'tip', title: 'You are running flat', detail: `On average you sit about ${Math.abs(biasCents)} cents under the line. Raise the target in your head and keep posture tall.`, suggestedExerciseIds: ['tech-hum-scale-5note', 'tech-hum-ng-sustain'] })
    else if (biasCents >= 25) items.push({ tone: 'tip', title: 'You are running sharp', detail: `On average you sit about ${biasCents} cents over the line. Relax the throat and sing a little softer.`, suggestedExerciseIds: ['tech-hum-ng-sustain', 'mus-match-single'] })
  }
  if (driftCentsPerSec !== null && driftCentsPerSec <= -12)
    items.push({ tone: 'tip', title: 'Pitch sags through long phrases', detail: `It drops about ${Math.abs(driftCentsPerSec)} cents per second as you sing. Take a fuller breath before the phrase and pace it.`, suggestedExerciseIds: ['tech-hum-ng-sustain', 'tech-breath-appoggio-support'] })
  else if (driftCentsPerSec !== null && driftCentsPerSec >= 12)
    items.push({ tone: 'tip', title: 'Pitch creeps up through phrases', detail: 'You rise as the phrase goes on. Keep the effort level the same from first note to last.', suggestedExerciseIds: ['tech-hum-ng-sustain'] })
  const t = gridMs ?? timingMs
  if (t !== null && t >= 80) items.push({ tone: 'tip', title: 'You land behind the beat', detail: `Your entries are about ${t} ms late. Start the breath earlier so the note arrives on the click.`, suggestedExerciseIds: ['mus-pulse-quarter-tap', 'mus-eighths-tap'] })
  else if (t !== null && t <= -80) items.push({ tone: 'tip', title: 'You jump ahead of the beat', detail: `Your entries are about ${Math.abs(t)} ms early. Wait for the click, then sing.`, suggestedExerciseIds: ['mus-pulse-quarter-tap'] })
  if (report.coveragePct < 55 && expected > 0)
    items.push({ tone: 'tip', title: 'Some notes were missed', detail: 'Parts of the melody had no clear pitch. Go back to Listen or Slow down, then try again a little louder and closer to the mic.', suggestedExerciseIds: ['mus-match-single'] })
  if (octave > Math.max(6, voiced * 0.15))
    items.push({ tone: 'tip', title: 'Some notes were an octave away', detail: 'The shape was right but the octave was different. Try the transpose control so the line sits in your range.' })
  if (report.inTunePct >= 80 && voiced > 20) items.push({ tone: 'strength', title: 'Steady, accurate pitch', detail: `${report.inTunePct}% of what you sang was within ${win} cents of the line.` })
  else if (report.inTunePct >= 55 && voiced > 20 && !items.length) items.push({ tone: 'strength', title: 'You are following the melody', detail: 'The shape is there. Keep looping this part to tighten the pitch.' })
  report.items = items.slice(0, 4)
  return report
}
