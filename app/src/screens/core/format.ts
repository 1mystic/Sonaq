import type { Skill } from '@/types'

export function greetingFor(d = new Date()): string {
  const h = d.getHours()
  return h < 5 ? 'Late night session,' : h < 12 ? 'Good morning,' : h < 18 ? 'Good afternoon,' : 'Good evening,'
}

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

export const SKILL_GROUPS: { id: 'voice' | 'musicianship' | 'speech'; title: string; skills: Skill[] }[] = [
  { id: 'voice', title: 'Voice', skills: ['breath', 'chest', 'head', 'mix', 'falsetto', 'belt', 'resonance', 'tone', 'agility', 'vibrato', 'dynamics', 'range', 'health'] },
  { id: 'musicianship', title: 'Musicianship', skills: ['pitch', 'rhythm', 'ear'] },
  { id: 'speech', title: 'Speech', skills: ['diction', 'pace', 'expression'] },
]

export function dayOfYear(d = new Date()): number {
  return Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000)
}
