import type { NoteName, Skill, SkillState, UserProfile, VoiceType } from '../types'
import { midiToNote, noteToMidi } from './notes-lite'

export const ALL_SKILLS: Skill[] = [
  'pitch', 'range', 'breath', 'chest', 'head', 'mix', 'falsetto', 'belt', 'resonance', 'tone',
  'agility', 'vibrato', 'dynamics', 'rhythm', 'ear', 'diction', 'pace', 'expression', 'health',
]

export const VOICE_RANGES: Record<Exclude<VoiceType, 'unknown'>, { low: NoteName; high: NoteName }> = {
  bass: { low: 'E2', high: 'E4' },
  baritone: { low: 'A2', high: 'A4' },
  tenor: { low: 'C3', high: 'C5' },
  alto: { low: 'F3', high: 'F5' },
  mezzo: { low: 'A3', high: 'A5' },
  soprano: { low: 'C4', high: 'C6' },
}

/** Estimate voice type from a detected range. 'unknown' if span < 8 semitones. */
export function estimateVoiceType(low: NoteName, high: NoteName): VoiceType {
  let lo = noteToMidi(low)
  let hi = noteToMidi(high)
  if (lo > hi) [lo, hi] = [hi, lo]
  if (hi - lo < 8) return 'unknown'
  const mid = (lo + hi) / 2
  let best: VoiceType = 'unknown'
  let bestScore = -Infinity
  for (const [type, r] of Object.entries(VOICE_RANGES) as [Exclude<VoiceType, 'unknown'>, { low: NoteName; high: NoteName }][]) {
    const rl = noteToMidi(r.low)
    const rh = noteToMidi(r.high)
    const overlap = Math.max(0, Math.min(hi, rh) - Math.max(lo, rl))
    const union = Math.max(hi, rh) - Math.min(lo, rl)
    const iou = union > 0 ? overlap / union : 0
    const midDist = Math.abs(mid - (rl + rh) / 2)
    const score = iou * 100 - midDist * 2
    if (score > bestScore) {
      bestScore = score
      best = type
    }
  }
  return best
}

/** Trim ~2 semitones off each end (never below a 7-semitone span). */
export function comfortableFromRange(range: { low: NoteName; high: NoteName }): { low: NoteName; high: NoteName } {
  let lo = noteToMidi(range.low)
  let hi = noteToMidi(range.high)
  if (lo > hi) [lo, hi] = [hi, lo]
  const span = hi - lo
  const trim = Math.max(0, Math.min(2, Math.floor((span - 7) / 2)))
  return { low: midiToNote(lo + trim), high: midiToNote(hi - trim) }
}

export function defaultProfile(): UserProfile {
  return {
    name: '',
    goals: ['sing-better'],
    trackId: 'hobbyist',
    experience: 'new',
    voiceType: 'unknown',
    dailyMinutes: 20,
    languages: ['en'],
    toneDeafConcern: false,
    createdAt: 0,
    onboarded: false,
  }
}

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n))

/** Starting mastery per skill from experience + baseline tests. */
export function initialSkills(profile: UserProfile): SkillState[] {
  const base = profile.experience === 'trained' ? 60 : profile.experience === 'some' ? 38 : 18
  const b = profile.baseline ?? {}
  const adj: Partial<Record<Skill, number>> = {}
  if (b.pitchCents !== undefined) {
    const c = b.pitchCents
    adj.pitch = c <= 15 ? 20 : c <= 30 ? 10 : c <= 50 ? 0 : -8
  }
  if (b.rhythmMs !== undefined) {
    const m = b.rhythmMs
    adj.rhythm = m <= 40 ? 15 : m <= 80 ? 6 : m <= 130 ? 0 : -8
  }
  if (b.earScore !== undefined) {
    const s = b.earScore > 1 ? b.earScore / 100 : b.earScore
    adj.ear = Math.round((s - 0.6) * 50)
  }
  const extra: Partial<Record<Skill, number>> = { health: 5, range: 0 }
  return ALL_SKILLS.map((skill) => ({
    skill,
    mastery: Math.round(clamp(base + (adj[skill] ?? 0) + (extra[skill] ?? 0), 3, 95)),
    sessions: 0,
  }))
}
