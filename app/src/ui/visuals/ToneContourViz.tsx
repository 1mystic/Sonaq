import { useId } from 'react'
import { AccentDefs } from './shared'

export interface ToneContourVizProps { tones: { label: string; points: number[] }[]; className?: string }
export function ToneContourViz({ tones, className }: ToneContourVizProps) {
  const id = useId().replace(/:/g, '')
  const lo = 1
  const hi = 5
  const W = 96, H = 72, px = 12, py = 10
  return (
    <div className={className ?? 'grid grid-cols-2 gap-3'} role="img" aria-label={`Tone contours: ${tones.map((t) => t.label).join(', ')}`}>
      {tones.map((t) => {
        const pts = t.points.map((v, i) => [px + (t.points.length === 1 ? 0.5 : i / (t.points.length - 1)) * (W - px * 2), py + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (H - py * 2)])
        const last = pts[pts.length - 1]
        return (
          <div key={t.label} className="surface-2 flex flex-col items-center rounded-lg p-3">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
              <defs><AccentDefs id={`${id}`} /></defs>
              {[0, 0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1={px} x2={W - px} y1={py + f * (H - py * 2)} y2={py + f * (H - py * 2)} stroke="var(--color-line)" />)}
              <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={`url(#${id})`} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
              {last && <circle cx={last[0]} cy={last[1]} r={4} fill="var(--color-fg)" />}
            </svg>
            <span className="mt-1 text-meta font-semibold">{t.label}</span>
          </div>
        )
      })}
    </div>
  )
}
