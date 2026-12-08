/* Talas (rhythmic cycles). Matras are 1-based in the data helpers below. */

export interface Tala {
  id: string
  name: string
  tradition: 'Hindustani' | 'Carnatic'
  matras: number
  /** Beats per vibhag (section); sums to `matras`. */
  vibhags: number[]
  /** 1-based matra of sam, the first beat. */
  sam: number
  /** 1-based matras marked khali (the "empty" wave, shown as 0). */
  khali: number[]
  /** 1-based matras that get a tali (clap), shown with the tali number. */
  tali: number[]
  /** One entry per matra: the bol(s) played, e.g. "Dha", "DhaGe", "TiRaKiTa". */
  theka: string[]
  note: string
}

export const TALAS: readonly Tala[] = [
  {
    id: 'teentaal', name: 'Teentaal', tradition: 'Hindustani', matras: 16, vibhags: [4, 4, 4, 4], sam: 1, khali: [9], tali: [5, 13],
    theka: ['Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Tin', 'Tin', 'Ta', 'Ta', 'Dhin', 'Dhin', 'Dha'],
    note: 'The most common tala: 16 beats in four sections of four. Claps on 1, 5 and 13, a wave (khali) on 9.',
  },
  {
    id: 'ektaal', name: 'Ektaal', tradition: 'Hindustani', matras: 12, vibhags: [2, 2, 2, 2, 2, 2], sam: 1, khali: [3, 7], tali: [5, 9, 11],
    theka: ['Dhin', 'Dhin', 'DhaGe', 'TiRaKiTa', 'Tu', 'Na', 'Kat', 'Ta', 'DhaGe', 'TiRaKiTa', 'Dhin', 'Na'],
    note: 'Twelve beats in six sections of two, common in vilambit khayal. Marked X 0 2 0 3 4.',
  },
  {
    id: 'jhaptaal', name: 'Jhaptaal', tradition: 'Hindustani', matras: 10, vibhags: [2, 3, 2, 3], sam: 1, khali: [6], tali: [3, 8],
    theka: ['Dhi', 'Na', 'Dhi', 'Dhi', 'Na', 'Ti', 'Na', 'Dhi', 'Dhi', 'Na'],
    note: 'Ten beats as 2 + 3 + 2 + 3, an uneven and lilting cycle. Claps on 1, 3 and 8, a wave on 6.',
  },
  {
    id: 'rupak', name: 'Rupak', tradition: 'Hindustani', matras: 7, vibhags: [3, 2, 2], sam: 1, khali: [1], tali: [4, 6],
    theka: ['Tin', 'Tin', 'Na', 'Dhi', 'Na', 'Dhi', 'Na'],
    note: 'Seven beats as 3 + 2 + 2. Unusually, sam falls on a khali (wave), so the cycle begins "empty".',
  },
  {
    id: 'keherwa', name: 'Keherwa', tradition: 'Hindustani', matras: 8, vibhags: [4, 4], sam: 1, khali: [5], tali: [],
    theka: ['Dha', 'Ge', 'Na', 'Ti', 'Na', 'Ka', 'Dhi', 'Na'],
    note: 'Eight light beats in two sections of four, the heartbeat of ghazals, bhajans and film songs.',
  },
  {
    id: 'dadra', name: 'Dadra', tradition: 'Hindustani', matras: 6, vibhags: [3, 3], sam: 1, khali: [4], tali: [],
    theka: ['Dha', 'Dhi', 'Na', 'Dha', 'Tu', 'Na'],
    note: 'Six beats as 3 + 3, a swaying cycle used in thumri and light classical music.',
  },
  {
    id: 'adi', name: 'Adi tala', tradition: 'Carnatic', matras: 8, vibhags: [4, 2, 2], sam: 1, khali: [], tali: [5, 7],
    theka: ['Tha', 'Ka', 'Dhi', 'Mi', 'Tha', 'Ka', 'Jo', 'Nu'],
    note: 'The standard Carnatic tala: a laghu of 4 (clap and three finger counts) then two drutams (clap and wave).',
  },
]

export const getTala = (id: string): Tala => TALAS.find((t) => t.id === id) ?? TALAS[0]

/** Index (0-based) of the vibhag a 1-based matra belongs to. */
export function vibhagOf(t: Tala, matra: number): number {
  let end = 0
  for (let i = 0; i < t.vibhags.length; i++) {
    end += t.vibhags[i]
    if (matra <= end) return i
  }
  return t.vibhags.length - 1
}

/** 1-based first matra of each vibhag. */
export function vibhagStarts(t: Tala): number[] {
  const out: number[] = []
  let s = 1
  for (const v of t.vibhags) { out.push(s); s += v }
  return out
}

/** Marker shown on a matra: "X" for sam, "0" for khali, the tali number, or null. */
export function matraMark(t: Tala, matra: number): string | null {
  if (matra === t.sam) return t.khali.includes(matra) ? '0' : 'X'
  if (t.khali.includes(matra)) return '0'
  const k = t.tali.indexOf(matra)
  return k >= 0 ? String(k + 2) : null
}

export type LayaName = 'Vilambit' | 'Madhya' | 'Drut'
/** Slow, medium or fast, by matras per minute. */
export function layaName(bpm: number): LayaName {
  return bpm < 70 ? 'Vilambit' : bpm <= 200 ? 'Madhya' : 'Drut'
}
export const TEMPO_MIN = 30
export const TEMPO_MAX = 480
