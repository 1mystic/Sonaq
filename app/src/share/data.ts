import type { TakeAnalysis } from '@/cover/types'
import type { TakeReport } from '@/songs/feedback'
import type { ShareCardData } from './cardRender'

export function coverCardData(o: { title: string; artist?: string; analysis?: TakeAnalysis | null; inTuneBefore: number; inTuneAfter: number }): ShareCardData {
  return {
    kind: 'cover',
    title: o.title,
    artist: o.artist,
    caption: 'Sung by me, tuned in my own voice',
    statLabel: 'In tune',
    statValue: `${Math.round(o.inTuneBefore)}% to ${Math.round(o.inTuneAfter)}%`,
    analysis: o.analysis ?? null,
  }
}

export function takeCardData(o: { title: string; artist?: string; label: string; report: TakeReport }): ShareCardData {
  const r = o.report
  const timing = r.gridMs ?? r.timingMs
  return {
    kind: 'take',
    title: o.title,
    artist: o.artist,
    caption: `${o.label}, sung by me`,
    statLabel: 'My score',
    statValue: `${r.score}/100`,
    stats: [
      { label: 'In tune', value: `${r.inTunePct}%` },
      { label: 'Covered', value: `${r.coveragePct}%` },
      { label: 'Timing', value: timing == null ? '-' : `${Math.round(Math.abs(timing))} ms` },
    ],
  }
}
