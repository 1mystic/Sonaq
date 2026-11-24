import type {
  CareerTrack, DailySession, Exercise, ExerciseResult, SessionBlock, SessionPhase, Skill, SkillState, UserProfile,
} from '../types'
import { currentMilestone } from './milestones'
import { seededRng, type Rng } from './rng'

const DAY = 86400_000

export const SKILL_LABEL: Record<Skill, string> = {
  pitch: 'pitch accuracy', range: 'range', breath: 'breath support', chest: 'chest voice', head: 'head voice',
  mix: 'mixed voice', falsetto: 'falsetto', belt: 'belt', resonance: 'resonance', tone: 'tone colour',
  agility: 'agility', vibrato: 'vibrato', dynamics: 'dynamics', rhythm: 'rhythm', ear: 'ear training',
  diction: 'diction', pace: 'pacing', expression: 'expression', health: 'vocal health',
}

export interface PlannerInput {
  profile: UserProfile
  skills: SkillState[]
  history: ExerciseResult[]
  exercises: Exercise[]
  track?: CareerTrack
  date: string // YYYY-MM-DD local
  rng?: Rng
  restUntil?: Partial<Record<Skill, number>>
  /** epoch ms; defaults to local noon of `date` for determinism */
  now?: number
  trackStartedAt?: number
}

export const PHASE_ORDER: SessionPhase[] = ['warmup', 'technique', 'musicianship', 'track', 'language', 'cooldown']

export function phaseShares(profile: UserProfile): Record<SessionPhase, number> {
  const hasLang = profile.languages.some((l) => l !== 'en')
  const td = profile.toneDeafConcern || profile.trackId === 'tone-deaf-starter'
  const raw: Record<SessionPhase, number> = {
    warmup: 0.15,
    technique: td ? 0.25 : 0.35,
    musicianship: td ? 0.4 : 0.2,
    track: td ? 0.1 : 0.2,
    language: hasLang ? (profile.languages.filter((l) => l !== 'en').length > 1 ? 0.1 : 0.07) : 0,
    cooldown: 0.05,
  }
  const sum = Object.values(raw).reduce((a, b) => a + b, 0)
  const out = { ...raw }
  for (const k of PHASE_ORDER) out[k] = raw[k] / sum
  return out
}

function parseDateNoon(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12).getTime()
}

const hasTag = (ex: Exercise, t: string) => !!ex.tags?.includes(t)
const isCooldown = (ex: Exercise) => ex.category === 'cooldown' || hasTag(ex, 'cooldown')
const isWarm = (ex: Exercise) => ex.category === 'warmup' || hasTag(ex, 'sovt')

const TECH_CATS = new Set(['breath', 'register', 'tone', 'agility'])
const MUSIC_CATS = new Set(['pitch', 'rhythm', 'ear'])

function inPool(phase: SessionPhase, ex: Exercise, profile: UserProfile): boolean {
  switch (phase) {
    case 'warmup': return !isCooldown(ex) && (isWarm(ex) || ex.category === 'breath')
    case 'technique': return !isCooldown(ex) && !isWarm(ex) && TECH_CATS.has(ex.category)
    case 'musicianship': return !isCooldown(ex) && MUSIC_CATS.has(ex.category)
    case 'track': return !isCooldown(ex) && !isWarm(ex) && ex.category !== 'multilingual'
    case 'language': return ex.category === 'multilingual' && !!ex.language && ex.language !== 'en' && profile.languages.includes(ex.language)
    case 'cooldown': return isCooldown(ex)
  }
}

interface Scored { score: number; reason: string }

