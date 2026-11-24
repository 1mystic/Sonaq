/* Line-drawing illustrations for lesson/track cards. One motif per lesson module,
   deterministically varied by `seed` (lesson id) so every card looks distinct.
   Pure SVG, theme-aware (stroke = accent tokens), decorative (aria-hidden). */
import { Activity, Ear, Mic, Music2, Sparkles, Wind } from 'lucide-react'
import type { ComponentType } from 'react'
import type { LessonModuleId } from '@/types'

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
function rng(seed: string) {
  let x = hash(seed) || 1
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000 }
}

const W = 200
const H = 150
/* Every motif is drawn in a 140x92 box that is centred (and nudged below the module chip)
   inside the 200x150 canvas, so all lessons share one safe area and visual weight. */
const BX = 30
const BY = 42

type Motif = (p: { r: () => number }) => React.ReactElement

const VoiceBasics: Motif = ({ r }) => {
  // vocal folds (V) with resonance arcs radiating above
  const s = 20 + r() * 8
  const arcs = 3
  return (
    <g>
      <path d={`M${70 - s} 88 Q70 62 70 48 Q70 62 ${70 + s} 88`} className="la-strong" />
      <path d={`M${70 - s - 12} 88 Q70 56 70 44 Q70 56 ${70 + s + 12} 88`} className="la-soft" />
      {Array.from({ length: arcs }, (_, i) => {
        const rr = 12 + i * 10
        return <path key={i} d={`M${70 - rr} 38 A${rr} ${rr} 0 0 1 ${70 + rr} 38`} className={i === 0 ? 'la-strong' : 'la-soft'} style={{ opacity: 1 - i * 0.2 }} />
      })}
    </g>
  )
}

const PitchEar: Motif = ({ r }) => {
  const steps = 5 + Math.floor(r() * 3)
  const pts = Array.from({ length: steps }, (_, i) => ({ x: 12 + i * (116 / (steps - 1)), y: 76 - i * (56 / (steps - 1)) + (r() - 0.5) * 6 }))
  return (
    <g>
      {[16, 36, 56, 76].map((y) => <line key={y} x1="0" x2="140" y1={y} y2={y} className="la-grid" />)}
      <path d={'M' + pts.map((p) => `${p.x} ${p.y}`).join(' L')} className="la-soft" />
      {pts.map((p, i) => <ellipse key={i} cx={p.x} cy={p.y} rx="6" ry="4.4" transform={`rotate(-18 ${p.x} ${p.y})`} className={i === steps - 1 ? 'la-fill' : 'la-strong'} />)}
    </g>
  )
}

const Rhythm: Motif = ({ r }) => {
  const hits = Array.from({ length: 8 }, (_, i) => i % 4 === 0 || r() > 0.45)
  return (
    <g>
      <line x1="0" x2="140" y1="82" y2="82" className="la-grid" />
      {hits.map((on, i) => {
        const x = 12 + i * 16
        const h = i % 4 === 0 ? 50 : on ? 24 + r() * 16 : 9
        return <line key={i} x1={x} x2={x} y1={82} y2={82 - h} className={i % 4 === 0 ? 'la-strong' : 'la-soft'} style={{ strokeWidth: i % 4 === 0 ? 4 : 3 }} />
      })}
      {[0, 4].map((i) => <circle key={i} cx={12 + i * 16} cy={12} r="4.5" className="la-fill" />)}
    </g>
  )
}

const Harmony: Motif = ({ r }) => (
  <g>
    {[18, 32, 46, 60, 74].map((y) => <line key={y} x1="0" x2="140" y1={y} y2={y} className="la-grid" />)}
    {[0, 1, 2].map((c) => {
      const x = 32 + c * 38
      const base = 74 - Math.floor(r() * 3) * 7
      return (
        <g key={c}>
          {[0, 14, 28].map((d, k) => <ellipse key={k} cx={x} cy={base - d} rx="7" ry="5" transform={`rotate(-18 ${x} ${base - d})`} className={c === 1 ? 'la-fill' : 'la-strong'} />)}
          <line x1={x + 6.5} x2={x + 6.5} y1={base - 28} y2={base - 54} className="la-soft" />
        </g>
      )
    })}
  </g>
)

