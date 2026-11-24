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
  reduceMotion: 'system' | 'on' | 'off'
  textScale: 0.9 | 1 | 1.1 | 1.2
  compact: boolean
  masterVolume: number
  showTargetHints: boolean
  reminder: { enabled: boolean; time: string; days: number[] }
  highContrast: boolean
  cbSafe: boolean
  captions: boolean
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
  reduceMotion: 'system',
  textScale: 1,
  compact: false,
  masterVolume: 0.8,
  showTargetHints: true,
  reminder: { enabled: false, time: '18:00', days: [0, 1, 2, 3, 4, 5, 6] },
  highContrast: false,
  cbSafe: false,
  captions: true,
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (p) => set(p),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'sonaq-settings',
      version: 2,
      migrate: (persisted) => ({ ...DEFAULT_SETTINGS, ...((persisted as Partial<SettingsData>) ?? {}) }) as never,
    },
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

/** Apply reduce-motion preference to <html data-reduce-motion>. 'system' removes the override. */
export function applyMotionPref(pref: SettingsData['reduceMotion'] = useSettings.getState().reduceMotion) {
  if (typeof document === 'undefined') return
  if (pref === 'system') delete document.documentElement.dataset.reduceMotion
  else document.documentElement.dataset.reduceMotion = pref
}

/** Apply text scale via root font-size (rem-based type scales with it). */
export function applyTextScale(scale: number = useSettings.getState().textScale) {
  if (typeof document === 'undefined') return
  document.documentElement.style.fontSize = scale === 1 ? '' : `${scale * 100}%`
}

/** Apply high-contrast mode to <html data-contrast>. */
export function applyContrast(high: boolean = useSettings.getState().highContrast) {
  if (typeof document === 'undefined') return
  if (high) document.documentElement.dataset.contrast = 'high'
  else delete document.documentElement.dataset.contrast
}

/** Apply every appearance setting at once. Call at app start and subscribe to changes. */
export function applyAppearance() {
  const s = useSettings.getState()
  applyTheme(s.theme)
  applyMotionPref(s.reduceMotion)
  applyTextScale(s.textScale)
  applyContrast(s.highContrast)
  if (s.compact) document.documentElement.dataset.density = 'compact'
  else delete document.documentElement.dataset.density
}
