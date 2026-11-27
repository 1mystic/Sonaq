import type { PitchFrame } from '../types'

export const TECH_NAMES = ['breathy', 'pressed', 'belt', 'fry', 'vibrato', 'straight', 'trill'] as const
export type TechName = (typeof TECH_NAMES)[number]
export const REGISTER_NAMES = ['chest', 'mix', 'head', 'falsetto'] as const
export type RegisterName = (typeof REGISTER_NAMES)[number]

export type VoxSenseSource = 'lite' | 'model'

export interface VoxSenseResult {
  /** position 0 (chest) .. 1 (head). cls is the nearest register class. */
  register: { position: number; cls: RegisterName }
  /** per-technique probability 0..1 */
  techniques: Record<TechName, number>
  /** advisory "possible tension" score 0..1. Never a diagnosis. */
  strain: number
  /** 0..1, how much to trust this window (voiced fraction, signal quality, input kind) */
  confidence: number
  source: VoxSenseSource
  /** Vibrato rate in Hz when vibrato is present (Lite only). */
  vibratoHz?: number
}

/** The slice of PitchFrame the analysers use. */
export type VoxFrame = Pick<PitchFrame, 't' | 'hz' | 'clarity' | 'rms'>

export interface AnalyzeInput {
  /** Pitch frames covering about the last second (t in ms, any monotonic base). */
  frames: VoxFrame[]
  /** Optional raw mono audio at 16 kHz for the same window (about 16000 samples). Enables spectral cues and the model. */
  audio?: Float32Array | null
  /** Singer's comfortable range in MIDI (lo, hi). Defaults to C3..C5. */
  range?: { lo: number; hi: number }
}

export interface VoxSenseAnalyzer {
  readonly source: VoxSenseSource
  analyze(input: AnalyzeInput): Promise<VoxSenseResult>
  dispose(): void
}
