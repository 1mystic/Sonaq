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
      setProfile: (profile) => set({ profile }),
      patch: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      completeOnboarding: (p) =>
        set((s) => ({ profile: { ...s.profile, ...p, onboarded: true, createdAt: s.profile.createdAt || Date.now() } })),
      reset: () => set({ profile: defaultProfile() }),
    }),
    { name: 'resona-user', version: 1 },
  ),
)
