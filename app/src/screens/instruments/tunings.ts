import type { NoteName } from '@/types'

export type InstrumentId = 'guitar' | 'bass' | 'ukulele' | 'violin' | 'cello' | 'mandolin' | 'sitar' | 'veena' | 'sarod' | 'tanpura' | 'chromatic'

export interface Tuning {
  id: string
  name: string
  /** Strings in display order (guitar: low to high; ukulele: re-entrant G C E A). */
  notes: NoteName[]
}

export const INSTRUMENTS: { id: InstrumentId; label: string }[] = [
  { id: 'guitar', label: 'Guitar' },
  { id: 'bass', label: 'Bass' },
  { id: 'ukulele', label: 'Ukulele' },
  { id: 'violin', label: 'Violin' },
  { id: 'cello', label: 'Cello' },
  { id: 'mandolin', label: 'Mandolin' },
  { id: 'sitar', label: 'Sitar' },
  { id: 'veena', label: 'Veena' },
  { id: 'sarod', label: 'Sarod' },
  { id: 'tanpura', label: 'Tanpura' },
  { id: 'chromatic', label: 'Chromatic' },
]

export const TUNINGS: Record<Exclude<InstrumentId, 'chromatic'>, Tuning[]> = {
  guitar: [
    { id: 'std', name: 'Standard', notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
    { id: 'dropd', name: 'Drop D', notes: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
    { id: 'half', name: 'Half-step down', notes: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
    { id: 'full', name: 'Full-step down', notes: ['D2', 'G2', 'C3', 'F3', 'A3', 'D4'] },
    { id: 'dadgad', name: 'DADGAD', notes: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'] },
    { id: 'openg', name: 'Open G', notes: ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'] },
    { id: 'opend', name: 'Open D', notes: ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'] },
    { id: 'opene', name: 'Open E', notes: ['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'] },
  ],
  bass: [
    { id: '4', name: '4-string', notes: ['E1', 'A1', 'D2', 'G2'] },
    { id: '5', name: '5-string', notes: ['B0', 'E1', 'A1', 'D2', 'G2'] },
    { id: 'dropd', name: 'Drop D', notes: ['D1', 'A1', 'D2', 'G2'] },
  ],
  ukulele: [
    { id: 'std', name: 'Standard (GCEA)', notes: ['G4', 'C4', 'E4', 'A4'] },
    { id: 'lowg', name: 'Low G', notes: ['G3', 'C4', 'E4', 'A4'] },
    { id: 'bari', name: 'Baritone (DGBE)', notes: ['D3', 'G3', 'B3', 'E4'] },
  ],
  violin: [{ id: 'std', name: 'Standard', notes: ['G3', 'D4', 'A4', 'E5'] }],
  cello: [{ id: 'std', name: 'Standard', notes: ['C2', 'G2', 'D3', 'A3'] }],
  mandolin: [{ id: 'std', name: 'Standard', notes: ['G3', 'D4', 'A4', 'E5'] }],
  // Indian instruments are written with Sa = C3 (the madhya Sa) and transposed to your Sa in the tuner.
  sitar: [
    { id: 'ma', name: 'Main strings, Ma on the baj', notes: ['C2', 'G2', 'C3', 'F3', 'C4'] },
    { id: 'pa', name: 'Main strings, Pa on the baj', notes: ['C2', 'G2', 'C3', 'G3', 'C4'] },
  ],
  veena: [{ id: 'std', name: 'Main strings (Sa Pa Sa Pa)', notes: ['C2', 'G2', 'C3', 'G3'] }],
  sarod: [{ id: 'std', name: 'Main strings (Ma Sa Pa Sa)', notes: ['F2', 'C3', 'G3', 'C4'] }],
  tanpura: [
    { id: 'pa', name: 'Pa Sa Sa Sa', notes: ['G2', 'C3', 'C3', 'C2'] },
    { id: 'ma', name: 'Ma Sa Sa Sa', notes: ['F2', 'C3', 'C3', 'C2'] },
    { id: 'ni', name: 'Ni Sa Sa Sa', notes: ['B2', 'C3', 'C3', 'C2'] },
  ],
}

/** Instruments whose presets are written relative to Sa (C3) and shift with the chosen Sa. */
export const INDIAN_INSTRUMENTS: ReadonlySet<InstrumentId> = new Set<InstrumentId>(['sitar', 'veena', 'sarod', 'tanpura'])

/** Equal-temperament conversions with a custom A4 (Hz). */
export const hzToMidiA4 = (hz: number, a4: number) => 69 + 12 * Math.log2(hz / a4)
/** Offset (in semitones, fractional) to add to a midi number so playback matches a custom A4. */
export const a4Offset = (a4: number) => 12 * Math.log2(a4 / 440)

/** Haptic tick if supported and enabled. */
export function buzz(ms = 20, enabled = true) {
  if (enabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms)
}
