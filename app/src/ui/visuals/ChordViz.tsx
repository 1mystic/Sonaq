import { KeyboardViz } from './KeyboardViz'
import { CHORD_INTERVALS, CHORD_SUFFIX, midiToNote, noteToMidi, pitchClass } from './noteUtils'
import type { PlayHandler } from './noteUtils'

export interface ChordVizProps {
  root: string
  quality: 'maj' | 'min' | 'dim' | 'aug' | '7' | 'maj7' | 'min7' | 'sus2' | 'sus4'
  onPlay?: PlayHandler
  className?: string
}
export function ChordViz({ root, quality, onPlay, className }: ChordVizProps) {
  const r = noteToMidi(root)
  const mids = CHORD_INTERVALS[quality].map((i) => r + i)
  const notes = mids.map(midiToNote)
  const oct = Math.floor(r / 12) - 1
  const name = pitchClass(r) + CHORD_SUFFIX[quality]
  return (
    <div className={className}>
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-title font-bold">{name}</span>
        <span className="font-mono text-meta tabular-nums text-fg-2">{notes.join('  ')}</span>
      </div>
      <KeyboardViz from={`C${oct}`} to={`B${oct + 1}`} highlight={notes} labels="none" onPlay={onPlay ? () => onPlay(notes) : undefined} />
    </div>
  )
}
