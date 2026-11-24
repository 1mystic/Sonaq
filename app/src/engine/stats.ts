import type { ExerciseResult, Lesson, LessonModuleId, NoteName, Skill, SkillState } from '../types'
import { midiToNote, noteToMidi } from './notes-lite'

/** Local YYYY-MM-DD for an epoch ms. */
export function dateKey(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function shiftKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dateKey(new Date(y, m - 1, d + days, 12).getTime())
}

export function streak(history: ExerciseResult[], now: number): { current: number; longest: number } {
  const days = new Set(history.map((h) => dateKey(h.at)))
  const today = dateKey(now)
  let cursor = days.has(today) ? today : shiftKey(today, -1)
  let current = 0
  while (days.has(cursor)) {
    current++
    cursor = shiftKey(cursor, -1)
  }
  const sorted = [...days].sort()
  let longest = 0
  let run = 0
  let prev: string | null = null
  for (const d of sorted) {
    run = prev && shiftKey(prev, 1) === d ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = d
  }
  return { current, longest }
}

/** Minutes practised on each of the last 7 local days (oldest first). */
export function weeklyMinutes(history: ExerciseResult[], now: number): { total: number; byDay: { date: string; minutes: number }[] } {
  const today = dateKey(now)
  const byDay = Array.from({ length: 7 }, (_, i) => ({ date: shiftKey(today, i - 6), minutes: 0 }))
  for (const h of history) {
    const slot = byDay.find((d) => d.date === dateKey(h.at))
    if (slot) slot.minutes += h.durationSec / 60
  }
  for (const d of byDay) d.minutes = Math.round(d.minutes * 10) / 10
  return { total: Math.round(byDay.reduce((a, d) => a + d.minutes, 0) * 10) / 10, byDay }
}

export function skillAverage(skills: SkillState[]): number {
  return skills.length ? skills.reduce((a, s) => a + s.mastery, 0) / skills.length : 0
}

export function skillAverages(skills: SkillState[]): Record<'voice' | 'musicianship' | 'speech', number> {
  const groups: Record<'voice' | 'musicianship' | 'speech', Skill[]> = {
    voice: ['range', 'breath', 'chest', 'head', 'mix', 'falsetto', 'belt', 'resonance', 'tone', 'agility', 'vibrato', 'dynamics', 'health'],
    musicianship: ['pitch', 'rhythm', 'ear'],
    speech: ['diction', 'pace', 'expression'],
  }
  const avg = (list: Skill[]) => skillAverage(skills.filter((s) => list.includes(s.skill)))
  return { voice: avg(groups.voice), musicianship: avg(groups.musicianship), speech: avg(groups.speech) }
}

export interface PersonalBests {
  highest?: NoteName
  lowest?: NoteName
  bestInTunePct?: number
  lowestCentsError?: number
  bestScore?: number
}

export function personalBests(history: ExerciseResult[]): PersonalBests {
  const pb: PersonalBests = {}
  let hi = -Infinity
  let lo = Infinity
  for (const h of history) {
    const m = h.metrics
    if (m.highest) { const v = noteToMidi(m.highest); if (v > hi) { hi = v; pb.highest = midiToNote(v) } }
    if (m.lowest) { const v = noteToMidi(m.lowest); if (v < lo) { lo = v; pb.lowest = midiToNote(v) } }
    if (m.inTunePct !== undefined && m.inTunePct > (pb.bestInTunePct ?? -1)) pb.bestInTunePct = m.inTunePct
    if (m.centsMeanAbs !== undefined && m.centsMeanAbs < (pb.lowestCentsError ?? Infinity)) pb.lowestCentsError = m.centsMeanAbs
    if (h.score > (pb.bestScore ?? -1)) pb.bestScore = h.score
  }
  return pb
}

const MODULE_SKILLS: Record<LessonModuleId, Skill[]> = {
  'voice-basics': ['breath', 'chest', 'head', 'health', 'resonance'],
  'pitch-ear': ['pitch', 'ear', 'range'],
  rhythm: ['rhythm'],
  harmony: ['ear', 'pitch'],
  'tone-style': ['tone', 'belt', 'mix', 'vibrato', 'expression'],
  'speech-acting': ['diction', 'pace', 'expression', 'dynamics'],
}

/** Lessons from the lowest-mastery modules first (one per module, then fill). */
export function recommendLessons(skills: SkillState[], lessons: Lesson[], count = 3, doneIds: string[] = []): Lesson[] {
  const modAvg = (id: LessonModuleId) => skillAverage(skills.filter((s) => MODULE_SKILLS[id].includes(s.skill)))
  const mods = [...new Set(lessons.map((l) => l.module))].sort((a, b) => modAvg(a) - modAvg(b))
  const pending = (m: LessonModuleId) =>
    lessons.filter((l) => l.module === m && !doneIds.includes(l.id)).sort((a, b) => a.order - b.order)
  const out: Lesson[] = []
  for (const m of mods) {
    const first = pending(m)[0]
    if (first) out.push(first)
  }
  for (const m of mods) for (const l of pending(m)) if (!out.includes(l)) out.push(l)
  return out.slice(0, count)
}
