import { useId } from 'react'
import type { KeyboardEvent } from 'react'
import { AccentDefs } from './shared'
import { SARGAM, SOLFEGE, isBlack, midiToNote, noteToMidi, pitchClass } from './noteUtils'
import type { PlayHandler } from './noteUtils'

export interface KeyboardVizProps {
  from: string
  to: string
  highlight?: string[]
  labels?: 'note' | 'sargam' | 'solfege' | 'none'
  /** Root pitch class for sargam/solfege (default C) */
  root?: string
  onKey?: (note: string) => void
  onPlay?: PlayHandler
  height?: number
  className?: string
}

export function KeyboardViz({ from, to, highlight = [], labels = 'note', root = 'C', onKey, onPlay, height = 112, className }: KeyboardVizProps) {
  const id = useId().replace(/:/g, '')
  const lo = noteToMidi(from)
  const hi = Math.max(lo, noteToMidi(to))
  const rootPc = noteToMidi(root + '4') % 12
  const hl = new Set(highlight.map(noteToMidi))
  const W = 24
  const whites: number[] = []
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m)
  const widthOf = whites.length * W
  const xOf = (m: number) => {
    const wi = whites.filter((w) => w < m).length
    return isBlack(m) ? wi * W - W * 0.3 : wi * W
  }
  const interactive = !!(onKey || onPlay)
  const press = (m: number) => { const n = midiToNote(m); onKey?.(n); onPlay?.([n]) }
  const keyProps = (m: number) =>
    interactive
      ? {
          role: 'button' as const,
          tabIndex: 0,
          'aria-label': midiToNote(m),
          onClick: () => press(m),
          onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(m) } },
          style: { cursor: 'pointer' },
        }
      : {}
  const label = (m: number) => {
    if (labels === 'none') return ''
    const rel = (((m - rootPc) % 12) + 12) % 12
    if (labels === 'sargam') return SARGAM[rel]
    if (labels === 'solfege') return SOLFEGE[rel]
    return pitchClass(m) + (pitchClass(m) === 'C' || whites.length <= 15 ? Math.floor(m / 12) - 1 : '')
  }
  const showLabels = labels !== 'none' && (whites.length <= 15 || labels === 'note')
  const fs = whites.length <= 15 ? 8 : 7
  return (
    <svg viewBox={`0 0 ${widthOf} ${height}`} className={className ?? 'w-full'} role="img" aria-label={`Keyboard ${from} to ${to}`}>
      <defs><AccentDefs id={id} vertical /></defs>
      {whites.map((m) => (
        <g key={m} {...keyProps(m)}>
          <rect x={xOf(m) + 0.5} y={0.5} width={W - 1} height={height - 1} rx={4} fill={hl.has(m) ? `url(#${id})` : 'var(--color-fg)'} />
          {showLabels && (labels !== 'note' || pitchClass(m) === 'C' || whites.length <= 15 || hl.has(m)) && (
            <text x={xOf(m) + W / 2} y={height - 8} textAnchor="middle" fontSize={fs} fontWeight={600} fill={hl.has(m) ? 'var(--color-fg)' : 'var(--color-on-light)'}>
              {label(m)}
            </text>
          )}
        </g>
      ))}
      {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(isBlack).map((m) => (
        <g key={m} {...keyProps(m)}>
          <rect x={xOf(m)} y={0} width={W * 0.6} height={height * 0.6} rx={3} fill={hl.has(m) ? `url(#${id})` : 'var(--color-ink-900)'} stroke="var(--color-ink-700)" strokeWidth={1} />
        </g>
      ))}
    </svg>
  )
}
