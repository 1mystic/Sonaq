import type { TimedLine } from '@/songs/lyrics'

/** A lyric line with a stable id so selection survives re-sorting. */
export type Row = TimedLine & { id: string }

let n = 0
export const newId = () => `r${Date.now().toString(36)}${(n++).toString(36)}`
export const toRows = (lines: TimedLine[]): Row[] => lines.map((l) => ({ ...l, id: newId() }))
export const toLines = (rows: Row[]): TimedLine[] =>
  rows.map(({ id: _id, ...l }) => {
    void _id
    const o: TimedLine = { t: Math.round(l.t * 1000) / 1000, text: l.text }
    if (l.e != null && l.e > l.t) o.e = Math.round(l.e * 1000) / 1000
    if (l.sub) o.sub = l.sub
    return o
  })
