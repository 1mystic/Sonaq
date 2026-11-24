import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface TunerState {
  a4: number
  setA4: (v: number) => void
}

export const useTunerStore = create<TunerState>()(
  persist(
    (set) => ({ a4: 440, setA4: (v) => set({ a4: Math.max(430, Math.min(450, Math.round(v))) }) }),
    { name: 'sonaq-tuner', version: 1 },
  ),
)
