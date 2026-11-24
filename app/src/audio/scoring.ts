import type { ExerciseMetrics, PitchFrame } from '../types'
import { midiToNote } from './notes'

export type Scored = ExerciseMetrics & { score: number }

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x))
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0)
const round1 = (x: number) => Math.round(x * 10) / 10

/** Signed cents error of a midi value against a target, folding octave errors: returns {cents, octave}. */
function errCents(midi: number, target: number): { cents: number; octave: boolean } {
  const raw = (midi - target) * 100
  const k = Math.round(raw / 1200)
  if (k !== 0 && Math.abs(raw - k * 1200) <= 100) return { cents: raw - k * 1200, octave: true }
  return { cents: raw, octave: false }
}

/** Accuracy points for a frame's absolute cents error: 100 at ≤10¢, linear to 0 at 100¢. */
const accuracy = (absCents: number) => clamp(((100 - absCents) / 90) * 100)

function voiced(frames: PitchFrame[]): (PitchFrame & { midi: number })[] {
  return frames.filter((f): f is PitchFrame & { midi: number } => f.midi !== null)
}

/** Standard deviation of midi→cents about the mean (jitter) → stability 0–1 (1 at ≤5¢, 0 at ≥60¢). */
function stabilityOf(midis: number[]): number {
  if (midis.length < 2) return 0
  const m = mean(midis)
  const sd = Math.sqrt(mean(midis.map((x) => (x - m) ** 2))) * 100
  return clamp(1 - (sd - 5) / 55, 0, 1)
}

const empty = (): Scored => ({ score: 0, centsMeanAbs: 0, inTunePct: 0, stability: 0 })

/**
 * SUSTAIN. Over voiced frames: accuracy = mean of accuracy(|cents error|) (octave-folded at 50% weight).
 * score = accuracy·(0.7 + 0.3·stability) (stability only helps if on pitch), then × min(1, voicedFraction/0.6) (penalises dropouts).
 * inTunePct = % voiced frames within ±25¢.
 */
export function scoreSustain(frames: PitchFrame[], targetMidi: number): Scored {
  if (!frames.length) return empty()
  const v = voiced(frames)
  if (!v.length) return empty()
  const errs = v.map((f) => errCents(f.midi, targetMidi))
  const accs = errs.map((e) => accuracy(Math.abs(e.cents)) * (e.octave ? 0.5 : 1))
  const inTune = errs.filter((e) => !e.octave && Math.abs(e.cents) <= 25).length
  const stability = stabilityOf(v.map((f, i) => f.midi - (errs[i].octave ? Math.round(((f.midi - targetMidi)) / 12) * 12 : 0)))
  const coverage = Math.min(1, v.length / frames.length / 0.6)
  const score = mean(accs) * (0.7 + 0.3 * stability) * coverage
  return {
    score: Math.round(clamp(score)),
    centsMeanAbs: round1(mean(errs.map((e) => Math.abs(e.cents)))),
    inTunePct: Math.round((inTune / v.length) * 100),
    stability: Math.round(stability * 100) / 100,
    lowest: midiToNote(Math.min(...v.map((f) => f.midi))),
    highest: midiToNote(Math.max(...v.map((f) => f.midi))),
  }
}

/** Ignore this much of each note's start (ms) when scoring: onset/scoop settling. */
export const ONSET_IGNORE_MS = 120

/**
 * PATTERN. targets: {midi, start, end} in ms on the same clock as frame.t.
 * Per note: voiced frames in [start+120ms, end]; note score = mean accuracy (octave errors = 50%).
 * Notes with no voiced frames score 0. score = mean of note scores. correct = notes with note score ≥ 60.
 * If the window is shorter than 120 ms the full window is used.
 */
export function scorePattern(frames: PitchFrame[], targets: { midi: number; start: number; end: number }[]): Scored {
  if (!targets.length) return empty()
  const noteScores: number[] = []
  const errsAll: number[] = []
  let inTune = 0
  let voicedN = 0
  let lo = Infinity
  let hi = -Infinity
  let correct = 0
  for (const tg of targets) {
    const skip = tg.end - tg.start > ONSET_IGNORE_MS * 1.5 ? ONSET_IGNORE_MS : 0
    const win = voiced(frames.filter((f) => f.t >= tg.start + skip && f.t <= tg.end))
    if (!win.length) {
      noteScores.push(0)
      continue
    }
    const errs = win.map((f) => errCents(f.midi, tg.midi))
    const s = mean(errs.map((e) => accuracy(Math.abs(e.cents)) * (e.octave ? 0.5 : 1)))
    noteScores.push(s)
    if (s >= 60) correct++
    errs.forEach((e) => {
      errsAll.push(Math.abs(e.cents))
      if (!e.octave && Math.abs(e.cents) <= 25) inTune++
    })
    voicedN += win.length
    win.forEach((f) => {
      lo = Math.min(lo, f.midi)
      hi = Math.max(hi, f.midi)
    })
  }
  const out: Scored = {
    score: Math.round(clamp(mean(noteScores))),
    centsMeanAbs: round1(mean(errsAll)),
    inTunePct: voicedN ? Math.round((inTune / voicedN) * 100) : 0,
    correct,
    total: targets.length,
  }
  if (voicedN) {
    out.lowest = midiToNote(lo)
    out.highest = midiToNote(hi)
  }
  return out
}

