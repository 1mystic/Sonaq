import { accidentalOf, diatonicIndex } from './noteUtils'
import type { PlayHandler } from './noteUtils'

export interface StaffVizProps {
  notes: string[]
  clef?: 'treble' | 'bass'
  onPlay?: PlayHandler
  className?: string
}

export function StaffViz({ notes, clef = 'treble', onPlay, className }: StaffVizProps) {
  const LS = 12 // line spacing
  const step = LS / 2
  const top = 44
  const bottomIdx = clef === 'treble' ? 30 /* E4 */ : 18 /* G2 */
  const yLine = (n: number) => top + 4 * LS - n * LS // n = 0..4 from bottom
  const yOf = (d: number) => top + 4 * LS - (d - bottomIdx) * step
  const gap = 44
  const x0 = 72
  const width = x0 + Math.max(notes.length, 1) * gap + 12
  const height = top + 4 * LS + 52
  const stroke = 'var(--color-fg-2)'
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className ?? 'w-full'} role="img" aria-label={`Staff: ${notes.join(' ')}`}
      onClick={onPlay ? () => onPlay(notes) : undefined}>
      {[0, 1, 2, 3, 4].map((n) => (
        <line key={n} x1={8} x2={width - 8} y1={yLine(n)} y2={yLine(n)} stroke={stroke} strokeWidth={1} />
      ))}
      <line x1={8} x2={8} y1={yLine(4)} y2={yLine(0)} stroke={stroke} strokeWidth={1} />
      {clef === 'treble' ? (
        <path d={`M30 ${yLine(0) + 22} C14 ${yLine(0) + 20} 14 ${yLine(0) + 4} 28 ${yLine(0) + 2} C42 ${yLine(0)} 44 ${yLine(2)} 34 ${yLine(3)} C26 ${yLine(4) - 2} 30 ${yLine(4) - 14} 34 ${yLine(4) - 18} C38 ${yLine(4) - 8} 34 ${yLine(1)} 30 ${yLine(0) + 6} C26 ${yLine(0) - 6} 22 ${yLine(1)} 28 ${yLine(1) - 2} C34 ${yLine(1) - 4} 36 ${yLine(0)} 30 ${yLine(0) + 22} Z`}
          fill="none" stroke="var(--color-fg)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <g fill="var(--color-fg)" stroke="var(--color-fg)" strokeWidth={2} strokeLinecap="round">
          <path d={`M20 ${yLine(3)} C32 ${yLine(4) + 1} 44 ${yLine(3) + 4} 40 ${yLine(2) + 4} C38 ${yLine(1) + 4} 28 ${yLine(0) + 4} 18 ${yLine(0) + 12}`} fill="none" />
          <circle cx={20} cy={yLine(3)} r={4} stroke="none" />
          <circle cx={48} cy={yLine(3) + 1} r={1.8} stroke="none" />
          <circle cx={48} cy={yLine(2) - 1} r={1.8} stroke="none" />
        </g>
      )}
      {notes.map((n, i) => {
        const d = diatonicIndex(n)
        const x = x0 + i * gap + gap / 2
        const y = yOf(d)
        const off = d - bottomIdx
        const ledgers: number[] = []
        if (off < 0) for (let o = -2; o >= off; o -= 2) ledgers.push(yOf(bottomIdx + o))
        if (off > 8) for (let o = 10; o <= off; o += 2) ledgers.push(yOf(bottomIdx + o))
        const acc = accidentalOf(n)
        const stemUp = off < 4
        return (
          <g key={i}>
            {ledgers.map((ly, k) => <line key={k} x1={x - 11} x2={x + 11} y1={ly} y2={ly} stroke={stroke} strokeWidth={1} />)}
            {acc && <text x={x - 20} y={y + 5} fontSize={16} fill="var(--color-fg)" textAnchor="middle">{acc === '#' ? '♯' : '♭'}</text>}
            <ellipse cx={x} cy={y} rx={6.5} ry={5} transform={`rotate(-20 ${x} ${y})`} fill="var(--color-flare)" />
            <line x1={stemUp ? x + 6 : x - 6} x2={stemUp ? x + 6 : x - 6} y1={y} y2={stemUp ? y - 30 : y + 30} stroke="var(--color-fg)" strokeWidth={1.5} />
            <text x={x} y={height - 8} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--color-fg-2)">{n}</text>
          </g>
        )
      })}
    </svg>
  )
}
