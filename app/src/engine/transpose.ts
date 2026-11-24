import type { Exercise, Mechanic, NoteName, UserProfile } from '../types'
import { VOICE_RANGES } from './assessment'
import { midiToNote, noteToMidi } from './notes-lite'
import type { Rng } from './rng'

type Comfortable = { low: NoteName; high: NoteName }
type Of<K extends Mechanic['kind']> = Extract<Mechanic, { kind: K }>

/** Comfortable range from profile, falling back to voice type, then A2–A4. */
export function comfortableOf(profile: Pick<UserProfile, 'comfortable' | 'range' | 'voiceType'>): Comfortable {
  if (profile.comfortable) return profile.comfortable
  if (profile.voiceType !== 'unknown') {
    const r = VOICE_RANGES[profile.voiceType]
    return { low: midiToNote(noteToMidi(r.low) + 3), high: midiToNote(noteToMidi(r.high) - 4) }
  }
  return { low: 'C3', high: 'C4' }
}

const patternSpan = (p: number[]) => (p.length ? Math.max(...p) - Math.min(0, ...p) : 0)

/** Root note for an exercise's mechanic, derived from the comfortable range. */
export function rootForExercise(ex: Exercise, profile: Pick<UserProfile, 'comfortable' | 'range' | 'voiceType'>): NoteName {
  const c = comfortableOf(profile)
  const lo = noteToMidi(c.low)
  const hi = noteToMidi(c.high)
  const mech = ex.mechanic
  if (mech.kind === 'pattern') {
    const span = patternSpan(mech.pattern)
    const minOff = Math.min(0, ...mech.pattern)
    let root: number
    if (mech.startAt === 'low') root = lo
    else if (mech.startAt === 'high') root = hi - span
    else root = Math.round((lo + hi) / 2) - 4
    return midiToNote(Math.max(lo - minOff, root))
  }
  return midiToNote(Math.round((lo + hi) / 2))
}

/**
 * Per-rep note lists. Reps go up then down (triangle) by `step`, and the top
 * note never exceeds comfortable.high (+2 stretch only at level >= 3).
 */
export function patternTargets(mech: Of<'pattern'>, root: NoteName, comfortable: Comfortable, level = 1): NoteName[][] {
  const rootMidi = noteToMidi(root)
  const cap = noteToMidi(comfortable.high) + (level >= 3 ? 2 : 0)
  const top = Math.max(0, ...mech.pattern)
  const up = Math.floor(mech.reps / 2) + 1
  const out: NoteName[][] = []
  for (let i = 0; i < mech.reps; i++) {
    const k = i < up ? i : 2 * (up - 1) - i
    let shift = k * mech.step
    if (rootMidi + shift + top > cap) shift = cap - top - rootMidi
    out.push(mech.pattern.map((s) => midiToNote(rootMidi + shift + s)))
  }
  return out
}

/** Target note for a sustain exercise. */
export function sustainTarget(mech: Of<'sustain'>, profile: Pick<UserProfile, 'comfortable' | 'range' | 'voiceType'>): NoteName {
  const c = comfortableOf(profile)
  const mid = Math.round((noteToMidi(c.low) + noteToMidi(c.high)) / 2)
  const m = Math.max(noteToMidi(c.low), Math.min(noteToMidi(c.high), mid + mech.offset))
  return midiToNote(m)
}

/**
 * Glide target curve. Input t is normalised 0..1 (fraction of `seconds`); if any t > 1
 * the points are normalised by the max t. Output t is in seconds, and the last
 * point's value is held through to `seconds`.
 */
export function glideCurve(mech: Of<'glide'>, root: NoteName): { t: number; midi: number }[] {
  const r = noteToMidi(root)
  if (!mech.points.length) return []
  const maxT = Math.max(...mech.points.map((p) => p.t))
  const norm = maxT > 1 ? maxT : 1
  const pts = [...mech.points]
    .sort((a, b) => a.t - b.t)
    .map((p) => ({ t: (p.t / norm) * mech.seconds, midi: r + p.semis }))
  const last = pts[pts.length - 1]
  if (last.t < mech.seconds) pts.push({ t: mech.seconds, midi: last.midi })
  return pts
}

/** Random targets within the comfortable range, each within maxInterval of the previous. */
export function matchTargets(mech: Of<'match'>, comfortable: Comfortable, rng: Rng): NoteName[] {
  const lo = noteToMidi(comfortable.low)
  const hi = Math.max(lo + 1, noteToMidi(comfortable.high))
  const maxI = Math.max(1, mech.maxInterval)
  const out: number[] = []
  const pad = Math.floor((hi - lo) / 4)
  let prev = lo + pad + Math.floor(rng() * (hi - lo - 2 * pad + 1))
  out.push(prev)
  while (out.length < mech.count) {
    const a = Math.max(lo, prev - maxI)
    const b = Math.min(hi, prev + maxI)
    const choices: number[] = []
    for (let m = a; m <= b; m++) if (m !== prev) choices.push(m)
    prev = choices.length ? choices[Math.floor(rng() * choices.length)] : prev
    out.push(prev)
  }
  return out.map(midiToNote)
}
