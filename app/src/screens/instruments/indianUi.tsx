import type { ReactNode } from 'react'
import { Chip, SegmentedControl, cn } from '@/ui'
import { SA_CHOICES, SWARASTHANAS, type Intonation } from '@/audio/indian/theory'
import { Label } from './shared'
import { useIndianStore } from './indianStore'

const mod12 = (n: number) => ((n % 12) + 12) % 12

/** A swara written the Indian way: komal is underlined, tivra Ma carries a prime, a dot below marks the lower octave and a dot above the upper. */
export function SwaraLabel({ semi, className, plain }: { semi: number; className?: string; plain?: boolean }) {
  const s = SWARASTHANAS[mod12(semi)]
  const oct = Math.floor(semi / 12)
  const dots = Math.min(2, Math.abs(oct))
  return (
    <span className={cn('relative inline-block whitespace-nowrap font-semibold leading-none', className)} aria-label={plain ? undefined : `${s.name}${oct < 0 ? ' lower octave' : oct > 0 ? ' upper octave' : ''}`}>
      <span className={cn(s.komal && 'border-b-2 border-current pb-px')}>{s.base}</span>
      {s.tivra && <span aria-hidden className="align-top text-[0.8em]">′</span>}
      {oct !== 0 && (
        <span aria-hidden className={cn('pointer-events-none absolute left-1/2 flex -translate-x-1/2 gap-0.5', oct > 0 ? '-top-1.5' : s.komal ? '-bottom-2.5' : '-bottom-2')}>
          {Array.from({ length: dots }, (_, i) => <span key={i} className="size-[3px] rounded-full bg-current" />)}
        </span>
      )}
    </span>
  )
}

export function SaPicker({ saPc, onChange, label = 'Sa (your key)' }: { saPc: number; onChange: (pc: number) => void; label?: string }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sa">
        {SA_CHOICES.map((k, i) => <Chip key={k} selected={i === saPc} onClick={() => onChange(i)}>{k}</Chip>)}
      </div>
    </div>
  )
}

export function IntonationPicker({ value, onChange, className }: { value: Intonation; onChange: (i: Intonation) => void; className?: string }) {
  return (
    <div className={className}>
      <Label>Intonation</Label>
      <SegmentedControl<Intonation>
        aria-label="Intonation"
        value={value}
        onChange={onChange}
        options={[{ value: 'just', label: 'Just (pure)' }, { value: 'equal', label: 'Equal (piano)' }]}
      />
      <p className="mt-2 max-w-[52ch] text-meta text-fg-2">
        {value === 'just'
          ? 'Just intonation tunes each swara as a pure ratio to Sa, so Pa is exactly 3:2. It is how a tanpura and a trained voice sound.'
          : 'Equal tempering divides the octave into 12 equal steps, as a piano does. Pa sits about 2 cents below pure.'}
      </p>
    </div>
  )
}

/** Sa and intonation controls bound to the shared store. */
export function SaControls({ showIntonation = true }: { showIntonation?: boolean }) {
  const saPc = useIndianStore((s) => s.saPc)
  const setSaPc = useIndianStore((s) => s.setSaPc)
  const intonation = useIndianStore((s) => s.intonation)
  const setIntonation = useIndianStore((s) => s.setIntonation)
  return (
    <div className="space-y-6">
      <SaPicker saPc={saPc} onChange={setSaPc} />
      {showIntonation && <IntonationPicker value={intonation} onChange={setIntonation} />}
    </div>
  )
}

export function SwaraLegend({ className }: { className?: string }) {
  return (
    <p className={cn('max-w-[60ch] text-meta text-fg-2', className)}>
      Notes are named from Sa: Sa Re Ga Ma Pa Dha Ni. An <span className="border-b-2 border-current pb-px font-semibold text-fg">underline</span> marks komal (flat) Re, Ga, Dha and Ni. Ma<span className="font-semibold text-fg">′</span> is tivra (sharp) Ma. A dot below is the lower octave, a dot above the upper.
    </p>
  )
}

export const slider = 'h-11 w-full accent-[var(--color-flare)]'

export function RangeRow({ id, label, value, min, max, step = 1, onChange, text }: { id: string; label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; text: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-micro uppercase tracking-wide text-fg-2">{label}</label>
        <span className="font-mono text-meta tabular-nums text-fg-2">{text}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className={slider} />
    </div>
  )
}
