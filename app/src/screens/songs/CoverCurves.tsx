import { useMemo } from 'react'
import type { CoverSettings, TakeAnalysis } from '@/cover'

interface Props {
  analysis: TakeAnalysis
  strength: CoverSettings['strength']
}

const W = 640
const H = 140
const MAX_PTS = 320

function path(vals: (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
  let d = ''
  let pen = false
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i]
    if (v === null || !Number.isFinite(v)) { pen = false; continue }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`
    pen = true
  }
  return d
}

/** Before/after pitch curves: target (apricot line), sung before (faint), corrected (solid). Decorative; the summary text carries the meaning. */
export function CoverCurves({ analysis, strength }: Props) {
  const geo = useMemo(() => {
    const n = analysis.midi.length
    const step = Math.max(1, Math.ceil(n / MAX_PTS))
    const pick = <T,>(a: T[]) => a.filter((_, i) => i % step === 0)
    const before = pick(analysis.midi)
    const target = pick(analysis.target)
    const after = analysis.corrected?.length
      ? pick(analysis.corrected)
      : before.map((m, i) => {
          const t = target[i]
          if (m === null) return null
          if (t === null || t === undefined) return m
          return m + (t - m) * strength
        })
    const all = [...before, ...target].filter((v): v is number => v !== null && Number.isFinite(v))
    const lo = all.length ? Math.min(...all) - 1 : 55
    const hi = all.length ? Math.max(...all) + 1 : 69
    const x = (i: number) => (before.length > 1 ? (i / (before.length - 1)) * W : 0)
    const y = (v: number) => H - ((v - lo) / Math.max(1, hi - lo)) * (H - 8) - 4
    return { before: path(before, x, y), target: path(target, x, y), after: path(after, x, y) }
  }, [analysis, strength])

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[140px] w-full" preserveAspectRatio="none" aria-hidden>
      <path d={geo.target} fill="none" stroke="var(--color-violet)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} vectorEffect="non-scaling-stroke" />
      <path d={geo.before} fill="none" stroke="var(--color-fg-3)" strokeWidth={1.5} strokeLinejoin="round" opacity={0.6} vectorEffect="non-scaling-stroke" />
      <path d={geo.after} fill="none" stroke="var(--color-flare)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
