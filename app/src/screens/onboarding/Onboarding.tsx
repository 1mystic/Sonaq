import { useCallback, useState, type ComponentType } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ProgressBar, IconButton, Screen } from '@/ui'
import { ArrowLeft } from 'lucide-react'
import { useUser } from '@/store'
import { defaultProfile } from '@/engine'
import { stopAll } from '@/audio'
import { ExperienceStep, GoalsStep, NameStep, ToneDeafStep, TrackStep, WelcomeStep } from './BasicsSteps'
import { EarStep, MicStep, PitchStep, RangeStep, RhythmStep } from './AudioSteps'
import { ResultsStep } from './ResultsStep'
import type { Draft, StepProps } from './shared'

const STEPS: { id: string; C: ComponentType<StepProps> }[] = [
  { id: 'welcome', C: WelcomeStep },
  { id: 'name', C: NameStep },
  { id: 'goals', C: GoalsStep },
  { id: 'track', C: TrackStep },
  { id: 'experience', C: ExperienceStep },
  { id: 'tonedeaf', C: ToneDeafStep },
  { id: 'mic', C: MicStep },
  { id: 'range', C: RangeStep },
  { id: 'pitch', C: PitchStep },
  { id: 'rhythm', C: RhythmStep },
  { id: 'ear', C: EarStep },
  { id: 'results', C: ResultsStep },
]
const RESULTS = STEPS.length - 1

function initialDraft(): Draft {
  const p = useUser.getState().profile
  const d = defaultProfile()
  const has = p.onboarded
  return {
    name: has ? p.name : d.name,
    goals: has ? p.goals : d.goals,
    trackId: has ? p.trackId : d.trackId,
    trackTouched: has,
    experience: p.experience,
    dailyMinutes: p.dailyMinutes,
    languages: p.languages,
    toneDeafConcern: p.toneDeafConcern,
    toneDeafAnswer: has ? (p.toneDeafConcern ? 'not-sure' : 'no') : null,
    range: p.range,
    baseline: { ...p.baseline },
    audioSkipped: false,
  }
}

export default function Onboarding() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [draft, setDraft] = useState<Draft>(initialDraft)
  const [[idx, dir], setPos] = useState<[number, number]>(() => {
    const i = STEPS.findIndex((s) => s.id === params.get('step'))
    return [Math.max(0, i), 1]
  })

  const update = useCallback((p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p })), [])
  const go = useCallback((to: number, d: number) => { stopAll(); setPos([Math.max(0, Math.min(RESULTS, to)), d]) }, [])
  const next = useCallback(() => go(idx + 1, 1), [go, idx])
  const skipAudio = useCallback(() => { update({ audioSkipped: true }); go(RESULTS, 1) }, [go, update])
  const back = () => {
    if (idx === 0) { if (useUser.getState().profile.onboarded) nav(-1); return }
    go(idx - 1, -1)
  }

  const { id, C } = STEPS[idx]
  const showBack = idx > 0 || useUser.getState().profile.onboarded
  return (
    <Screen width="focus">
      <div className="flex h-14 items-center gap-3">
        <div className="w-12">
          {showBack && <IconButton icon={<ArrowLeft />} aria-label="Back" variant="ghost" onClick={back} />}
        </div>
        <ProgressBar className="flex-1" value={(idx + 1) / STEPS.length} label={`Step ${idx + 1} of ${STEPS.length}`} />
        <span className="w-12 text-right font-mono text-meta tabular-nums text-fg-2">{idx + 1}/{STEPS.length}</span>
      </div>
      <div className="mt-4 overflow-x-clip">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={id}
            custom={dir}
            initial={{ opacity: 0, x: dir * 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -32 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <C draft={draft} update={update} next={next} skipAudio={skipAudio} />
          </motion.div>
        </AnimatePresence>
      </div>
    </Screen>
  )
}
