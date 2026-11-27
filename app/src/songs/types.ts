export type ContourSource = 'stem' | 'hum' | 'mix'

/** Reference melody on the song timeline, in the ORIGINAL key. */
export interface ReferenceContour {
  source: ContourSource
  /** Samples per second of `track`. */
  hz: number
  /** Fractional MIDI per frame from song time 0, null where unvoiced. */
  track: (number | null)[]
  /** True for the best-effort mix extraction. */
  approximate: boolean
}

export interface SongSection {
  id: string
  name: string
  start: number
  end: number
}

export interface TakeRef {
  at: number
  score: number
  inTunePct: number
  timingMs: number | null
  archiveId?: string
  step: LearnStep
}

export interface SectionPractice {
  bestScore: number
  takes: TakeRef[]
}

export type LearnStep = 'listen' | 'slow' | 'echo' | 'along' | 'full' | 'cover'

export interface Song {
  id: string
  title: string
  artist?: string
  addedAt: number
  durationSec: number
  bpm: number
  /** Time of the first beat in seconds. */
  beatOffsetSec: number
  keyGuess: string
  sections: SongSection[]
  lyrics?: string
  /** Timed lyric lines in song seconds at the original tempo. `e` is an optional end, `sub` an optional second line (translation or romanization). */
  lyricsTimed?: { t: number; e?: number; text: string; sub?: string }[]
  referenceContour?: ReferenceContour
  transposeSemis: number
  practice: Record<string, SectionPractice>
  /** Waveform peaks 0..1 for display. */
  peaks: number[]
  mime: string
  sizeBytes: number
}

export interface RangeFit {
  songLow: number
  songHigh: number
  comfLow: number
  comfHigh: number
  /** Whole semitones, -6..+6. */
  suggestedTranspose: number
  fits: boolean
  message: string
}

export interface MelodyNote {
  start: number
  end: number
  midi: number
}

export interface Phrase {
  start: number
  end: number
  notes: MelodyNote[]
}
