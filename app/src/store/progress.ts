import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CareerTrack, DailySession, Exercise, ExerciseResult, Skill, SkillState } from '@/types'
import { initialSkills } from '@/engine/assessment'
import { updateMasteryDetailed } from '@/engine/mastery'
import { buildDailySession } from '@/engine/planner'
import { dateKey, streak as calcStreak } from '@/engine/stats'
import { useUser } from './user'

const HISTORY_CAP = 2000

interface ContentLike {
  allExercises: Exercise[]
  getExercise: (id: string) => Exercise | undefined
  getTrack: (id: string) => CareerTrack | undefined
}
let content: ContentLike | null = null
let loading: Promise<ContentLike | null> | null = null

/** Lazily import content so a broken content file cannot crash the app. */
function loadContent(): Promise<ContentLike | null> {
  if (content) return Promise.resolve(content)
  loading ??= import('@/content')
    .then((m) => (content = { allExercises: m.allExercises, getExercise: m.getExercise, getTrack: m.getTrack }))
    .catch(() => null)
  return loading
}
void loadContent()

interface ProgressState {
  skills: SkillState[]
  history: ExerciseResult[]
  restUntil: Partial<Record<Skill, number>>
  trackStartedAt: number
  trackId?: string
  todaySession: DailySession | null
  addResult: (result: ExerciseResult, exercise?: Exercise) => void
  /** Builds today's session if missing / date changed. Resolves when done. */
  ensureToday: () => Promise<void>
  regenerateToday: () => Promise<void>
  /** Re-seed skills from the profile baseline (e.g. after onboarding). */
  initSkills: () => void
  streak: () => { current: number; longest: number }
  resetProgress: () => void
}

async function build(get: () => ProgressState, set: (p: Partial<ProgressState>) => void, force: boolean) {
  const today = dateKey(Date.now())
  const s = get()
  if (!force && s.todaySession && s.todaySession.date === today) return
  const profile = useUser.getState().profile
  const patch: Partial<ProgressState> = {}
  let skills = s.skills
  if (!skills.length) { skills = initialSkills(profile); patch.skills = skills }
  if (!s.trackStartedAt || s.trackId !== profile.trackId) { patch.trackStartedAt = Date.now(); patch.trackId = profile.trackId }
  const c = await loadContent()
  const now = Date.now()
  const restUntil = Object.fromEntries(Object.entries(s.restUntil).filter(([, v]) => (v ?? 0) > now)) as Partial<Record<Skill, number>>
  try {
    const session = buildDailySession({
      profile, skills, history: s.history, exercises: c?.allExercises ?? [], track: c?.getTrack(profile.trackId),
      date: today, restUntil, now, trackStartedAt: patch.trackStartedAt ?? s.trackStartedAt,
      rng: force ? Math.random : undefined,
    })
    set({ ...patch, restUntil, todaySession: session })
  } catch {
    set({ ...patch, restUntil })
  }
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      skills: [],
      history: [],
      restUntil: {},
      trackStartedAt: 0,
      todaySession: null,
      addResult: (result, exercise) => {
        const ex = exercise ?? content?.getExercise(result.exerciseId)
        const s = get()
        let skills = s.skills.length ? s.skills : initialSkills(useUser.getState().profile)
        const restUntil = { ...s.restUntil }
        if (ex) {
          const u = updateMasteryDetailed(skills, result, ex)
          skills = u.skills
          Object.assign(restUntil, u.restUntil)
        }
        let todaySession = s.todaySession
        if (todaySession && todaySession.date === dateKey(result.at) && !todaySession.completed.includes(result.exerciseId)) {
          todaySession = { ...todaySession, completed: [...todaySession.completed, result.exerciseId] }
        }
        set({ skills, restUntil, todaySession, history: [...s.history, result].slice(-HISTORY_CAP) })
      },
      ensureToday: () => build(get, set, false),
      regenerateToday: () => build(get, set, true),
      initSkills: () => set({ skills: initialSkills(useUser.getState().profile) }),
      streak: () => calcStreak(get().history, Date.now()),
      resetProgress: () => set({ skills: [], history: [], restUntil: {}, trackStartedAt: 0, trackId: undefined, todaySession: null }),
    }),
    {
      name: 'resona-progress',
      version: 1,
      migrate: (persisted) => {
        const p = (persisted ?? {}) as Partial<ProgressState>
        return {
          skills: p.skills ?? [], history: p.history ?? [], restUntil: p.restUntil ?? {},
          trackStartedAt: p.trackStartedAt ?? 0, trackId: p.trackId, todaySession: p.todaySession ?? null,
        } as ProgressState
      },
      partialize: (s) => ({
        skills: s.skills, history: s.history, restUntil: s.restUntil, trackStartedAt: s.trackStartedAt,
        trackId: s.trackId, todaySession: s.todaySession,
      }) as ProgressState,
    },
  ),
)

/** Reactive streak (recomputes when history changes). */
export const useStreak = () => useProgress((s) => calcStreak(s.history, Date.now()).current)
