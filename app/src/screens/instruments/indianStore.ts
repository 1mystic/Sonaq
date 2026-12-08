import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { saHzFromMidi, saMidiFor, type Intonation } from '@/audio/indian/theory'
import { useTunerStore } from './tunerStore'

interface IndianState {
  /** Pitch class of Sa, 0 = C ... 11 = B. Shared by every Indian tool. */
  saPc: number
  intonation: Intonation
  setSaPc: (pc: number) => void
  setIntonation: (i: Intonation) => void
}

export const useIndianStore = create<IndianState>()(
  persist(
    (set) => ({
      saPc: 0,
      intonation: 'just',
      setSaPc: (pc) => set({ saPc: ((Math.round(pc) % 12) + 12) % 12 }),
      setIntonation: (intonation) => set({ intonation }),
    }),
    { name: 'sonaq-indian', version: 1 },
  ),
)

/** Sa and intonation for the current settings, with Sa tuned from the A4 reference. */
export function useSa() {
  const saPc = useIndianStore((s) => s.saPc)
  const intonation = useIndianStore((s) => s.intonation)
  const a4 = useTunerStore((s) => s.a4)
  const saMidi = saMidiFor(saPc)
  return { saPc, intonation, a4, saMidi, saHz: saHzFromMidi(saMidi, a4) }
}
