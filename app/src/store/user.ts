import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { UserProfile } from '@/types'
import { defaultProfile } from '@/engine/assessment'

interface UserState {
  profile: UserProfile
  setProfile: (p: UserProfile) => void
  patch: (p: Partial<UserProfile>) => void
  completeOnboarding: (p?: Partial<UserProfile>) => void
  reset: () => void
}

export const useUser = create<UserState>()(
  persist(
    (set) => ({
      profile: defaultProfile(),
      setProfile: (profile) => set({ profile: normalizeProfile(profile) }),
      patch: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      completeOnboarding: (p) =>
        set((s) => ({ profile: { ...s.profile, ...p, onboarded: true, createdAt: s.profile.createdAt || Date.now() } })),
      reset: () => set({ profile: defaultProfile() }),
    }),
    {
      name: 'sonaq-user',
      version: 1,
      // Older or partial saved profiles (earlier app versions, cloud restores, quick onboarding) can lack
      // fields newer code relies on. Fill every gap from the defaults so no screen sees a partial profile.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<UserState>
        return { ...current, ...p, profile: normalizeProfile(p.profile) }
      },
    },
  ),
)

/** A complete profile: saved values win, missing or malformed fields fall back to the defaults. */
export function normalizeProfile(p?: Partial<UserProfile> | null): UserProfile {
  const d = defaultProfile()
  const out = { ...d, ...(p ?? {}) } as UserProfile
  if (!Array.isArray(out.languages)) out.languages = d.languages
  if (!Array.isArray(out.goals)) out.goals = d.goals
  if (typeof out.toneDeafConcern !== 'boolean') out.toneDeafConcern = d.toneDeafConcern
  if (![10, 20, 30, 45].includes(out.dailyMinutes)) out.dailyMinutes = d.dailyMinutes
  if (!out.trackId) out.trackId = d.trackId
  if (!out.voiceType) out.voiceType = d.voiceType
  if (!out.experience) out.experience = d.experience
  return out
}
