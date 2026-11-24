import { useId } from 'react'

/** Framed waveform motif for song cards. Pure SVG, themed through tokens. */
export function SongArt({ peaks, className }: { peaks: number[]; className?: string }) {
  const gid = useId()
  const bars = 48
  const per = Math.max(1, Math.floor(peaks.length / bars))
  const vals: number[] = []
  for (let i = 0; i < bars; i++) {
    let m = 0
    for (let j = 0; j < per; j++) m = Math.max(m, peaks[i * per + j] ?? 0)
    vals.push(m)
  }
  return (
    <div className={`bg-accent-soft relative overflow-hidden rounded-xl ${className ?? 'aspect-[16/9] w-full'}`} aria-hidden>
      <svg viewBox="0 0 240 120" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={gid} x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-ember)" />
            <stop offset="0.55" stopColor="var(--color-flare)" />
            <stop offset="1" stopColor="var(--color-violet)" />
          </linearGradient>
        </defs>
        <line x1="0" x2="240" y1="60" y2="60" stroke="var(--color-fg)" strokeOpacity="0.1" />
        {vals.map((v, i) => {
          const h = Math.max(3, v * 86)
          return <rect key={i} x={i * 5 + 1} y={60 - h / 2} width="3" height={h} rx="1.5" fill={`url(#${gid})`} opacity={0.35 + v * 0.65} />
        })}
      </svg>
    </div>
  )
}
