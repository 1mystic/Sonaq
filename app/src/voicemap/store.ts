import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { addDelta, addWeekDelta, dayOf, weekOf, type Cells, type WeekCells } from './model'

export interface WeekSnap { w: number; cells: WeekCells }
const MAX_WEEKS = 26

interface VoiceMapState {
  v: 1
  startedAt: number
  cells: Cells
  /** per-week additions; weeks[0] is always the first week ever mapped */
  weeks: WeekSnap[]
  addBatch: (delta: Record<number, number>, now?: number) => void
  reset: () => void
}

export const useVoiceMap = create<VoiceMapState>()(
  persist(
    (set) => ({
      v: 1,
      startedAt: 0,
      cells: {},
      weeks: [],
      addBatch: (delta, now = Date.now()) =>
        set((s) => {
          const w = weekOf(now)
          let weeks = s.weeks.slice()
          const last = weeks[weeks.length - 1]
          if (last && last.w === w) weeks[weeks.length - 1] = { w, cells: addWeekDelta(last.cells, delta) }
          else weeks.push({ w, cells: addWeekDelta({}, delta) })
          if (weeks.length > MAX_WEEKS) weeks.splice(1, weeks.length - MAX_WEEKS)
          return { startedAt: s.startedAt || now, cells: addDelta(s.cells, delta, dayOf(now)), weeks }
        }),
      reset: () => set({ startedAt: 0, cells: {}, weeks: [] }),
    }),
    { name: 'sonaq-voicemap', version: 1 },
  ),
)
