import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface SettingsData {
  pitchLabels: 'note' | 'sargam' | 'solfege'
  referenceTimbre: 'piano' | 'voice' | 'sine'
  metronomeSound: 'click' | 'wood' | 'beep'
  rmsGate: number
  latencyOffsetMs: number
  haptics: boolean
}

interface SettingsState extends SettingsData {
  set: (p: Partial<SettingsData>) => void
  reset: () => void
}

export const DEFAULT_SETTINGS: SettingsData = {
  pitchLabels: 'note',
  referenceTimbre: 'piano',
  metronomeSound: 'click',
  rmsGate: 0.01,
  latencyOffsetMs: 0,
  haptics: true,
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (p) => set(p),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    { name: 'resona-settings', version: 1 },
  ),
)
