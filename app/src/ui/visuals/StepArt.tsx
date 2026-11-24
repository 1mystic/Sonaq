/* Matching line illustrations (landing steps, Home cards): same framed dot-grid glass panel, apricot strokes 2.25 / 1.5, 16:10. */
import { useId, type ReactNode } from 'react'
import { cn } from '../cn'

type ArtProps = { className?: string }
const S = 'var(--color-violet)'
const mono = 'var(--font-mono)'

function Frame({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className={cn('surface-2 relative aspect-[16/10] w-full overflow-hidden rounded-xl', className)}>
      <svg viewBox="0 0 320 200" className="absolute inset-0 size-full" role="img" aria-label={label}>
        <defs>
          <pattern id={`d${id}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="8" cy="8" r="1" fill="var(--color-fg-3)" opacity=".35" />
          </pattern>
          <radialGradient id={`g${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor={S} stopOpacity=".28" />
            <stop offset="1" stopColor={S} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="200" fill={`url(#d${id})`} />
        <ellipse cx="160" cy="100" rx="120" ry="80" fill={`url(#g${id})`} />
        <g fill="none" stroke={S} strokeLinecap="round" strokeLinejoin="round" transform="translate(160 100) scale(1.18) translate(-160 -100)">{children}</g>
      </svg>
    </div>
  )
}

const RangeArt = ({ className }: ArtProps) => {
  const ticks = Array.from({ length: 9 }, (_, i) => 36 + i * 16)
  return (
    <Frame className={className} label="A vertical range ladder with low and high markers">
      <line x1="160" y1="36" x2="160" y2="164" strokeWidth="1.5" opacity=".5" />
      {ticks.map((y) => <line key={y} x1="152" y1={y} x2="168" y2={y} strokeWidth="1.5" opacity=".5" />)}
      <line x1="160" y1="68" x2="160" y2="132" strokeWidth="2.25" />
      <rect x="153" y="68" width="14" height="64" rx="7" strokeWidth="2.25" />
      <path d="M186 68h40M186 132h40" strokeWidth="1.5" strokeDasharray="3 4" opacity=".7" />
      <circle cx="160" cy="68" r="4" fill={S} />
      <circle cx="160" cy="132" r="4" fill={S} />
      <text x="96" y="72" fontFamily={mono} fontSize="12" fontWeight="600" fill="var(--color-fg-2)" stroke="none">G4</text>
      <text x="96" y="136" fontFamily={mono} fontSize="12" fontWeight="600" fill="var(--color-fg-2)" stroke="none">G2</text>
    </Frame>
  )
}

const PlanArt = ({ className }: ArtProps) => {
  return (
    <Frame className={className} label="A daily plan checklist card">
      <rect x="90" y="34" width="140" height="132" rx="14" strokeWidth="2.25" />
      <path d="M90 62h140" strokeWidth="1.5" opacity=".5" />
      <path d="M110 48h30" strokeWidth="2.25" />
      {[84, 110, 136].map((y, i) => (
        <g key={y}>
          <circle cx="112" cy={y} r="8" strokeWidth="2.25" />
          {i < 2 && <path d={`M108 ${y}l3 3 5-6`} strokeWidth="2.25" />}
          <path d={`M130 ${y}h${[76, 60, 70][i]}`} strokeWidth="1.5" opacity={i < 2 ? 1 : 0.55} />
        </g>
      ))}
    </Frame>
  )
}

const FeedbackArt = ({ className }: ArtProps) => {
  return (
    <Frame className={className} label="A target note bar with a pitch trace following it">
      <rect x="66" y="74" width="80" height="14" rx="7" strokeWidth="1.5" strokeDasharray="3 4" />
      <rect x="164" y="112" width="90" height="14" rx="7" strokeWidth="1.5" strokeDasharray="3 4" />
      <path d="M66 82c10-3 14 3 22 0s12-3 20 0 12 3 22-1c8 14 14 28 22 30 12 3 16-3 26 0s14 3 22 0 18-2 22 0" strokeWidth="2.25" />
      <circle cx="254" cy="119" r="4" fill={S} />
      <path d="M66 150h188" strokeWidth="1.5" opacity=".4" />
    </Frame>
  )
}

const ProgressArt = ({ className }: ArtProps) => {
  return (
    <Frame className={className} label="A rising bar chart beside a progress ring">
      <path d="M72 164h110" strokeWidth="1.5" opacity=".5" />
      {[[80, 130], [110, 108], [140, 84], [170, 56]].map(([x, y]) => (
        <rect key={x} x={x} y={y} width="18" height={164 - y} rx="5" strokeWidth="2.25" />
      ))}
      <circle cx="240" cy="96" r="28" strokeWidth="1.5" opacity=".4" />
      <path d="M240 68a28 28 0 1 1-26.6 19.3" strokeWidth="2.25" />
      <path d="M232 96l6 6 11-12" strokeWidth="2.25" />
    </Frame>
  )
}

const StudioArt = ({ className }: ArtProps) => (
  <Frame className={className} label="A microphone with sound waves">
    <rect x="144" y="40" width="32" height="64" rx="16" strokeWidth="2.25" />
    <path d="M128 92a32 32 0 0 0 64 0M160 124v26M140 150h40" strokeWidth="2.25" />
    <path d="M144 62h32M144 74h32" strokeWidth="1.5" opacity=".5" />
    <path d="M100 82v20M84 74v36M68 86v12M220 82v20M236 74v36M252 86v12" strokeWidth="2.25" />
  </Frame>
)

const SongArt = ({ className }: ArtProps) => {
  const h = [14, 26, 40, 22, 48, 30, 18, 38, 52, 28, 44, 20, 34, 46, 24, 36, 16, 28]
  return (
    <Frame className={className} label="A song waveform with section markers">
      {h.map((v, i) => <path key={i} d={`M${70 + i * 10.5} ${100 - v / 2}v${v}`} strokeWidth="2.25" />)}
      <path d="M118 44v112M196 44v112" strokeWidth="1.5" strokeDasharray="3 4" opacity=".7" />
      <path d="M118 44h16l-4 6 4 6h-16M196 44h16l-4 6 4 6h-16" strokeWidth="1.5" />
    </Frame>
  )
}

const LessonArtPanel = ({ className }: ArtProps) => (
  <Frame className={className} label="A music staff with notes">
    {[68, 84, 100, 116, 132].map((y) => <path key={y} d={`M64 ${y}h192`} strokeWidth="1.5" opacity=".5" />)}
    <path d="M64 68v64" strokeWidth="1.5" opacity=".5" />
    {[[104, 108], [148, 92], [192, 76]].map(([x, y]) => (
      <g key={x}>
        <ellipse cx={x} cy={y} rx="8" ry="6" strokeWidth="2.25" transform={`rotate(-20 ${x} ${y})`} />
        <path d={`M${x + 7} ${y - 2}V${y - 40}`} strokeWidth="2.25" />
      </g>
    ))}
    <path d="M155 52l44-12" strokeWidth="2.25" />
  </Frame>
)

const InstrumentArt = ({ className }: ArtProps) => (
  <Frame className={className} label="A tuner dial with a needle">
    <path d="M84 138a76 76 0 0 1 152 0" strokeWidth="1.5" opacity=".5" />
    {Array.from({ length: 11 }, (_, i) => {
      const a = Math.PI * (1 - i / 10)
      const r1 = i % 5 === 0 ? 58 : 66
      return <path key={i} d={`M${160 + Math.cos(a) * r1} ${138 - Math.sin(a) * r1}L${160 + Math.cos(a) * 76} ${138 - Math.sin(a) * 76}`} strokeWidth="1.5" />
    })}
    <path d="M160 138L176 78" strokeWidth="2.25" />
    <circle cx="160" cy="138" r="6" strokeWidth="2.25" />
    <path d="M132 160h56" strokeWidth="1.5" opacity=".5" />
  </Frame>
)

export type StepArtKind = 'range' | 'plan' | 'feedback' | 'progress' | 'studio' | 'song' | 'lesson' | 'instrument'
const ART: Record<StepArtKind, (p: ArtProps) => ReactNode> = {
  range: RangeArt, plan: PlanArt, feedback: FeedbackArt, progress: ProgressArt, studio: StudioArt, song: SongArt, lesson: LessonArtPanel, instrument: InstrumentArt,
}
/** Framed line illustration panel (16:10). Pass `className` for width / margins. */
export function StepArt({ kind, className }: { kind: StepArtKind; className?: string }) {
  return <>{ART[kind]({ className })}</>
}
