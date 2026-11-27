export interface SingStats { voicedPct: number; lowMidi: number | null; highMidi: number | null; semitones: number; steadiness: number | null }

const pct = (s: number[], p: number) => s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))]

/** Free-singing stats from a stream of fractional midi values (null = unvoiced). No targets involved. */
export function singStats(midis: (number | null)[]): SingStats {
  const voiced = midis.filter((m): m is number => m !== null && Number.isFinite(m))
  const voicedPct = midis.length ? Math.round((voiced.length / midis.length) * 100) : 0
  if (voiced.length < 20) return { voicedPct, lowMidi: null, highMidi: null, semitones: 0, steadiness: null }
  const sorted = [...voiced].sort((a, b) => a - b)
  const low = Math.round(pct(sorted, 0.05))
  const high = Math.round(pct(sorted, 0.95))
  const deltas: number[] = []
  for (let i = 1; i < midis.length; i++) {
    const a = midis[i - 1]; const b = midis[i]
    if (a !== null && b !== null) deltas.push(Math.abs(b - a) * 100)
  }
  deltas.sort((a, b) => a - b)
  const med = deltas.length ? deltas[Math.floor(deltas.length / 2)] : 0
  return { voicedPct, lowMidi: low, highMidi: high, semitones: high - low, steadiness: Math.round(100 * (1 - Math.min(1, med / 30))) }
}