const ToneStyle: Motif = ({ r }) => {
  const f = 1 + Math.floor(r() * 2)
  const wave = (amp: number, freq: number, phase: number) => {
    let d = ''
    for (let x = 2; x <= 138; x += 3) d += (x === 2 ? 'M' : ' L') + x + ' ' + (46 + amp * Math.sin(((x - 2) / 136) * Math.PI * 2 * freq + phase)).toFixed(1)
    return d
  }
  return (
    <g>
      <line x1="0" x2="140" y1="46" y2="46" className="la-grid" />
      <path d={wave(28, f, 0)} className="la-strong" />
      <path d={wave(15, f * 2, 1)} className="la-soft" />
      <path d={wave(7, f * 3, 2)} className="la-soft" style={{ opacity: 0.5 }} />
    </g>
  )
}

const SpeechActing: Motif = ({ r }) => (
  <g>
    <rect x="14" y="6" width="24" height="40" rx="12" className="la-strong" />
    <path d="M6 36 A20 20 0 0 0 46 36 M26 56 V74 M16 74 H36" className="la-soft" />
    {Array.from({ length: 9 }, (_, i) => {
      const h = 8 + r() * 44
      const x = 62 + i * 9
      return <line key={i} x1={x} x2={x} y1={40 - h / 2} y2={40 + h / 2} className={i % 3 === 1 ? 'la-strong' : 'la-soft'} style={{ strokeWidth: 3 }} />
    })}
  </g>
)

const MOTIF: Record<LessonModuleId, Motif> = {
  'voice-basics': VoiceBasics,
  'pitch-ear': PitchEar,
  rhythm: Rhythm,
  harmony: Harmony,
  'tone-style': ToneStyle,
  'speech-acting': SpeechActing,
}
const LABEL: Record<LessonModuleId, { text: string; Icon: ComponentType<{ className?: string }> }> = {
  'voice-basics': { text: 'Voice', Icon: Wind },
  'pitch-ear': { text: 'Pitch & Ear', Icon: Ear },
  rhythm: { text: 'Rhythm', Icon: Activity },
  harmony: { text: 'Harmony', Icon: Music2 },
  'tone-style': { text: 'Tone & Style', Icon: Sparkles },
  'speech-acting': { text: 'Speech', Icon: Mic },
}

export interface LessonArtProps { module: LessonModuleId; seed: string; className?: string }
export function LessonArt({ module, seed, className }: LessonArtProps) {
  const r = rng(seed)
  const Motif = MOTIF[module] ?? VoiceBasics
  const { text, Icon } = LABEL[module] ?? LABEL['voice-basics']
  const gid = `la-g-${hash(seed)}`
  const gx = 0.42 + r() * 0.16
  return (
    <div className={`relative ${className ?? 'size-full'}`} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 size-full">
        <style>{`
          .la-strong{fill:none;stroke:var(--color-violet);stroke-width:2.25;stroke-linecap:round;stroke-linejoin:round}
          .la-soft{fill:none;stroke:var(--color-flare);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;opacity:.75}
          .la-grid{stroke:var(--color-fg);stroke-opacity:.1;stroke-width:1}
          .la-fill{fill:var(--color-violet);stroke:none}
          .la-motif{filter:drop-shadow(0 0 5px color-mix(in oklab,var(--color-violet) 45%,transparent))}
          :root[data-theme="light"] .la-strong{stroke:var(--color-iris)}
          :root[data-theme="light"] .la-soft{stroke:var(--color-violet);opacity:.85}
          :root[data-theme="light"] .la-fill{fill:var(--color-iris)}
          :root[data-theme="light"] .la-motif{filter:none}
        `}</style>
        <defs>
          <radialGradient id={gid} cx={gx} cy="0.58" r="0.5">
            <stop offset="0" stopColor="var(--color-violet)" stopOpacity="0.34" />
            <stop offset="0.6" stopColor="var(--color-violet)" stopOpacity="0.1" />
            <stop offset="1" stopColor="var(--color-violet)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${gid})`} />
        <g className="la-motif" transform={`translate(${BX} ${BY})`}><Motif r={r} /></g>
      </svg>
      <span className="text-fg-2 border-line absolute left-2.5 top-2.5 inline-flex h-5 items-center gap-1 rounded-full border bg-[var(--glass-bg)] pl-1.5 pr-2 text-[10px] font-semibold leading-none tracking-wide backdrop-blur-sm">
        <Icon className="size-3 text-violet [&]:stroke-[2]" />
        {text}
      </span>
    </div>
  )
}
