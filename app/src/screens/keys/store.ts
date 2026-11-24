import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { KeysLabelMode } from '@/content/keys'

interface KeysState {
  /** lessonId -> best stars (1-3) */
  done: Record<string, number>
  /** songId -> best stars (1-3) from Wait mode */
  songs: Record<string, number>
  labels: KeysLabelMode
  completeLesson: (id: string, stars?: number) => void
  completeSong: (id: string, stars: number) => void
  setLabels: (l: KeysLabelMode) => void
  reset: () => void
}

export const useKeys = create<KeysState>()(
  persist(
    (set) => ({
      done: {},
      songs: {},
      labels: 'names',
      completeLesson: (id, stars = 1) => set((s) => ({ done: { ...s.done, [id]: Math.max(s.done[id] ?? 0, stars) } })),
      completeSong: (id, stars) => set((s) => ({ songs: { ...s.songs, [id]: Math.max(s.songs[id] ?? 0, stars) } })),
      setLabels: (labels) => set({ labels }),
      reset: () => set({ done: {}, songs: {} }),
    }),
    { name: 'sonaq-keys', version: 1 },
  ),
)
