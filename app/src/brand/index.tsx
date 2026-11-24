import { useId } from 'react'
import { markGeometry as g } from './brand'

export type LogoVariant = 'glass' | 'mono' | 'tile'
export interface LogoProps { size?: number; className?: string; withWordmark?: boolean }
export interface LogoMarkProps { size?: number; className?: string; variant?: LogoVariant }

const arc = (r: number) => {
  const a = (g.arcSweepDeg * Math.PI) / 180
  const x = (g.cx + r * Math.cos(a)).toFixed(2)
  const y1 = (g.cy - r * Math.sin(a)).toFixed(2)
  const y2 = (g.cy + r * Math.sin(a)).toFixed(2)
  return `M${x} ${y1}A${r} ${r} 0 0 1 ${x} ${y2}`
}

/** The Resona mark: stem + two resonance arcs. 'tile' (default) is the app-icon tile, 'glass' the bare gradient mark, 'mono' uses currentColor. */
export function LogoMark({ size = 36, className, variant = 'tile' }: LogoMarkProps) {
  const id = useId().replace(/:/g, '')
  const stroke = variant === 'mono' ? 'currentColor' : `url(#g${id})`
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} role="img" aria-label="Resona" style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id={`g${id}`} x1="10" y1="8" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" /><stop offset=".5" stopColor="#EFDCCB" /><stop offset="1" stopColor="#D8AD8C" />
        </linearGradient>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#17191E" /><stop offset="1" stopColor="#0C0D11" />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity=".07" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {variant === 'tile' && (
        <>
          <rect width="48" height="48" rx="11" fill={`url(#b${id})`} />
          <rect width="48" height="24" rx="11" fill={`url(#s${id})`} />
          <rect x=".5" y=".5" width="47" height="47" rx="10.5" fill="none" stroke="#fff" strokeOpacity=".08" />
        </>
      )}
      <g transform="translate(-.5 0)" fill="none" stroke={stroke} strokeWidth={g.stroke} strokeLinecap="round">
        <path d={g.stem} />
        {g.arcs.map((r) => <path key={r} d={arc(r)} />)}
      </g>
    </svg>
  )
}

export function Wordmark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <span className={'font-sans font-bold leading-none ' + (className ?? '')} style={{ fontSize: size, letterSpacing: '-0.035em', fontWeight: 700 }}>
      Resona
    </span>
  )
}

export function Logo({ size = 36, className, withWordmark = true }: LogoProps) {
  return (
    <span className={'inline-flex items-center ' + (className ?? '')} style={{ gap: size * 0.3 }}>
      <LogoMark size={size} />
      {withWordmark && <Wordmark size={Math.round(size * 0.58)} className="text-fg" />}
    </span>
  )
}