export function buildDailySession(input: PlannerInput): DailySession {
  const { profile, skills, history, exercises, track, date } = input
  const now = input.now ?? parseDateNoon(date)
  const rng = input.rng ?? seededRng(`${date}|${profile.trackId}`)
  const restUntil = input.restUntil ?? {}
  const targetSec = profile.dailyMinutes * 60
  const tolSec = 180
  const shares = phaseShares(profile)
  const td = profile.toneDeafConcern || profile.trackId === 'tone-deaf-starter'

  const mastery = (s: Skill) => skills.find((x) => x.skill === s)?.mastery ?? 20
  const lowest = skills.filter((s) => s.skill !== 'health').sort((a, b) => a.mastery - b.mastery)[0]?.skill
  const mp = track && input.trackStartedAt !== undefined ? currentMilestone(track, skills, input.trackStartedAt, now) : track?.milestones.length ? currentMilestone(track, skills, now, now) : null
  const ms = mp?.milestone
  const lastDone = new Map<string, number>()
  for (const h of history) lastDone.set(h.exerciseId, Math.max(lastDone.get(h.exerciseId) ?? 0, h.at))
  const jitter = new Map(exercises.map((e) => [e.id, rng() * 0.08]))

  const used = new Set<string>()
  const primaryCount = new Map<Skill, number>()

  const trackWeight = (s: Skill) => Math.max(0.15, track?.weights[s] ?? (track?.focusSkills.includes(s) ? 0.8 : 0.35))

  function score(ex: Exercise, phase: SessionPhase): Scored {
    // need x track weight (primary 1.0, others 0.5)
    let num = 0
    let den = 0
    ex.skills.forEach((s, i) => {
      const w = i === 0 ? 1 : 0.5
      num += w * trackWeight(s) * Math.max(0.05, (100 - mastery(s)) / 100)
      den += w
    })
    const base = den ? num / den : 0.1
    const primary = ex.skills[0]
    // level fit
    const m = primary ? mastery(primary) : 20
    const targetLevel = m < 20 ? 1 : m < 40 ? 2 : m < 60 ? 3 : m < 80 ? 4 : 5
    let fit = Math.max(0.15, 1 - 0.3 * Math.abs(ex.level - targetLevel))
    if (phase === 'warmup' || phase === 'cooldown') fit = 0.6 + 0.4 * fit
    // freshness
    let fresh = 1.15
    let spaced: number | null = null
    const last = lastDone.get(ex.id)
    if (last !== undefined) {
      const days = Math.floor((now - last) / DAY)
      if (now - last < DAY && days <= 0) fresh = 0.15
      else if (days === 1 || days === 3 || days === 7) { fresh = 1.6; spaced = days }
      else if (days < 3) fresh = 0.7
      else fresh = 1.0
    }
    // milestone boosts
    let boost = 1
    let msMatch = false
    if (ms) {
      if (ex.skills.some((s) => ms.focus.includes(s))) { boost *= 1.3; msMatch = true }
      if (ms.categories?.includes(ex.category)) { boost *= 1.25; msMatch = true }
      const tagHits = ex.tags?.filter((t) => ms.tags?.includes(t)).length ?? 0
      if (tagHits) { boost *= Math.min(1.8, 1 + 0.4 * tagHits); msMatch = true }
    }
    if (phase === 'track') boost *= msMatch ? 2 : track?.focusSkills.some((s) => ex.skills.includes(s)) ? 1.4 : 0.5
    // voice type / rest / tone-deaf
    if (ex.voiceTypes && profile.voiceType !== 'unknown' && !ex.voiceTypes.includes(profile.voiceType)) boost *= 0.2
    if (ex.skills.some((s) => (restUntil[s] ?? 0) > now)) boost *= 0.02
    if (td) {
      if (hasTag(ex, 'tone-deaf-friendly')) boost *= 1.6
      if (ex.level >= 4 && MUSIC_CATS.has(ex.category)) boost *= 0.5
      if (hasTag(ex, 'no-mic') && phase === 'musicianship') boost *= 0.9
    }
    if (primary) boost *= Math.pow(0.6, primaryCount.get(primary) ?? 0)
    if (phase === 'warmup' && hasTag(ex, 'sovt')) boost *= 1.5
    const total = Math.max(0.0001, base) * fit * fresh * boost + (jitter.get(ex.id) ?? 0) * 0.05

    // reason
    let reason: string
    if (phase === 'warmup') reason = hasTag(ex, 'sovt') ? 'Gentle SOVT warm-up to ready your voice' : 'Warm up your breath and body'
    else if (phase === 'cooldown') reason = 'Cool down and release tension'
    else if (spaced !== null) reason = `Spaced review: last practised ${spaced} day${spaced === 1 ? '' : 's'} ago`
    else if (ms && msMatch && phase === 'track') reason = `Milestone: ${ms.title}`
    else if (primary && primary === lowest) reason = `Your ${SKILL_LABEL[primary]} is your lowest skill`
    else if (ms && msMatch) reason = `Milestone: ${ms.title}`
    else if (primary && track?.focusSkills.includes(primary)) reason = `A focus skill for ${track.title}`
    else if (primary) reason = `Builds your ${SKILL_LABEL[primary]}`
    else reason = 'Keeps your practice balanced'
    return { score: total, reason }
  }

  type Entry = { phase: SessionPhase; ex: Exercise; reason: string; score: number }
  const picked: Entry[] = []
  let totalSec = 0

  const add = (phase: SessionPhase, ex: Exercise, sc: Scored) => {
    used.add(ex.id)
    if (ex.skills[0]) primaryCount.set(ex.skills[0], (primaryCount.get(ex.skills[0]) ?? 0) + 1)
    picked.push({ phase, ex, reason: sc.reason, score: sc.score })
    totalSec += ex.durationSec
  }
  const ranked = (pool: Exercise[], phase: SessionPhase) =>
    pool.filter((e) => !used.has(e.id)).map((e) => ({ e, s: score(e, phase) })).sort((a, b) => b.s.score - a.s.score)

  // Required: warmup (SOVT) first
  const sovt = ranked(exercises.filter((e) => hasTag(e, 'sovt') && !isCooldown(e)), 'warmup')[0]
  const warmFallback = () =>
    ranked(exercises.filter((e) => inPool('warmup', e, profile)), 'warmup')[0] ??
    ranked(exercises.filter((e) => e.mechanic.kind === 'guided' || e.mechanic.kind === 'breath'), 'warmup')[0]
  const w0 = sovt ?? warmFallback()
  if (w0) add('warmup', w0.e, w0.s)
  // Required cooldown
  const cdPick = () =>
    ranked(exercises.filter((e) => isCooldown(e)), 'cooldown')[0] ??
    ranked(exercises.filter((e) => (e.mechanic.kind === 'guided' || e.mechanic.kind === 'breath') && e.level <= 2 && !isWarm(e)), 'cooldown')[0] ??
    ranked(exercises.filter((e) => e.mechanic.kind === 'guided' || e.mechanic.kind === 'breath'), 'cooldown')[0]
  const c0 = cdPick()
  if (c0) add('cooldown', c0.e, c0.s)

  const phaseSec = (p: SessionPhase) => picked.filter((x) => x.phase === p).reduce((a, x) => a + x.ex.durationSec, 0)
  for (const phase of ['warmup', 'language', 'musicianship', 'technique', 'track'] as SessionPhase[]) {
    const budget = targetSec * shares[phase]
    if (budget <= 0) continue
    for (;;) {
      const cand = ranked(exercises.filter((e) => inPool(phase, e, profile)), phase)
      const have = phaseSec(phase)
      const pick = cand.find((c) => have === 0 ? c.e.durationSec <= Math.max(budget * 1.6, 150) || phase === 'warmup'
        : have + c.e.durationSec <= budget * 1.15 + 30)
      if (!pick || (have >= budget * 0.85 && have > 0) || totalSec + pick.e.durationSec > targetSec + tolSec) break
      add(phase, pick.e, pick.s)
    }
  }

  const phaseFor = (ex: Exercise): SessionPhase =>
    ex.category === 'multilingual' ? 'language' : TECH_CATS.has(ex.category) ? 'technique' : MUSIC_CATS.has(ex.category) ? 'musicianship' : 'track'
  const fillPool = () => exercises.filter((e) => !isCooldown(e) && !isWarm(e) && (e.category !== 'multilingual' || inPool('language', e, profile)))
  // Fill under budget
  for (let guard = 0; guard < 60 && totalSec < targetSec - tolSec; guard++) {
    const cand = ranked(fillPool(), 'track').find((c) => totalSec + c.e.durationSec <= targetSec + tolSec)
    if (!cand) break
    add(phaseFor(cand.e), cand.e, score(cand.e, phaseFor(cand.e)))
  }
  // Trim over budget
  for (let guard = 0; guard < 60 && totalSec > targetSec + tolSec; guard++) {
    const removable = picked.filter((p) => p !== picked.find((q) => q.phase === 'warmup') && p.phase !== 'cooldown')
    if (!removable.length) break
    const worst = removable.reduce((a, b) => (a.score <= b.score ? a : b))
    picked.splice(picked.indexOf(worst), 1)
    totalSec -= worst.ex.durationSec
  }

  const blocks: SessionBlock[] = [...picked]
    .sort((a, b) => PHASE_ORDER.indexOf(a.phase) - PHASE_ORDER.indexOf(b.phase))
    .map((p) => ({ phase: p.phase, exerciseId: p.ex.id, reason: p.reason }))

  const focusSkill = lowest
  let focusMessage: string
  if (!blocks.length) focusMessage = 'Today: explore the Practice library to get started'
  else if (ms && focusSkill) focusMessage = `Today: ${ms.title.toLowerCase()}, with extra care for your ${SKILL_LABEL[focusSkill]}`
  else if (ms) focusMessage = `Today: ${ms.title.toLowerCase()}`
  else if (focusSkill) focusMessage = `Today: building your ${SKILL_LABEL[focusSkill]}`
  else focusMessage = 'Today: a balanced practice session'

  return { date, blocks, estimatedMin: Math.round(totalSec / 60), focusMessage, completed: [] }
}
