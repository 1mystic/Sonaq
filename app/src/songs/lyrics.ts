/* Timed lyrics: parsing, serialising, auto-timing and lookup. Pure, no DOM. */
import type { Phrase, Song } from './types'

export interface TimedLine { t: number; text: string }

const STAMP = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g
const META = /^\s*\[(?:ar|ti|al|au|by|length|offset|re|ve|id):[^\]]*\]\s*$/i

const round3 = (n: number) => Math.round(n * 1000) / 1000

export function plainLines(text: string): string[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
}

export function hasStamps(text: string): boolean {
  STAMP.lastIndex = 0
  const ok = STAMP.test(text)
  STAMP.lastIndex = 0
  return ok
}

/** Parse LRC. Supports [mm:ss.xx] and several stamps per line; metadata tags are ignored. */
export function parseLrc(src: string): TimedLine[] {
  const out: TimedLine[] = []
  for (const raw of src.split(/\r?\n/)) {
    if (!raw.trim() || META.test(raw)) continue
    const stamps: number[] = []
    STAMP.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = STAMP.exec(raw))) {
      const frac = m[3] ? parseInt(m[3], 10) / Math.pow(10, m[3].length) : 0
      stamps.push(parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + frac)
    }
    STAMP.lastIndex = 0
    if (!stamps.length) continue
    const text = raw.replace(STAMP, '').replace(/<\d+:\d+(?:[.:]\d+)?>/g, '').trim()
    STAMP.lastIndex = 0
    if (!text) continue
    for (const t of stamps) out.push({ t: round3(t), text })
  }
  return out.sort((a, b) => a.t - b.t)
}

export function fmtStamp(t: number): string {
  const s = Math.max(0, t)
  const m = Math.floor(s / 60)
  const sec = s - m * 60
  return `${String(m).padStart(2, '0')}:${sec.toFixed(2).padStart(5, '0')}`
}

export function toLrc(lines: TimedLine[]): string {
  return lines.map((l) => `[${fmtStamp(l.t)}] ${l.text}`).join('\n')
}

/** Spread plain lines over melody phrases: one line per phrase, merging or splitting as needed. */
export function autoTimeFromPhrases(lines: string[], phrases: Phrase[]): TimedLine[] {
  const n = lines.length
  const m = phrases.length
  if (!n || !m) return []
  const out: TimedLine[] = []
  if (n < m) {
    // merge: each line starts at the phrase its share of the melody begins at
    for (let i = 0; i < n; i++) out.push({ t: round3(phrases[Math.floor((i * m) / n)].start), text: lines[i] })
    return out
  }
  // split: every phrase gets one line, extras go to the longest phrases
  const counts = new Array<number>(m).fill(1)
  let extra = n - m
  if (extra > 0) {
    const dur = phrases.map((p) => Math.max(0.2, p.end - p.start))
    const total = dur.reduce((a, b) => a + b, 0)
    const quota = dur.map((d) => (d / total) * extra)
    const floor = quota.map((q) => Math.floor(q))
    floor.forEach((f, j) => { counts[j] += f; extra -= f })
    const order = quota.map((q, j) => ({ j, r: q - Math.floor(q) })).sort((a, b) => b.r - a.r)
    for (let k = 0; k < extra; k++) counts[order[k % m].j]++
  }
  let li = 0
  phrases.forEach((p, j) => {
    const group = lines.slice(li, li + counts[j])
    li += counts[j]
    const w = group.map((g) => Math.max(1, g.length))
    const tot = w.reduce((a, b) => a + b, 0)
    let acc = 0
    group.forEach((text, k) => {
      out.push({ t: round3(p.start + ((p.end - p.start) * acc) / tot), text })
      acc += w[k]
    })
  })
  return out
}

/** Best available timed lines for a song: real timing, LRC pasted into the text, or an automatic spread. */
export function resolveLyrics(song: Pick<Song, 'lyrics' | 'lyricsTimed'>, phrases: Phrase[]): { lines: TimedLine[]; timed: boolean } {
  if (song.lyricsTimed?.length) return { lines: song.lyricsTimed, timed: true }
  const text = song.lyrics ?? ''
  if (!text.trim()) return { lines: [], timed: false }
  if (hasStamps(text)) {
    const l = parseLrc(text)
    if (l.length) return { lines: l, timed: true }
  }
  return { lines: autoTimeFromPhrases(plainLines(text.replace(STAMP, '')), phrases), timed: false }
}

export interface LinePos {
  /** Index of the line being sung, or -1 before the first line. */
  index: number
  /** 0..1 progress through the line, used for the fill sweep. */
  frac: number
  /** Seconds the current line is sung for. */
  dur: number
  /** Seconds until the next line starts (Infinity after the last). */
  untilNext: number
}

/** Estimated sung duration of a line, capped by the gap to the next one. */
export function lineDuration(lines: TimedLine[], i: number): number {
  const est = Math.max(1.4, lines[i].text.length * 0.08)
  const next = i + 1 < lines.length ? lines[i + 1].t - lines[i].t : Infinity
  return Math.max(0.2, Math.min(est, next - 0.05))
}

export function lineAt(lines: TimedLine[], t: number): LinePos {
  if (!lines.length || t < lines[0].t) return { index: -1, frac: 0, dur: 0, untilNext: lines.length ? lines[0].t - t : Infinity }
  let lo = 0
  let hi = lines.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (lines[mid].t <= t) lo = mid
    else hi = mid - 1
  }
  const dur = lineDuration(lines, lo)
  return {
    index: lo,
    frac: Math.max(0, Math.min(1, (t - lines[lo].t) / dur)),
    dur,
    untilNext: lo + 1 < lines.length ? lines[lo + 1].t - t : Infinity,
  }
}

/** Shift every line by `ms` (clamped at 0). */
export function nudgeLines(lines: TimedLine[], ms: number): TimedLine[] {
  return lines.map((l) => ({ ...l, t: round3(Math.max(0, l.t + ms / 1000)) }))
}
