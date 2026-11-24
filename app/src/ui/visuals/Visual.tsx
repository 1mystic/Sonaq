import type { VisualSpec } from '../../types'
import { AnatomyViz } from './AnatomyViz'
import { BeatGridViz } from './BeatGridViz'
import { ChordViz } from './ChordViz'
import { IntervalViz } from './IntervalViz'
import { KeyboardViz } from './KeyboardViz'
import { PitchLadderViz } from './PitchLadderViz'
import { RegisterMapViz } from './RegisterMapViz'
import { StaffViz } from './StaffViz'
import { ToneContourViz } from './ToneContourViz'
import { WaveformViz } from './WaveformViz'
import { VisualFrame } from './shared'
import type { PlayHandler } from './noteUtils'

export interface VisualProps {
  spec: VisualSpec
  caption?: string
  onPlay?: PlayHandler
  /** Tap on a keyboard key */
  onKey?: (note: string) => void
  /** For beat-grid */
  playing?: boolean
  /** Wrap in a surface card (default true) */
  framed?: boolean
}

export function Visual({ spec, caption, onPlay, onKey, playing, framed = true }: VisualProps) {
  let body
  switch (spec.kind) {
    case 'keyboard': body = <KeyboardViz from={spec.from} to={spec.to} highlight={spec.highlight} labels={spec.labels} onKey={onKey} onPlay={onPlay} />; break
    case 'staff': body = <StaffViz notes={spec.notes} clef={spec.clef} onPlay={onPlay} />; break
    case 'beat-grid': body = <BeatGridViz beatsPerBar={spec.beatsPerBar} subdivision={spec.subdivision} accents={spec.accents} hits={spec.hits} bpm={spec.bpm} playing={playing} />; break
    case 'pitch-ladder': body = <PitchLadderViz notes={spec.notes} highlight={spec.highlight} onPlay={onPlay} />; break
    case 'waveform': body = <WaveformViz compare={spec.compare} />; break
    case 'anatomy': body = <AnatomyViz focus={spec.focus} />; break
    case 'register-map': body = <RegisterMapViz voiceType={spec.voiceType} />; break
    case 'chord': body = <ChordViz root={spec.root} quality={spec.quality} onPlay={onPlay} />; break
    case 'interval': body = <IntervalViz from={spec.from} semitones={spec.semitones} onPlay={onPlay} />; break
    case 'tone-contour': body = <ToneContourViz tones={spec.tones} />; break
  }
  return framed ? <VisualFrame caption={caption}>{body}</VisualFrame> : <>{body}</>
}
