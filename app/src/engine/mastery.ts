import type { Exercise, ExerciseResult, Skill, SkillState } from '../types'

export const K = 0.15
const HOUR = 3600_000
/** Skills that get a 24 h rest after strain. */
const REST_SKILLS: Skill[] = ['belt', 'range']
const HIGH_INTENSITY_SKILLS: Skill[] = ['mix', 'head', 'falsetto', 'chest']

export type RestMap = Partial<Record<Skill, number>>

/** Difficulty anchor (mastery at which a score of ~50 is expected) per level. */
const LEVEL_DIFFICULTY = [10, 30, 50, 70, 90]

/** Elo-like expected score (0–100) for an exercise level at a given mastery. */
export function expectedScore(level: number, mastery: number): number {
  const diff = LEVEL_DIFFICULTY[Math.max(1, Math.min(5, level)) - 1]
  return 100 / (1 + Math.pow(10, (diff - mastery) / 35))
}

export interface MasteryUpdate {
  skills: SkillState[]
  /** skill -> epoch ms until which the skill should rest (only set on strain). */
  restUntil: RestMap
  /** skill -> applied mastery delta */
  deltas: Partial<Record<Skill, number>>
}

export function updateMasteryDetailed(skills: SkillState[], result: ExerciseResult, ex: Exercise): MasteryUpdate {
  const next = skills.map((s) => ({ ...s }))
  const restUntil: RestMap = {}
  const deltas: Partial<Record<Skill, number>> = {}
  ex.skills.forEach((skill, i) => {
    const weight = i === 0 ? 1 : 0.5
    let st = next.find((s) => s.skill === skill)
    if (!st) {
      st = { skill, mastery: 20, sessions: 0 }
      next.push(st)
    }
    let delta = K * (result.score - expectedScore(ex.level, st.mastery))
    if (result.strain) {
      delta = Math.min(delta, 0)
    } else {
      if (result.feel === 'easy') delta += 3
      else if (result.feel === 'hard') delta -= 2
    }
    delta *= weight
    const before = st.mastery
    st.mastery = Math.max(0, Math.min(100, st.mastery + delta))
    deltas[skill] = st.mastery - before
    st.sessions += 1
    st.lastPracticed = result.at
    if (
      result.strain &&
      (REST_SKILLS.includes(skill) || (ex.level >= 4 && HIGH_INTENSITY_SKILLS.includes(skill)) || ex.tags?.includes('high-intensity'))
    ) {
      restUntil[skill] = result.at + 24 * HOUR
    }
  })
  return { skills: next, restUntil, deltas }
}

export function updateMastery(skills: SkillState[], result: ExerciseResult, ex: Exercise): SkillState[] {
  return updateMasteryDetailed(skills, result, ex).skills
}
