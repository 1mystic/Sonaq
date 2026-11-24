import type { CareerTrack, Milestone, Skill, SkillState } from '../types'

const WEEK = 7 * 24 * 3600_000
export const MILESTONE_THRESHOLDS = [40, 55, 70, 85]

export interface MilestoneProgress {
  milestone: Milestone
  index: number
  progressPct: number
  meanMastery: number
  threshold: number
  weeksElapsedInMilestone: number
}

export function meanMastery(skills: SkillState[], focus: Skill[]): number {
  if (!focus.length) return 0
  const vals = focus.map((f) => skills.find((s) => s.skill === f)?.mastery ?? 0)
  return vals.reduce((a, b) => a + b, 0) / vals.length
}

/** Advance when mean mastery of focus skills >= threshold AND the milestone's weeks have elapsed. */
export function currentMilestone(track: CareerTrack, skills: SkillState[], startedAt: number, now: number): MilestoneProgress | null {
  const ms = track.milestones
  if (!ms.length) return null
  const elapsedWeeks = Math.max(0, (now - startedAt) / WEEK)
  let index = 0
  let cumStart = 0
  while (index < ms.length - 1) {
    const m = ms[index]
    const thr = MILESTONE_THRESHOLDS[Math.min(index, MILESTONE_THRESHOLDS.length - 1)]
    if (meanMastery(skills, m.focus) >= thr && elapsedWeeks >= cumStart + m.weeks) {
      cumStart += m.weeks
      index++
    } else break
  }
  const milestone = ms[index]
  const threshold = MILESTONE_THRESHOLDS[Math.min(index, MILESTONE_THRESHOLDS.length - 1)]
  const mean = meanMastery(skills, milestone.focus)
  const inWeeks = Math.max(0, elapsedWeeks - cumStart)
  const pct = Math.min(1, mean / threshold, inWeeks / Math.max(0.01, milestone.weeks)) * 100
  return { milestone, index, progressPct: Math.round(pct), meanMastery: mean, threshold, weeksElapsedInMilestone: inWeeks }
}
