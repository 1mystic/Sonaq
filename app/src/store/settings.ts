import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface SettingsData {
  pitchLabels: 'note' | 'sargam' | 'solfege'
  referenceTimbre: 'piano' | 'voice' | 'sine'
  metronomeSound: 'click' | 'wood' | 'beep'
  rmsGate: number
  latencyOffsetMs: number
  haptics: boolean
  theme: 'system' | 'dark' | 'light'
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
  theme: 'system',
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

/** Resolve + apply theme to <html data-theme>. Call once at app start (App.tsx). */
export function applyTheme(theme: SettingsData['theme']) {
  if (typeof document === 'undefined') return
  const prefersLight = window.matchMedia?.('(prefers-color-scheme: light)').matches
  const resolved = theme === 'system' ? (prefersLight ? 'light' : 'dark') : theme
  document.documentElement.dataset.theme = resolved
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'light' ? '#ECEDF0' : '#0C0D11')
}
