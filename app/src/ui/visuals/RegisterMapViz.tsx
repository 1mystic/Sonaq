import type { VoiceType } from '../../types'
import { KeyboardViz } from './KeyboardViz'
import { Tag } from '../layout'
import { midiToNote, noteToMidi } from './noteUtils'

type Zone = 'chest' | 'mix' | 'head' | 'whistle'
// [low, chest-end, mix-end, head-end, whistle-end?] as midi numbers
const MAP: Record<VoiceType, number[]> = {
  bass: [40, 54, 59, 64],
  baritone: [45, 59, 64, 69],
  tenor: [48, 62, 67, 72],
  alto: [53, 65, 70, 77],
  mezzo: [57, 67, 72, 81],
  soprano: [60, 69, 76, 84, 96],
  unknown: [48, 62, 69, 81, 96],
}
const ZONE_BG: Record<Zone, string> = { chest: 'var(--color-zone-chest)', mix: 'var(--color-zone-mix)', head: 'var(--color-zone-head)', whistle: 'var(--color-zone-whistle)' }

export function RegisterMapViz({ voiceType = 'unknown', className }: { voiceType?: VoiceType; className?: string }) {
  const lo = noteToMidi('C2')
  const hi = noteToMidi('C7')
  const m = MAP[voiceType]
  const names: Zone[] = ['chest', 'mix', 'head', 'whistle']
  const bands = names.map((z, i) => ({ z, a: m[i], b: m[i + 1] })).filter((b) => b.b != null) as { z: Zone; a: number; b: number }[]
  const pct = (v: number) => ((v - lo) / (hi - lo)) * 100
  return (
    <div className={className} role="img" aria-label={`Register map for ${voiceType}: ${bands.map((b) => `${b.z} ${midiToNote(b.a)} to ${midiToNote(b.b)}`).join(', ')}`}>
      <div className="relative mb-1 h-8">
        {bands.map((b) => (
          <div key={b.z} className="absolute top-0 flex h-8 items-center justify-center overflow-hidden rounded-xs text-micro font-semibold text-on-accent"
            style={{ left: `${pct(b.a)}%`, width: `${pct(b.b) - pct(b.a)}%`, background: ZONE_BG[b.z] }}>
            {b.z}
          </div>
        ))}
      </div>
      <div className="relative">
        <KeyboardViz from="C2" to="B6" labels="none" height={56} />
        <div className="pointer-events-none absolute inset-0 rounded-sm" style={{ clipPath: 'none' }} aria-hidden />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {bands.map((b) => (
          <Tag key={b.z} zone={b.z}>{b.z[0].toUpperCase() + b.z.slice(1)} <span className="ml-1 font-mono text-fg-2">{midiToNote(b.a)}-{midiToNote(b.b)}</span></Tag>
        ))}
      </div>
    </div>
  )
}
