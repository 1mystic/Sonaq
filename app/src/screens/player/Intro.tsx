import { useState } from 'react'
import { AlertTriangle, Clock, Lightbulb, MicOff } from 'lucide-react'
import { openMic, resumeAudio } from '@/audio'
import type { Exercise, Mechanic } from '@/types'
import { Badge, BackButton, Button, Card, Tag, cn, useRecordTips } from '@/ui'
import type { Zone } from '@/ui'

export type MicNeed = 'none' | 'required' | 'optional'

export function micNeed(m: Mechanic): MicNeed {
  switch (m.kind) {
    case 'sustain': case 'pattern': case 'glide': case 'match': return 'required'
    case 'rhythm': return m.input === 'tap' ? 'none' : 'optional'
    case 'read': return m.record || m.showPitch ? 'optional' : 'none'
    default: return 'none'
  }
}

const ZONES: { skill: string; zone: Zone; label: string }[] = [
  { skill: 'chest', zone: 'chest', label: 'Chest voice' },
  { skill: 'mix', zone: 'mix', label: 'Mixed voice' },
  { skill: 'head', zone: 'head', label: 'Head voice' },
  { skill: 'falsetto', zone: 'head', label: 'Falsetto' },
]
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export default function Intro({ exercise, positionLabel, onStart, onExit }: {
  exercise: Exercise
  positionLabel?: string
  onStart: (opts: { skipMic: boolean }) => void
  onExit: () => void
}) {
  const need = micNeed(exercise.mechanic)
  const [checking, setChecking] = useState(false)
  const { confirmRecording } = useRecordTips()
  const [error, setError] = useState<string | null>(null)
  const zone = ZONES.find((z) => exercise.skills.includes(z.skill as never))
  const m = exercise.mechanic
  const fallbackLabel = m.kind === 'rhythm' ? 'Tap instead' : m.kind === 'read' ? 'Continue without mic' : null

  const start = async () => {
    void resumeAudio() // inside the user gesture
    if (need === 'none') return onStart({ skipMic: true })
    // Headphones tip before the mic opens; Cancel keeps the player on this screen.
    if (!(await confirmRecording({ kind: 'sing' }))) return
    setChecking(true); setError(null)
    openMic()
      .then((s) => { s.getTracks().forEach((t) => t.stop()); onStart({ skipMic: false }) })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not start the microphone.'))
      .finally(() => setChecking(false))
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex h-14 items-center gap-3 lg:h-16">
        <BackButton onClick={onExit} />
        <p className="text-meta text-fg-2 flex-1 font-mono">{positionLabel ?? ''}</p>
      </header>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge tone="accent">{cap(exercise.category)}</Badge>
        <Badge>Level {exercise.level}</Badge>
        {zone && <Tag zone={zone.zone}>{zone.label}</Tag>}
        <span className="text-meta text-fg-2 ml-auto inline-flex items-center gap-1.5">
          <Clock className="size-4" aria-hidden />
          <span className="font-mono">{Math.max(1, Math.round(exercise.durationSec / 60))} min</span>
        </span>
      </div>

      <h1 className="text-title mt-4 font-bold lg:text-[28px]">{exercise.title}</h1>
      <p className="text-body text-fg-2 mt-2">{exercise.summary}</p>

      <Card variant="glow" className="mt-6">
        <p className="text-meta text-fg-2 mb-1 flex items-center gap-1.5 font-semibold"><Lightbulb className="size-4" aria-hidden /> Why this works</p>
        <p className="text-body">{exercise.why}</p>
      </Card>

      <h2 className="text-section mt-8 mb-4 font-bold">How to do it</h2>
      <ol className="flex flex-col gap-4">
        {exercise.instructions.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="bg-accent text-micro flex size-7 shrink-0 items-center justify-center rounded-full font-mono font-bold">{i + 1}</span>
            <span className="text-body pt-0.5">{s}</span>
          </li>
        ))}
      </ol>

      {exercise.tips && exercise.tips.length > 0 && (
        <>
          <h2 className="text-section mt-8 mb-4 font-bold">Tips</h2>
          <ul className="text-body text-fg-2 flex list-disc flex-col gap-2 pl-5">
            {exercise.tips.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </>
      )}

      {exercise.cautions && exercise.cautions.length > 0 && (
        <div role="note" className="border-near/40 bg-near/10 mt-8 rounded-xl border p-4">
          <p className="text-near text-body mb-2 flex items-center gap-2 font-semibold"><AlertTriangle className="size-5" aria-hidden /> Go gently</p>
          <ul className="text-meta flex list-disc flex-col gap-1.5 pl-5">
            {exercise.cautions.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </div>
      )}

      {error && (
        <div role="alert" className="surface-1 border-line mt-8 rounded-xl border p-4">
          <p className="flex items-center gap-2 text-body font-semibold"><MicOff className="text-off size-5" aria-hidden /> Microphone problem</p>
          <p className="text-meta text-fg-2 mt-2">{error}</p>
          <ul className="text-meta text-fg-2 mt-3 flex list-disc flex-col gap-1.5 pl-5">
            <li><b className="text-fg">Android (Chrome):</b> tap the lock icon in the address bar, then Permissions, Microphone, Allow. Or Settings, Apps, Chrome, Permissions.</li>
            <li><b className="text-fg">iPhone / iPad:</b> Settings, Safari, Microphone, set to Ask or Allow. In Safari tap the aA icon, Website Settings, Microphone.</li>
            <li>Close other apps that may be using the mic, then retry.</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="surface" onClick={start}>Try again</Button>
            {need === 'optional' && fallbackLabel && <Button size="sm" variant="ghost" onClick={() => onStart({ skipMic: true })}>{fallbackLabel}</Button>}
          </div>
        </div>
      )}

      <div className={cn('from-ink-900 via-ink-900/90 sticky bottom-0 z-10 -mx-5 mt-auto bg-linear-to-t to-transparent px-5 pt-10 pb-6 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10')}>
        <Button variant="accent" size="lg" full loading={checking} onClick={start}>
          {need === 'required' && !error ? 'Start (mic needed)' : 'Start'}
        </Button>
      </div>
    </div>
  )
}
