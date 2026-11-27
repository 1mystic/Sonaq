import { Hand, Plus, Square, Undo2 } from 'lucide-react'
import { Button, SegmentedControl, cn } from '@/ui'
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
  onAdd: () => void
  className?: string
}

export function TapPanel({ rows, cursor, active, countIn, rate, onRate, onStart, onStop, onUndo, onTapDown, onTapUp, onAdd, className }: TapPanelProps) {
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
          rows.length ? <span className="text-meta text-fg-2">All lines tapped.</span> : <Button size="sm" icon={<Plus />} onClick={onAdd}>Add lyrics</Button>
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
      </div>
      <div className="flex items-center gap-3">
        <span className="text-micro text-fg-3">Speed</span>
        <SegmentedControl
          aria-label="Tapping speed"
          className="flex-1"
          value={String(rate)}
          onChange={(v) => onRate(Number(v))}
          options={[{ value: '0.5', label: '0.5x' }, { value: '0.75', label: '0.75x' }, { value: '1', label: '1x' }]}
        />
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-micro text-fg-3">
        <span><Kbd>Space</Kbd> tap (hold for length)</span>
        <span><Kbd>Backspace</Kbd> undo</span>
        <span><Kbd>J</Kbd> <Kbd>K</Kbd> <Kbd>L</Kbd> seek</span>
      </p>
    </div>
  )
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="surface-2 inline-block rounded-xs px-1.5 py-0.5 font-mono text-[0.6875rem] leading-none text-fg-2">{children}</kbd>
}
