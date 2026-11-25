/** Voice Map model: pure binning and stats for a phonetogram (pitch x loudness). No DOM, no store. */

export const MIDI_MIN = 36 // C2
export const MIDI_MAX = 96 // C7
export const P = MIDI_MAX - MIDI_MIN + 1 // 61 pitch bins, 1 semitone each
export const DB_MIN = -80 // dBFS floor of the grid
export const DB_STEP = 2
export const L = 40 // 40 loudness bins x 2 dB = -80..0 dBFS
export const MIN_COUNT = 2 // a cell counts as "sung" after this many samples
export const WEEK_MS = 7 * 24 * 3600 * 1000
export const DAY_MS = 24 * 3600 * 1000

/** Relative loudness scale: -70 dBFS (whisper) .. -10 dBFS (loud) mapped to 0..100. Phone mics vary. */
export const LEVEL_LO = -70
export const LEVEL_HI = -10

export type Cells = Record<string, [count: number, day: number]>
export type WeekCells = Record<string, number>

export function dbfsOf(rms: number): number {
  return rms > 1e-6 ? 20 * Math.log10(rms) : -120
}
export const levelOfDb = (db: number): number => Math.max(0, Math.min(100, ((db - LEVEL_LO) / (LEVEL_HI - LEVEL_LO)) * 100))
export const dbOfBin = (lb: number): number => DB_MIN + lb * DB_STEP

/** Flat index for a (midi, rms) sample, or -1 if outside the grid. */
export function binOf(midi: number, rms: number): number {
  if (!Number.isFinite(midi) || !Number.isFinite(rms)) return -1
  const pb = Math.round(midi) - MIDI_MIN
  if (pb < 0 || pb >= P) return -1
  const db = dbfsOf(rms)
  if (db < DB_MIN) return -1
  const lb = Math.min(L - 1, Math.floor((db - DB_MIN) / DB_STEP))
  return pb * L + lb
}
export const pitchOfIdx = (i: number): number => Math.floor(i / L)
export const levelBinOfIdx = (i: number): number => i % L

export const dayOf = (ms: number): number => Math.floor(ms / DAY_MS)
export const weekOf = (ms: number): number => Math.floor(ms / WEEK_MS)

export function gridFrom(cells: Cells | WeekCells | undefined): Float32Array {
  const g = new Float32Array(P * L)
  if (!cells) return g
  for (const k in cells) {
    const i = Number(k)
    if (!(i >= 0 && i < g.length)) continue
    const v = cells[k]
    g[i] = Array.isArray(v) ? v[0] : (v as number)
  }
  return g
}

export interface Contour { lo: number; hi: number } // loudness bins, inclusive
export function contourOf(g: Float32Array, min = MIN_COUNT): (Contour | null)[] {
  const out: (Contour | null)[] = []
  for (let p = 0; p < P; p++) {
    let lo = -1
    let hi = -1
    for (let l = 0; l < L; l++) {
      if (g[p * L + l] >= min) {
        if (lo < 0) lo = l
        hi = l
      }
    }
    out.push(lo < 0 ? null : { lo, hi })
  }
  return out
}

export interface MapStats {
  notes: number
  lowMidi: number | null
  highMidi: number | null
  semitones: number
  /** pitch with the loudest sung level and its dB spread */
  strongMidi: number | null
  dynamicDb: number
  sweetLow: number | null
  sweetHigh: number | null
  total: number
  maxCount: number
}

export function statsOf(g: Float32Array): MapStats {
  const c = contourOf(g)
  let notes = 0
  let low = -1
  let high = -1
  let strong = -1
  let strongHi = -1
  let total = 0
  let maxCount = 0
  for (let i = 0; i < g.length; i++) {
    total += g[i]
    if (g[i] > maxCount) maxCount = g[i]
  }
  for (let p = 0; p < P; p++) {
    const k = c[p]
    if (!k) continue
    notes++
    if (low < 0) low = p
    high = p
    if (k.hi > strongHi) { strongHi = k.hi; strong = p }
  }
  const strongC = strong >= 0 ? c[strong] : null
  const dynamicDb = strongC ? (strongC.hi - strongC.lo + 1) * DB_STEP : 0
  // sweet spot: 5-semitone window with the largest summed loudness variety
  let best = -1
  let bestAt = -1
  for (let p = 0; p + 4 < P; p++) {
    let s = 0
    for (let q = p; q < p + 5; q++) { const k = c[q]; if (k) s += k.hi - k.lo + 1 }
    if (s > best) { best = s; bestAt = p }
  }
  let sweetLow: number | null = null
  let sweetHigh: number | null = null
  if (best > 0 && notes >= 5) {
    sweetLow = bestAt
    sweetHigh = bestAt + 4
    while (sweetLow < sweetHigh && !c[sweetLow]) sweetLow++
    while (sweetHigh > sweetLow && !c[sweetHigh]) sweetHigh--
  }
  return {
    notes,
    lowMidi: low < 0 ? null : low + MIDI_MIN,
    highMidi: high < 0 ? null : high + MIDI_MIN,
    semitones: low < 0 ? 0 : high - low,
    strongMidi: strong < 0 ? null : strong + MIDI_MIN,
    dynamicDb,
    sweetLow: sweetLow === null ? null : sweetLow + MIDI_MIN,
    sweetHigh: sweetHigh === null ? null : sweetHigh + MIDI_MIN,
    total,
    maxCount,
  }
}

/** Merge a delta into cells (pure). */
export function addDelta(cells: Cells, delta: Record<number, number>, day: number): Cells {
  const out: Cells = { ...cells }
  for (const k in delta) {
    const prev = out[k]
    out[k] = [(prev ? prev[0] : 0) + delta[k], day]
  }
  return out
}
export function addWeekDelta(cells: WeekCells, delta: Record<number, number>): WeekCells {
  const out: WeekCells = { ...cells }
  for (const k in delta) out[k] = (out[k] ?? 0) + delta[k]
  return out
}

/** Union of week cell maps (for this week vs first week the caller passes a single map). */
export function growthSince(now: MapStats, first: MapStats): { notes: number; semitones: number } {
  return { notes: now.notes - first.notes, semitones: now.semitones - first.semitones }
}

/** Heat value 0..1 from a count, log scaled against the busiest cell. */
export function heatOf(count: number, max: number): number {
  if (count < 1 || max < 1) return 0
  return Math.min(1, Math.log(1 + count) / Math.log(1 + max))
}
