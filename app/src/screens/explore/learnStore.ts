import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface LearnState {
  completedLessons: string[]
  quizScores: Record<string, number> // lessonId -> best fraction 0..1
  complete: (lessonId: string, score?: number) => void
  reset: () => void
}

export const useLearn = create<LearnState>()(
  persist(
    (set) => ({
      completedLessons: [],
      quizScores: {},
      complete: (lessonId, score) =>
        set((s) => ({
          completedLessons: s.completedLessons.includes(lessonId) ? s.completedLessons : [...s.completedLessons, lessonId],
          quizScores: score === undefined ? s.quizScores : { ...s.quizScores, [lessonId]: Math.max(s.quizScores[lessonId] ?? 0, score) },
        })),
      reset: () => set({ completedLessons: [], quizScores: {} }),
    }),
    { name: 'resona-learn', version: 1 },
  ),
)