/**
 * GLIDE. curve(tMs) → target midi, tMs = absolute milliseconds since glide start
 * (frames[0].t, or `startT` if given). Callers convert normalised 0..1 mechanic points themselves.
 * Per voiced frame: accuracy(|error|) with a looser scale (100 at ≤25¢, 0 at ≥200¢) – glides are hard.
 * score = mean accuracy × min(1, voicedFraction/0.7). Octave errors 50%.
 */
export function scoreGlide(frames: PitchFrame[], curve: (t: number) => number, startT?: number): Scored {
  if (!frames.length) return empty()
  const t0 = startT ?? frames[0].t
  const v = voiced(frames)
  if (!v.length) return empty()
  const errs = v.map((f) => errCents(f.midi, curve(f.t - t0)))
  const acc = errs.map((e) => clamp(((200 - Math.abs(e.cents)) / 175) * 100) * (e.octave ? 0.5 : 1))
  const coverage = Math.min(1, v.length / frames.length / 0.7)
  return {
    score: Math.round(clamp(mean(acc) * coverage)),
    centsMeanAbs: round1(mean(errs.map((e) => Math.abs(e.cents)))),
    inTunePct: Math.round((errs.filter((e) => Math.abs(e.cents) <= 50 && !e.octave).length / v.length) * 100),
    stability: Math.round(stabilityOf(v.map((f) => f.midi)) * 100) / 100,
    lowest: midiToNote(Math.min(...v.map((f) => f.midi))),
    highest: midiToNote(Math.max(...v.map((f) => f.midi))),
  }
}

/**
 * RHYTHM. taps/expected in ms. Greedy nearest matching (each expected onset used once, in order of
 * smallest distance). |Δ| ≤ 60 ms = perfect (1.0), ≤ 150 ms = ok (linear 0.7→0.4), else miss (0).
 * Unmatched taps (extras) each subtract 0.5/expected.length from the sum.
 * score = 100 · clamp(Σpoints − extrasPenalty, 0, N)/N. correct = perfect+ok count, total = N.
 * timingMeanAbsMs = mean |Δ| of matched taps (within 150 ms).
 */
export function scoreRhythm(taps: number[], expected: number[]): Scored {
  const n = expected.length
  if (!n) return { score: 0, timingMeanAbsMs: 0, correct: 0, total: 0 }
  const pairs: { i: number; j: number; d: number }[] = []
  taps.forEach((t, j) => expected.forEach((e, i) => {
    const d = Math.abs(t - e)
    if (d <= 150) pairs.push({ i, j, d })
  }))
  pairs.sort((a, b) => a.d - b.d)
  const usedE = new Set<number>()
  const usedT = new Set<number>()
  let points = 0
  const deltas: number[] = []
  for (const p of pairs) {
    if (usedE.has(p.i) || usedT.has(p.j)) continue
    usedE.add(p.i)
    usedT.add(p.j)
    deltas.push(p.d)
    points += p.d <= 60 ? 1 : 0.7 - ((p.d - 60) / 90) * 0.3
  }
  const extras = taps.length - usedT.size
  const raw = points - extras * (0.5)
  return {
    score: Math.round(clamp((raw / n) * 100)),
    timingMeanAbsMs: Math.round(mean(deltas)),
    correct: usedE.size,
    total: n,
  }
}

/**
 * MATCH (sing back a heard note). Equivalent to scoreSustain on the frames after skipping
 * the first 300 ms of voicing (time to find the pitch).
 */
export function scoreMatch(frames: PitchFrame[], targetMidi: number): Scored {
  const first = frames.find((f) => f.midi !== null)
  if (!first) return empty()
  return scoreSustain(frames.filter((f) => f.t >= first.t + 300), targetMidi)
}
