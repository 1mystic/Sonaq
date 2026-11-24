import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Ear, Timer, Waves } from 'lucide-react'
import { Badge, Button, Card, KeyboardViz, RegisterMapViz, StatTile } from '@/ui'
import { midiToNote, noteRange, noteToMidi } from '@/audio'
import { comfortableFromRange, estimateVoiceType } from '@/engine'
import { getTrack } from '@/content'
import { useProgress, useUser } from '@/store'
import { cap } from '../core/format'
import { trackIcon } from '../core/icons'
import type { StepProps } from './shared'

export function ResultsStep({ draft }: StepProps) {
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const range = draft.range
  const voiceType = range ? estimateVoiceType(range.low, range.high) : 'unknown'
  const comfortable = range ? comfortableFromRange(range) : undefined
  const track = getTrack(draft.trackId)
  const b = draft.baseline

  const finish = async () => {
    setBusy(true)
    const wasOnboarded = useUser.getState().profile.onboarded
    const prev = useUser.getState().profile
    useUser.getState().completeOnboarding({
      name: draft.name.trim() || prev.name,
      goals: draft.goals,
      trackId: draft.trackId,
      experience: draft.experience,
      dailyMinutes: draft.dailyMinutes,
      languages: draft.languages,
      toneDeafConcern: draft.toneDeafConcern,
      voiceType: range ? voiceType : prev.voiceType,
      range: range ?? prev.range,
      comfortable: comfortable ?? prev.comfortable,
      baseline: { ...prev.baseline, ...b },
    })
    // A range re-test must not wipe the user's mastery; only a fresh setup re-seeds skills.
    if (!wasOnboarded) useProgress.getState().initSkills()
    await (wasOnboarded ? useProgress.getState().regenerateToday() : useProgress.getState().ensureToday())
    nav('/', { replace: true })
  }

  return (
    <div className="flex flex-col pb-4">
      <h1 className="text-title font-bold">{draft.name ? `${draft.name.trim()}, here's your starting point` : "Here's your starting point"}</h1>
      <p className="mt-2 text-body text-fg-2">Baselines are a snapshot, not a verdict. They tune your first plan.</p>

      <Card className="mt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-micro uppercase text-fg-2">Voice type (estimate)</p>
            <p className="mt-1 text-title font-bold">{voiceType === 'unknown' ? 'Not measured' : cap(voiceType)}</p>
          </div>
          {range && <Badge>{range.low} - {range.high}</Badge>}
        </div>
        {range ? (
          <div className="mt-4 flex flex-col gap-4">
            <KeyboardViz
              from={midiToNote(noteToMidi(range.low) - 1)}
              to={midiToNote(noteToMidi(range.high) + 1)}
              highlight={noteRange((comfortable ?? range).low, (comfortable ?? range).high)}
            />
            <RegisterMapViz voiceType={voiceType} />
          </div>
        ) : (
          <p className="mt-3 text-meta text-fg-2">You skipped the range finder. Re-test any time from your profile.</p>
        )}
      </Card>

      <div className="mt-3 grid grid-cols-3 gap-3">
        <StatTile icon={<Waves />} value={b.pitchCents != null ? `${b.pitchCents}c` : '-'} label="pitch" />
        <StatTile icon={<Timer />} value={b.rhythmMs != null ? `${b.rhythmMs}ms` : '-'} label="rhythm" />
        <StatTile icon={<Ear />} value={b.earScore != null ? `${Math.round(b.earScore * 100)}%` : '-'} label="ear" />
      </div>

      {track && (
        <Card className="mt-3 flex items-center gap-3">
          <span className="surface-2 inline-flex size-12 shrink-0 items-center justify-center rounded-sm text-fg-2">{trackIcon(track.icon)}</span>
          <div className="min-w-0">
            <p className="text-micro uppercase text-fg-2">Your track</p>
            <p className="truncate text-body font-semibold">{track.title}</p>
          </div>
        </Card>
      )}

      <Button className="mt-8" size="lg" full loading={busy} onClick={finish}>Your plan is ready</Button>
    </div>
  )
}
