import { useEffect, useRef, useState } from 'react'
import type { SongSection } from '@/songs/types'
import { fmtTime } from './format'

export type WaveMode = 'seek' | 'mark' | 'loop'

export interface WaveformProps {
  peaks: number[]
  duration: number
  sections: SongSection[]
  selectedId?: string
  loop: { a: number; b: number } | null
  /** A pending loop start while the user picks B. */
  pendingA?: number | null
  position: number
  mode: WaveMode
  height?: number
  onSeek: (t: number) => void
  onMark: (t: number) => void
  onLoopPoint: (t: number) => void
  onSelectSection: (id: string) => void
}

export function Waveform({ peaks, duration, sections, selectedId, loop, pendingA, position, mode, height = 132, onSeek, onMark, onLoopPoint, onSelectSection }: WaveformProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const canvas = cvs.current
    if (!canvas || !width || !duration) return
    const dpr = window.devicePixelRatio || 1
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const cs = getComputedStyle(canvas)
    const v = (n: string) => cs.getPropertyValue(n).trim() || '#999'
    const col = { fg: v('--color-fg'), fg2: v('--color-fg-2'), fg3: v('--color-fg-3'), flare: v('--color-flare'), violet: v('--color-violet'), line: v('--color-line'), strong: v('--color-line-strong'), ink: v('--color-ink-850') }
    const mono = v('--font-mono') || 'monospace'
    const W = width
    const H = height
    const top = 18
    const mid = top + (H - top) / 2
    const amp = (H - top) / 2 - 4
    const x = (t: number) => (t / duration) * W
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = col.ink
    ctx.fillRect(0, 0, W, H)

    // section bands + labels
    ctx.font = `600 10px ${mono}`
    ctx.textBaseline = 'middle'
    sections.forEach((s, i) => {
      const x1 = x(s.start)
      const x2 = x(s.end)
      const sel = s.id === selectedId
      ctx.globalAlpha = sel ? 0.16 : i % 2 ? 0.07 : 0
      ctx.fillStyle = col.violet
      ctx.fillRect(x1, 0, x2 - x1, H)
      ctx.globalAlpha = 1
      if (i > 0) {
        ctx.strokeStyle = col.strong
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(Math.round(x1) + 0.5, 0); ctx.lineTo(Math.round(x1) + 0.5, H); ctx.stroke()
      }
      if (x2 - x1 > 34) {
        ctx.fillStyle = sel ? col.fg : col.fg2
        ctx.fillText(s.name.slice(0, Math.max(3, Math.floor((x2 - x1) / 7))), x1 + 6, 9)
      }
    })

    // loop region
    if (loop) {
      ctx.fillStyle = col.flare
      ctx.globalAlpha = 0.18
      ctx.fillRect(x(loop.a), top, x(loop.b) - x(loop.a), H - top)
      ctx.globalAlpha = 1
      ctx.fillStyle = col.flare
      ctx.fillRect(x(loop.a) - 1, top, 2, H - top)
      ctx.fillRect(x(loop.b) - 1, top, 2, H - top)
    }
    if (pendingA != null) {
      ctx.fillStyle = col.flare
      ctx.fillRect(x(pendingA) - 1, top, 2, H - top)
    }

    // waveform bars
    const n = peaks.length
    const barW = Math.max(1, W / n)
    for (let i = 0; i < n; i++) {
      const t = (i / n) * duration
      const played = t <= position
      ctx.fillStyle = played ? col.violet : col.fg3
      ctx.globalAlpha = played ? 0.95 : 0.7
      const h = Math.max(1.5, peaks[i] * amp)
      ctx.fillRect((i / n) * W, mid - h, Math.max(1, barW - 0.6), h * 2)
    }
    ctx.globalAlpha = 1

    // hover guide
    if (hover != null) {
      ctx.strokeStyle = col.fg3
      ctx.setLineDash([3, 3])
      ctx.beginPath(); ctx.moveTo(x(hover), top); ctx.lineTo(x(hover), H); ctx.stroke()
      ctx.setLineDash([])
    }
    // playhead
    ctx.strokeStyle = col.fg
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(x(position), 0); ctx.lineTo(x(position), H); ctx.stroke()
    ctx.fillStyle = col.fg
    ctx.beginPath(); ctx.arc(x(position), 3, 3, 0, Math.PI * 2); ctx.fill()
  })

  const timeAt = (clientX: number) => {
    const r = wrap.current?.getBoundingClientRect()
    if (!r) return 0
    return Math.max(0, Math.min(duration, ((clientX - r.left) / r.width) * duration))
  }

  const onClick = (e: React.MouseEvent) => {
    const t = timeAt(e.clientX)
    if (mode === 'mark') onMark(t)
    else if (mode === 'loop') onLoopPoint(t)
    else {
      onSeek(t)
      const s = sections.find((s) => t >= s.start && t < s.end)
      if (s) onSelectSection(s.id)
    }
  }

  return (
    <div
      ref={wrap}
      className="relative w-full cursor-crosshair touch-manipulation select-none"
      style={{ height }}
      onClick={onClick}
      onMouseMove={(e) => setHover(timeAt(e.clientX))}
      onMouseLeave={() => setHover(null)}
      role="slider"
      tabIndex={0}
      aria-label="Song waveform. Arrow keys seek."
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(position)}
      aria-valuetext={`${fmtTime(position)} of ${fmtTime(duration)}`}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); onSeek(Math.min(duration, position + 5)) }
        if (e.key === 'ArrowLeft') { e.preventDefault(); onSeek(Math.max(0, position - 5)) }
      }}
    >
      <canvas ref={cvs} className="block rounded-xl" style={{ width: '100%', height }} />
    </div>
  )
}
