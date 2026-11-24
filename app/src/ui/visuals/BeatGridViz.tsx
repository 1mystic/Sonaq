import { cn } from '../cn'

export interface BeatGridVizProps {
  beatsPerBar: number
  subdivision: 1 | 2 | 3 | 4
  /** accented SLOT indices (slot = beat*subdivision + subOffset, 0-based across the bar) */
  accents?: number[]
  /** hit SLOT indices (same slot numbering as accents) */
  hits?: number[]
  bpm?: number
  playing?: boolean
  className?: string
}

export function BeatGridViz({ beatsPerBar, subdivision, accents = [0], hits = [], bpm = 90, playing, className }: BeatGridVizProps) {
  const cells = beatsPerBar * subdivision
  const hitCells = new Set(hits)
  const barSec = (60 / bpm) * beatsPerBar
  return (
    <div className={cn('relative', className)} role="img" aria-label={`${beatsPerBar} beats per bar, ${subdivision} subdivisions`}>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cells}, minmax(0, 1fr))` }}>
        {Array.from({ length: cells }, (_, i) => {
          const onBeat = i % subdivision === 0
          const beat = Math.floor(i / subdivision)
          const accent = accents.includes(i)
          const hit = hitCells.has(i)
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  'w-full rounded-xs border transition-colors',
                  onBeat ? 'h-14' : 'h-10 self-end',
                  hit ? 'bg-accent border-transparent shadow-glow' : accent ? 'bg-ink-700 border-line-strong' : 'surface-2',
                )}
              />
              <span className={cn('font-mono text-micro tabular-nums', onBeat ? 'text-fg-2' : 'text-fg-3')}>
                {onBeat ? beat + 1 : subdivision === 2 ? '&' : subdivision === 4 ? ['e', '&', 'a'][(i % subdivision) - 1] : '·'}
              </span>
            </div>
          )
        })}
      </div>
      {playing && (
        <>
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 rounded-full bg-white"
            style={{ left: 0, animation: `ui-playhead ${barSec}s linear infinite`, boxShadow: '0 0 8px var(--color-fg)' }}
            aria-hidden
          />
          <style>{`@keyframes ui-playhead{from{left:0}to{left:100%}}`}</style>
        </>
      )}
    </div>
  )
}
