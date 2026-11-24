import { useId } from 'react'
import { AccentDefs } from './shared'

export type WaveKind = 'sine' | 'bright' | 'dark' | 'breathy' | 'pressed' | 'vibrato'
const LABELS: Record<WaveKind, string> = {
  sine: 'Pure (sine)', bright: 'Bright (many overtones)', dark: 'Dark (few overtones)',
  breathy: 'Breathy (air noise)', pressed: 'Pressed (tight, clipped)', vibrato: 'Vibrato (pitch wobble)',
}

function noise(i: number) {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}
function sample(kind: WaveKind, t: number, i: number): number {
  const p = 2 * Math.PI * t * 4 // 4 cycles across
  switch (kind) {
    case 'sine': return Math.sin(p)
    case 'bright': { let s = 0; for (let n = 1; n <= 9; n += 2) s += Math.sin(n * p) / n ** 0.6; return s / 1.9 }
    case 'dark': return Math.sin(p) + 0.3 * Math.sin(2 * p) * 0.8 + 0.06 * Math.sin(3 * p)
    case 'breathy': return 0.7 * Math.sin(p) + 0.3 * noise(i)
    case 'pressed': return Math.tanh(3.2 * Math.sin(p)) + 0.15 * Math.sin(5 * p)
    case 'vibrato': return Math.sin(p + 1.6 * Math.sin(2 * Math.PI * t * 1.2))
  }
}

export interface WaveformVizProps { compare: WaveKind[]; className?: string }
export function WaveformViz({ compare, className }: WaveformVizProps) {
  const id = useId().replace(/:/g, '')
  const W = 320
  const rowH = 64
  const N = 160
  return (
    <svg viewBox={`0 0 ${W} ${rowH * compare.length}`} className={className ?? 'w-full'} role="img" aria-label={`Waveforms: ${compare.join(', ')}`}>
      <defs><AccentDefs id={id} /></defs>
      {compare.map((k, r) => {
        const cy = r * rowH + rowH / 2 + 6
        const d = Array.from({ length: N + 1 }, (_, i) => {
          const v = Math.max(-1.2, Math.min(1.2, sample(k, i / N, i)))
          return `${i === 0 ? 'M' : 'L'}${((i / N) * (W - 8) + 4).toFixed(1)} ${(cy - v * 18).toFixed(1)}`
        }).join('')
        return (
          <g key={k + r}>
            <line x1={4} x2={W - 4} y1={cy} y2={cy} stroke="var(--color-line-strong)" strokeDasharray="2 4" />
            <text x={6} y={r * rowH + 12} fontSize={10} fontWeight={600} fill="var(--color-fg-2)">{LABELS[k]}</text>
            <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth={2} strokeLinejoin="round" />
          </g>
        )
      })}
    </svg>
  )
}
