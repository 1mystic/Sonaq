import { useId } from 'react'
import { AccentDefs } from './shared'
import { INTERVAL_NAMES, midiToNote, noteToMidi } from './noteUtils'
import type { PlayHandler } from './noteUtils'

export interface IntervalVizProps { from: string; semitones: number; onPlay?: PlayHandler; className?: string }
export function IntervalViz({ from, semitones, onPlay, className }: IntervalVizProps) {
  const id = useId().replace(/:/g, '')
  const a = noteToMidi(from)
  const b = a + semitones
  const lo = Math.min(a, b) - 1
  const hi = Math.max(a, b) + 1
  const rows = Math.min(hi - lo, 26)
  const rowH = Math.max(8, Math.min(16, 180 / rows))
  const H = (hi - lo) * rowH + 16
  const y = (m: number) => 8 + (hi - m) * rowH
  const name = INTERVAL_NAMES[Math.abs(semitones)] ?? `${Math.abs(semitones)} semitones`
  const up = semitones >= 0
  return (
    <div className={className}>
      <svg viewBox={`0 0 220 ${H}`} className="mx-auto w-full max-w-[280px]" role="img" aria-label={`${name}: ${midiToNote(a)} to ${midiToNote(b)}, ${Math.abs(semitones)} semitones`}
        onClick={onPlay ? () => onPlay([midiToNote(a), midiToNote(b)]) : undefined}>
        <defs><AccentDefs id={id} vertical /></defs>
        {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((m) => (
          <line key={m} x1={50} x2={130} y1={y(m)} y2={y(m)} stroke="var(--color-line-strong)" />
        ))}
        <path d={`M150 ${y(a)} H158 V${y(b)} H150`} fill="none" stroke={`url(#${id})`} strokeWidth={2} strokeLinecap="round" />
        {[a, b].map((m, i) => (
          <g key={i}>
            <circle cx={90} cy={y(m)} r={7} fill={i === 0 ? 'var(--color-fg)' : `url(#${id})`} />
            <text x={42} y={y(m) + 4} textAnchor="end" fontSize={11} fontWeight={600} fill="var(--color-fg)">{midiToNote(m)}</text>
          </g>
        ))}
        <text x={166} y={(y(a) + y(b)) / 2 + 4} fontSize={12} fontWeight={700} fill="var(--color-fg)" className="font-mono">{Math.abs(semitones)}</text>
      </svg>
      <p className="mt-2 text-center text-body font-semibold">{name} <span className="text-meta font-normal text-fg-2">{up ? 'up' : 'down'}, {Math.abs(semitones)} semitone{Math.abs(semitones) === 1 ? '' : 's'}</span></p>
    </div>
  )
}
