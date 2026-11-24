export type TakeKind = 'singing' | 'speaking' | 'exercise'

export interface PitchSummary {
  /** Pitch track sample rate in Hz (about 20). */
  trackHz: number
  /** Fractional MIDI per sample, null where unvoiced. */
  track: (number | null)[]
  medianMidi: number
  medianHz: number
  medianNote: string
  lowMidi: number
  highMidi: number
  lowNote: string
  highNote: string
  /** 95th minus 5th percentile, in semitones. */
  spanSemitones: number
}

export interface VibratoSummary {
  rateHz: number
  extentCents: number
  /** Number of sustained notes that showed vibrato. */
  notes: number
}

export interface LoudnessSummary {
  envHz: number
  /** Peak level per bin, 0..1, normalised to the loudest bin. */
  envelope: number[]
  meanDb: number
  peakDb: number
  dynamicRangeDb: number
  clipping: boolean
  clipEvents: number
}

export interface SpeechSummary {
  pauseCount: number
  meanPauseSec: number
  /** Estimate only, from energy peaks. */
  syllablesPerMin: number | null
  /** Semitone standard deviation of voiced pitch. */
  pitchSdSemitones: number
  variation: 'monotone' | 'steady' | 'expressive' | 'very-animated'
  phraseCount: number
  uptalkCount: number
}

export interface TakeAnalysis {
  version: 1
  durationSec: number
  /** Share of the whole take with a clear pitch, 0..100. */
  voicedPct: number
  /** Share of the take above the silence gate, 0..100. */
  activePct: number
  pitch: PitchSummary | null
  /** Median absolute cents drift within sustained notes. */
  stabilityCents: number | null
  sustainedNotes: number
  inTunePct: number | null
  inTuneRef: 'semitone' | 'target'
  vibrato: VibratoSummary | null
  loudness: LoudnessSummary
  speech?: SpeechSummary
}

export interface FeedbackItem {
  tone: 'strength' | 'tip'
  title: string
  detail: string
  suggestedExerciseIds?: string[]
}

export interface Take {
  id: string
  createdAt: number
  title: string
  kind: TakeKind
  tags: string[]
  durationSec: number
  mimeType: string
  exerciseId?: string
  notes?: string
  favorite?: boolean
  analysis?: TakeAnalysis
  feedback?: FeedbackItem[]
  targetNote?: string
}

export interface TakeMeta {
  title?: string
  kind: TakeKind
  tags?: string[]
  durationSec?: number
  exerciseId?: string
  notes?: string
  favorite?: boolean
  targetNote?: string
}

export interface TakeFilter {
  kind?: TakeKind | 'all'
  favoritesOnly?: boolean
  search?: string
  sort?: 'newest' | 'oldest' | 'longest'
}
