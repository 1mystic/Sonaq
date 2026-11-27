import { Hand, Square, Undo2 } from 'lucide-react'
import { Button, Chip, cn } from '@/ui'
import type { Row } from './types'

export interface TapPanelProps {
  rows: Row[]
  /** Index of the next line to tap. */
  cursor: number
  active: boolean
  countIn: number | null
  rate: number
  onRate: (r: number) => void
  onStart: () => void
  onStop: () => void
  onUndo: () => void
  onTapDown: () => void
  onTapUp: () => void
  className?: string
}

export function TapPanel({ rows, cursor, active, countIn, rate, onRate, onStart, onStop, onUndo, onTapDown, onTapUp, className }: TapPanelProps) {
  const next = rows[cursor]
  const done = cursor >= rows.length
  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-body font-semibold">Tap to sync</h3>
        <span className="font-mono text-micro text-fg-3 tabular-nums">{Math.min(cursor, rows.length)} / {rows.length}</span>
      </div>
      <div className="field min-h-[3.25rem] rounded-md px-3 py-2 text-center" aria-live="polite">
        {countIn != null ? (
          <span className="text-title font-bold tabular-nums text-violet">{countIn}</span>
        ) : done ? (
          <span className="text-meta text-fg-2">{rows.length ? 'All lines tapped.' : 'Add lyrics first.'}</span>
        ) : (
          <>
            <span className="block text-micro text-fg-3">{active ? 'Tap as this line starts' : 'Next line'}</span>
            <span className="block truncate text-body font-semibold">{next?.text}</span>
          </>
        )}
      </div>
      {active ? (
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); onTapDown() }}
          onPointerUp={onTapUp}
          onPointerCancel={onTapUp}
          disabled={countIn != null || done}
          className="interactive-accent bg-accent text-on-accent shadow-glow flex h-28 w-full touch-manipulation select-none items-center justify-center gap-3 rounded-xl text-section font-bold disabled:opacity-50 sm:h-32 lg:h-36"
          aria-label="Tap: mark the start of the next line (Space)"
        >
          <Hand className="size-7" aria-hidden /> Tap
        </button>
      ) : (
        <Button full size="lg" icon={<Hand />} onClick={onStart} disabled={!rows.length}>Start tapping</Button>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {active && <Button variant="surface" size="sm" icon={<Square />} onClick={onStop}>Stop</Button>}
        <Button variant="surface" size="sm" icon={<Undo2 />} onClick={onUndo} disabled={cursor <= 0}>Undo tap</Button>
        <span className="ml-auto text-micro text-fg-3">Speed</span>
        {[0.5, 0.75, 1].map((r) => (
          <Chip key={r} selected={Math.abs(rate - r) < 0.01} onClick={() => onRate(r)} aria-label={`Playback speed ${r}x`}>{r}x</Chip>
        ))}
      </div>
      <p className="text-micro text-fg-3">Space taps (hold for the line length), Backspace undoes. Tapping starts after a 3 count-in from the playhead. Slower speed keeps pitch.</p>
    </div>
  )
}
