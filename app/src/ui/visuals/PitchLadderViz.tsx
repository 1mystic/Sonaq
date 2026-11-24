import { useId } from 'react'
import { AccentDefs } from './shared'
import { midiToNote, noteToMidi } from './noteUtils'
import type { PlayHandler } from './noteUtils'

export interface PitchLadderVizProps {
  notes: string[]
  highlight?: string
  onPlay?: PlayHandler
  className?: string
}

export function PitchLadderViz({ notes, highlight, onPlay, className }: PitchLadderVizProps) {
  const id = useId().replace(/:/g, '')
  const mids = notes.map(noteToMidi)
  const lo = Math.min(...mids, 60)
  const hi = Math.max(...mids, 60)
  const hlm = highlight ? noteToMidi(highlight) : null
  const lo2 = hlm != null ? Math.min(lo, hlm) : lo
  const hi2 = hlm != null ? Math.max(hi, hlm) : hi
  const rowH = hi2 - lo2 > 14 ? 10 : 18
  const H = (hi2 - lo2) * rowH + 24
  const xL = 44
  const gap = 36
  const W = xL + Math.max(notes.length, 1) * gap + 8
  const y = (m: number) => 12 + (hi2 - m) * rowH
  const rungs = Array.from({ length: hi2 - lo2 + 1 }, (_, i) => lo2 + i)
  const pts = mids.map((m, i) => `${xL + i * gap + gap / 2},${y(m)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className ?? 'w-full'} role="img" aria-label={`Pitch ladder: ${notes.join(' ')}`}
      onClick={onPlay ? () => onPlay(notes) : undefined}>
      <defs><AccentDefs id={id} /></defs>
      {rungs.map((m) => {
        const named = rowH >= 18 || ![1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12)
        const on = m === hlm
        return (
          <g key={m}>
            <line x1={xL - 6} x2={W - 4} y1={y(m)} y2={y(m)} stroke={on ? 'var(--color-flare)' : 'var(--color-line-strong)'} strokeWidth={on ? 1.5 : 1} />
            {named && <text x={xL - 10} y={y(m) + 3} textAnchor="end" fontSize={9} fill={on ? 'var(--color-fg)' : 'var(--color-fg-3)'}>{midiToNote(m)}</text>}
          </g>
        )
      })}
      <polyline points={pts} fill="none" stroke={`url(#${id})`} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.7} />
      {mids.map((m, i) => (
        <circle key={i} cx={xL + i * gap + gap / 2} cy={y(m)} r={6} fill={m === hlm ? 'var(--color-fg)' : `url(#${id})`} stroke="var(--color-ink-900)" strokeWidth={2} />
      ))}
    </svg>
  )
}
