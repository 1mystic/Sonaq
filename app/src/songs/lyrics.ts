/* Timed lyrics: parsing, serialising, auto-timing and lookup. Pure, no DOM. */
import type { Phrase, Song } from './types'

/** t = start, e = optional end (seconds), sub = optional second line (translation or romanization). */
export interface TimedLine { t: number; e?: number; text: string; sub?: string }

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
  const cs = Math.round(Math.max(0, t) * 100) // round once to centiseconds so 59.996 becomes 01:00.00, never 00:60.00
  const m = Math.floor(cs / 6000)
  const sec = (cs - m * 6000) / 100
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
  if (lines[i].e != null && lines[i].e! > lines[i].t) return Math.max(0.2, lines[i].e! - lines[i].t)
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
  return lines.map((l) => ({ ...l, t: round3(Math.max(0, l.t + ms / 1000)), ...(l.e != null ? { e: round3(Math.max(0, l.e + ms / 1000)) } : {}) }))
}

/* ---------------- Lyrics Studio helpers ---------------- */

/** End of line i: explicit `e`, else the estimated sung length capped by the next start. */
export function effEnd(lines: TimedLine[], i: number): number {
  const l = lines[i]
  if (l.e != null && l.e > l.t) return l.e
  return round3(l.t + lineDuration(lines, i))
}

const SECTION_TAG = /^\s*[\[(]\s*(?:intro|verse|pre-?chorus|chorus|hook|bridge|refrain|outro|interlude|instrumental|solo|break|post-?chorus|drop|part|rap|spoken)[^\])]*[\])]\s*:?\s*$/i
const SECTION_COLON = /^\s*(?:intro|verse|pre-?chorus|chorus|hook|bridge|refrain|outro|interlude|instrumental|solo)(?:\s*\d+)?\s*:\s*$/i
const JUNK = /^\s*(?:\d+\s+contributors?.*|.*\blyrics\s*$|you might also like.*|\d*\s*embed|see .* live.*|get tickets.*|translations?.*|read more.*|\[?(?:x\d+|repeat.*)\]?)\s*$/i

/** Strip section tags and common copy-paste junk, then split `line | translation`. */
export function cleanPaste(text: string, strip = true): { text: string; sub?: string }[] {
  const out: { text: string; sub?: string }[] = []
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.replace(/\u200b/g, '').trim()
    if (!l || (strip && (SECTION_TAG.test(l) || SECTION_COLON.test(l) || JUNK.test(l)))) continue
    const bar = l.indexOf('|')
    if (bar < 0) { out.push({ text: l }); continue }
    const a = l.slice(0, bar).trim()
    const b = l.slice(bar + 1).trim()
    if (a) out.push(b ? { text: a, sub: b } : { text: a })
  }
  return out
}

export function toJson(lines: TimedLine[]): string {
  return JSON.stringify({ app: 'sonaq', version: 1, lines: lines.map((l) => ({ t: l.t, ...(l.e != null ? { e: l.e } : {}), text: l.text, ...(l.sub ? { sub: l.sub } : {}) })) }, null, 2)
}

/** Parse JSON exported by toJson, or a bare array of {t,text}. Returns [] when it does not fit. */
export function parseLyricsJson(src: string): TimedLine[] {
  try {
    const j = JSON.parse(src)
    const arr: unknown = Array.isArray(j) ? j : j?.lines
    if (!Array.isArray(arr)) return []
    const out: TimedLine[] = []
    for (const r of arr) {
      if (!r || typeof r.text !== 'string' || typeof r.t !== 'number' || !isFinite(r.t)) continue
      const l: TimedLine = { t: round3(Math.max(0, r.t)), text: r.text }
      if (typeof r.e === 'number' && r.e > r.t) l.e = round3(r.e)
      if (typeof r.sub === 'string' && r.sub) l.sub = r.sub
      out.push(l)
    }
    return out.sort((a, b) => a.t - b.t)
  } catch { return [] }
}

export interface Onset { t: number; s: number }

/** Vocal/energy onsets: positive rises in log energy, picked as local peaks. */
export function detectOnsets(mono: Float32Array, sr: number): Onset[] {
  const hop = Math.max(64, Math.round(sr * 0.01))
  const win = hop * 2
  const n = Math.floor((mono.length - win) / hop)
  if (n < 8) return []
  const e = new Float32Array(n)
  for (let f = 0; f < n; f++) {
    let sum = 0
    const o = f * hop
    for (let i = 0; i < win; i += 2) sum += mono[o + i] * mono[o + i]
    e[f] = Math.log(1e-5 + sum / (win / 2))
  }
  const flux = new Float32Array(n)
  for (let f = 3; f < n; f++) flux[f] = Math.max(0, e[f] - Math.min(e[f - 2], e[f - 3]))
  const out: Onset[] = []
  const tOf = (f: number) => round3(((f + 0.5) * hop) / sr) // measured: the flux peak frame lags the true onset by ~1.5 hops, so this is unbiased
  let lastF = -1e9
  const gap = 8 // 80 ms
  const W = 50
  for (let f = 3; f < n - 1; f++) {
    const v = flux[f]
    if (v < 0.9 || v < flux[f - 1] || v < flux[f + 1]) continue
    let mean = 0
    let c = 0
    for (let k = Math.max(0, f - W); k < Math.min(n, f + W); k++) { mean += flux[k]; c++ }
    if (v < mean / c * 1.6 + 0.4) continue
    const last = out[out.length - 1]
    if (last && f - lastF < gap) { if (v > last.s) { last.t = tOf(f); last.s = v; lastF = f } continue }
    out.push({ t: tOf(f), s: v })
    lastF = f
  }
  return out
}

/** Snap each line start to the strongest nearby onset (within `win` s), keeping order. Moves `e` with it. */
export function alignToOnsets(lines: TimedLine[], onsets: Onset[], win = 0.4): { lines: TimedLine[]; moved: number } {
  let moved = 0
  let prev = -Infinity
  const out = lines.map((l) => {
    let best: Onset | null = null
    let bestScore = -Infinity
    for (const o of onsets) {
      const d = Math.abs(o.t - l.t)
      if (d > win) { if (o.t > l.t + win) break; continue }
      const score = o.s - d * 4
      if (score > bestScore) { best = o; bestScore = score }
    }
    let t = l.t
    if (best && best.t > prev + 0.05 && Math.abs(best.t - l.t) > 0.005) { t = best.t; moved++ }
    prev = t
    const dt = t - l.t
    return { ...l, t: round3(t), ...(l.e != null ? { e: round3(l.e + dt) } : {}) }
  })
  return { lines: out, moved }
}

/** Nearest snap candidate to `t` within `maxDist` seconds, or null. */
export function snapTime(t: number, cands: number[], maxDist: number): number | null {
  let best: number | null = null
  let bd = maxDist
  for (const c of cands) {
    const d = Math.abs(c - t)
    if (d <= bd) { best = c; bd = d }
  }
  return best
}

/** Parse "m:ss.xx", "ss.xx" or "1.5" into seconds; null when invalid. */
export function parseStamp(s: string): number | null {
  const m = /^\s*(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*$/.exec(s)
  if (!m) return null
  return round3((m[1] ? parseInt(m[1], 10) * 60 : 0) + parseFloat(m[2].replace(',', '.')))
}
