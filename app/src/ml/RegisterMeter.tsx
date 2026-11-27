import { AudioWaveform, Info } from 'lucide-react'
import { cn } from '@/ui'
import type { TechName, VoxSenseResult } from './types'

const CHIP_LABEL: Record<TechName, string> = {
  vibrato: 'Vibrato', breathy: 'Breathy', straight: 'Straight', pressed: 'Pressed', belt: 'Belt', fry: 'Fry', trill: 'Trill',
}
const CLS_LABEL = { chest: 'Chest', mix: 'Mix', head: 'Head', falsetto: 'Falsetto' } as const

export interface RegisterMeterProps {
  result: VoxSenseResult | null
  /** Shown in the badge even before the first result. */
  source: 'lite' | 'model'
  className?: string
}

/** Compact chest to head meter with technique chips. Advisory only: copy says "possible tension", never a diagnosis. */
export function RegisterMeter({ result, source, className }: RegisterMeterProps) {
  const badge = result?.source ?? source
  const chips = result
    ? (Object.entries(result.techniques) as [TechName, number][])
        .filter(([, v]) => v >= 0.5)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
    : []
  const tense = !!result && result.strain >= 0.6 && result.confidence >= 0.3
  const pos = result ? result.register.position : 0.5
  const label = result ? `${CLS_LABEL[result.register.cls]} ${Math.round(pos * 100)} percent toward head` : 'Waiting for your voice'

  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)} aria-live="off">
      <AudioWaveform className="size-4 shrink-0 text-fg-3" aria-hidden />
      <div className="flex w-32 shrink-0 flex-col gap-0.5 sm:w-40">
        <div className="relative h-1.5 rounded-full bg-ink-700" role="meter" aria-label="Register, chest to head" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos * 100)} aria-valuetext={label}>
          <div className="absolute inset-0 rounded-full opacity-60" style={{ background: 'linear-gradient(90deg, var(--color-violet), var(--color-ember))' }} aria-hidden />
          <span
            className={cn('absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full border border-[var(--color-violet)] bg-fg shadow-e1 transition-[left,opacity] duration-300', result ? 'opacity-100' : 'opacity-30')}
            style={{ left: `calc(${pos * 100}% - 7px)` }}
            aria-hidden
          />
        </div>
        <div className="flex justify-between text-micro text-fg-3" aria-hidden>
          <span>Chest</span>
          <span>Head</span>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
        {chips.map(([k]) => (
          <span key={k} className="surface-2 shrink-0 rounded-full px-2 py-0.5 text-micro font-semibold text-fg-2">{CHIP_LABEL[k]}</span>
        ))}
        {tense && (
          <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-micro font-semibold text-near" style={{ background: 'color-mix(in srgb, var(--color-near) 16%, transparent)' }} role="status">
            <Info className="size-3" aria-hidden />
            Possible tension
          </span>
        )}
        {!result && <span className="truncate text-micro text-fg-3">Sing to see your register</span>}
      </div>
      <span
        className="surface-2 shrink-0 rounded-full px-2 py-0.5 text-micro font-semibold text-fg-3"
        title={badge === 'model' ? 'Trained on-device model' : 'Simple on-device signal analysis (no model installed)'}
      >
        {badge === 'model' ? 'Model' : 'Lite'}
      </span>
    </div>
  )
}
