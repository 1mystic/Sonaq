/**
 * Cover Studio contract (shared by the DSP layer in src/cover/ and the UI in src/screens/songs/Cover*.tsx).
 * Everything runs on device. Nothing is uploaded.
 */

/** A vocal take captured during a Song Studio run, positioned on the song timeline. */
export interface CoverTake {
  songId: string
  /** The raw mic recording (webm/opus or mp4). */
  blob: Blob
  /** Song time (seconds, original tempo) that corresponds to t=0 of `blob`. Best estimate; refined by autoAlign. */
  recStartSec: number
  /** The song range the singer actually sang. */
  from: number
  to: number
}

export type TuneTarget = 'melody' | 'scale' | 'chromatic'

export interface HarmonyVoice {
  /** Scale steps above (+) or below (-) the corrected lead, in the song key. 2 = a third, 4 = a fifth, -3 = a sixth below. */
  steps: number
  gain: number
  /** -1 left .. 1 right */
  pan: number
}

export interface CoverSettings {
  /** melody: snap to the song's reference melody (falls back to scale where unvoiced/missing); scale: nearest note in the song key; chromatic: nearest semitone. */
  target: TuneTarget
  /** 0 = no correction, 1 = fully on target. */
  strength: number
  /** Retune speed in ms: 0 = hard robotic snap, ~120 = natural. */
  speedMs: number
  /** Keeps natural vibrato and small expressive wobble below this depth (cents) when > 0. */
  keepVibratoCents: number
  /** Extra alignment nudge in ms added to the auto/estimated offset. */
  nudgeMs: number
  harmonies: HarmonyVoice[]
  vocalGain: number
  backingGain: number
  /** Reduce the original lead vocal in the backing (stereo centre cancellation). */
  vocalReduction: boolean
  /** 0..1 */
  reverb: number
  /** Backing bleed removal: auto runs only when the song leaked into the mic. */
  bleedCancel: 'auto' | 'on' | 'off'
  /** Light bus compressor + limiter on the final mix. */
  polish: boolean
}

export const DEFAULT_COVER_SETTINGS: CoverSettings = {
  target: 'melody',
  strength: 0.85,
  speedMs: 60,
  keepVibratoCents: 30,
  nudgeMs: 0,
  harmonies: [],
  vocalGain: 1,
  backingGain: 0.7,
  vocalReduction: false,
  reverb: 0.25,
  polish: true,
  bleedCancel: 'auto',
}

/** Presets shown as chips in the UI. */
export const COVER_PRESETS: { id: string; label: string; patch: Partial<CoverSettings> }[] = [
  { id: 'natural', label: 'Natural', patch: { strength: 0.6, speedMs: 120, keepVibratoCents: 40 } },
  { id: 'polished', label: 'Polished', patch: { strength: 0.85, speedMs: 60, keepVibratoCents: 30 } },
  { id: 'robot', label: 'Hard tune', patch: { strength: 1, speedMs: 0, keepVibratoCents: 0 } },
  { id: 'choir', label: 'Choir of You', patch: { harmonies: [{ steps: 2, gain: 0.55, pan: -0.6 }, { steps: 4, gain: 0.45, pan: 0.6 }, { steps: -3, gain: 0.35, pan: 0 }] } },
]

/** Per-frame analysis of the take, at ANALYSIS_HZ. */
export interface TakeAnalysis {
  hz: number
  /** Detected fractional MIDI per frame, null when unvoiced. */
  midi: (number | null)[]
  /** Target fractional MIDI per frame after tuning rules (null = leave as is). */
  target: (number | null)[]
  /** Predicted post-correction fractional MIDI per frame (null = unvoiced). */
  corrected: (number | null)[]
  /** Song seconds of frame 0 (after alignment). */
  songStartSec: number
  /** Offset found by autoAlign relative to recStartSec, ms. */
  alignMs: number
  /** 0..100: share of voiced frames within 50 cents of target BEFORE correction. */
  inTuneBefore: number
  /** Same after correction. */
  inTuneAfter: number
  /** Backing level in the mic take relative to the whole take, dB (about -40 = none, 0 = all bleed). */
  bleedDb?: number
  /** True when the song leaked into the mic enough to matter. */
  bleedDetected?: boolean
  /** True when the backing canceller ran on this render. */
  bleedCancelled?: boolean
  quality?: TakeQuality
}

export interface TakeQuality {
  level: 'ok' | 'low' | 'very-low'
  /** Share (0..100) of analysis frames that were voiced. */
  voicedPct: number
  /** Median RMS of voiced frames, dBFS. */
  levelDb: number
  sync: 'ok' | 'loose' | 'off'
  /** Median absolute distance from the target note, cents, before correction. */
  medianCents: number
  /** Share (0..100) of voiced frames within 3 semitones (octave folded) of the reference melody. */
  nearRefPct: number
  /** True when correction strength was capped at 0.5 because the take is very quiet or off the song timing. */
  limited: boolean
  issues: string[]
}

export interface CoverRender {
  /** Final stereo mix at 44.1 kHz. */
  mix: AudioBuffer
  /** Corrected dry lead only (mono), for A/B and solo export. */
  lead: Float32Array
  sampleRate: number
  analysis: TakeAnalysis
}

export type ExportFormat = 'mp3' | 'wav'

/** A saved cover in the on-device library (IndexedDB `sonaq-covers`). */
export interface SavedCover {
  id: string
  songId: string
  title: string
  createdAt: number
  durationSec: number
  format: ExportFormat
  sizeBytes: number
  settings: CoverSettings
  inTuneBefore: number
  inTuneAfter: number
}

export type ProgressFn = (fraction: number, stage: string) => void
