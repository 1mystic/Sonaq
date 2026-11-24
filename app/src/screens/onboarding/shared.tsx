import type { ReactNode } from 'react'
import { Button } from '@/ui'
import type { Goal, LangCode, NoteName, TrackId, UserProfile } from '@/types'

export interface Draft {
  name: string
  goals: Goal[]
  trackId: TrackId
  trackTouched: boolean
  experience: UserProfile['experience']
  dailyMinutes: UserProfile['dailyMinutes']
  languages: LangCode[]
  toneDeafConcern: boolean
  toneDeafAnswer: 'yes' | 'not-sure' | 'no' | null
  range?: { low: NoteName; high: NoteName }
  baseline: { pitchCents?: number; rhythmMs?: number; earScore?: number }
  audioSkipped: boolean
}

export interface StepProps {
  draft: Draft
  update: (p: Partial<Draft>) => void
  next: () => void
  /** Jump to the results step (skip all audio tests). */
  skipAudio: () => void
}

/** Standard step layout: heading, body, sticky footer actions. */
export function StepShell({ title, subtitle, children, footer }: { title: ReactNode; subtitle?: ReactNode; children?: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100dvh-120px)] flex-col">
      <h1 className="text-title font-bold">{title}</h1>
      {subtitle && <p className="mt-2 text-body text-fg-2">{subtitle}</p>}
      <div className="mt-6 flex-1">{children}</div>
      {footer && <div className="mt-6 flex flex-col gap-3">{footer}</div>}
    </div>
  )
}

export function ContinueButton({ onClick, disabled, children = 'Continue' }: { onClick: () => void; disabled?: boolean; children?: ReactNode }) {
  return <Button size="lg" full onClick={onClick} disabled={disabled}>{children}</Button>
}

export function SkipButton({ onClick, children = 'Skip this test' }: { onClick: () => void; children?: ReactNode }) {
  return <Button size="lg" full variant="ghost" onClick={onClick}>{children}</Button>
}
