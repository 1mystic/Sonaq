import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/ui'
import { DB_MIN, DB_STEP, L, MIDI_MAX, MIDI_MIN, MIN_COUNT, P, contourOf, heatOf, type Contour } from '@/voicemap/model'

export interface LiveDot { midi: number; db: number }
export interface HoverCell { midi: number; db: number; count: number }

export interface VoiceMapChartProps {
  grid: Float32Array
  maxCount: number
  /** midi bounds of the user's comfortable range */
  comfort?: { low: number; high: number } | null
  /** compare outlines: this week and first week grids */
  compare?: { now: Float32Array; first: Float32Array } | null
  live?: LiveDot | null
  /** zoom axes to the mapped data */
  fit?: boolean
  summary: string
  onHover?: (c: HoverCell | null) => void
  className?: string
}

const DB_TOP = -6 // top of the drawn loudness axis
const DB_BOT = -70
const BLACK = new Set([1, 3, 6, 8, 10])

const MARGIN = { l: 34, r: 10, t: 24, b: 46 }

function hex(c: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim())
  if (!m) return [216, 173, 140]
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a: number[], b: number[], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

interface Theme { fg: string; fg2: string; fg3: string; line: string; lineStrong: string; apricot: [number, number, number]; hot: [number, number, number]; mid: [number, number, number]; light: boolean }
function readTheme(): Theme {
  const cs = getComputedStyle(document.documentElement)
  const v = (n: string) => cs.getPropertyValue(n).trim()
  const fg = v('--color-fg') || '#fff'
  const light = hex(fg)[0] < 128
  const apricot = hex(v('--color-violet'))
  const flare = hex(v('--color-flare'))
  const ember = hex(v('--color-ember'))
  return {
    fg, fg2: v('--color-fg-2'), fg3: v('--color-fg-3'), line: v('--color-line'), lineStrong: v('--color-line-strong'),
    apricot, light,
    mid: light ? mix(apricot, [214, 128, 88], 0.6) : flare,
    hot: light ? [176, 82, 48] : ember,
  }
}

export interface View { v0: number; v1: number; dbBot: number; dbTop: number }

export function viewRange(grid: Float32Array, comfort: { low: number; high: number } | null | undefined, fit: boolean): View {
  const full: View = { v0: 36, v1: 96, dbBot: DB_BOT, dbTop: DB_TOP + 2 }
  const c = contourOf(grid)
  let lo = Infinity
  let hi = -Infinity
  let dlo = Infinity
  let dhi = -Infinity
  for (let p = 0; p < P; p++) {
    const k = c[p]
    if (!k) continue
    lo = Math.min(lo, p + MIDI_MIN)
    hi = Math.max(hi, p + MIDI_MIN)
    dlo = Math.min(dlo, DB_MIN + k.lo * DB_STEP)
    dhi = Math.max(dhi, DB_MIN + (k.hi + 1) * DB_STEP)
  }
  if (!fit) return full
  if (!Number.isFinite(lo)) return { v0: 48, v1: 72, dbBot: DB_BOT, dbTop: DB_TOP + 2 }
  if (comfort) { lo = Math.min(lo, comfort.low); hi = Math.max(hi, comfort.high) }
  let v0 = Math.max(MIDI_MIN, lo - 3)
  let v1 = Math.min(MIDI_MAX, hi + 3)
  while (v1 - v0 < 14) { if (v0 > MIDI_MIN) v0--; if (v1 - v0 < 14 && v1 < MIDI_MAX) v1++ }
  let dbBot = Math.max(DB_MIN, Math.floor((dlo - 6) / 2) * 2)
  let dbTop = Math.min(0, Math.ceil((dhi + 6) / 2) * 2)
  while (dbTop - dbBot < 30) { dbBot = Math.max(DB_MIN, dbBot - 2); dbTop = Math.min(0, dbTop + 2) }
  return { v0, v1, dbBot, dbTop }
}

function smoothPath(ctx: CanvasRenderingContext2D, pts: [number, number][], move: boolean) {
  // Catmull-Rom to cubic bezier
  if (!pts.length) return
  if (move) ctx.moveTo(pts[0][0], pts[0][1])
  else ctx.lineTo(pts[0][0], pts[0][1])
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1])
  }
}
function blur3(a: number[]): number[] {
  return a.map((v, i) => (a[Math.max(0, i - 1)] + 2 * v + a[Math.min(a.length - 1, i + 1)]) / 4)
}

export default function VoiceMapChart({ grid, maxCount, comfort, compare, live, fit = true, summary, onHover, className }: VoiceMapChartProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const heat = useRef<HTMLCanvasElement>(null)
  const over = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 640, h: 360 })
  const [themeKey, setThemeKey] = useState(0)
  const view = useMemo(() => viewRange(grid, comfort, fit), [grid, comfort, fit])

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = Math.max(280, Math.round(el.clientWidth))
      setSize({ w, h: Math.round(Math.min(600, w >= 640 ? w * 0.5625 : w * 0.75)) })
    })
    ro.observe(el)
    const mo = new MutationObserver(() => setThemeKey((k) => k + 1))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-contrast'] })
    return () => { ro.disconnect(); mo.disconnect() }
  }, [])

  const geo = useMemo(() => {
    const pw = size.w - MARGIN.l - MARGIN.r
    const ph = size.h - MARGIN.t - MARGIN.b
    const { v0, v1, dbBot, dbTop } = view
    const span = v1 - v0 + 1
    return {
      pw, ph, v0, v1, span, dbBot, dbTop,
      x: (midi: number) => MARGIN.l + ((midi - v0 + 0.5) / span) * pw, // centre of the semitone column
      xl: (midi: number) => MARGIN.l + ((midi - v0) / span) * pw, // left edge
      y: (db: number) => MARGIN.t + (1 - (db - dbBot) / (dbTop - dbBot)) * ph,
    }
  }, [size, view])

  // heat layer
  useEffect(() => {
    const cv = heat.current
    if (!cv) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = size.w * dpr
    cv.height = size.h * dpr
    const ctx = cv.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size.w, size.h)
    const th = readTheme()
    const { pw, ph, v0, v1, span, dbBot, dbTop, xl, y } = geo
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
    const cw = pw / span

    // comfort band
    if (comfort) {
      const a = Math.max(MARGIN.l, xl(comfort.low))
      const b = Math.min(MARGIN.l + pw, xl(comfort.high + 1))
      if (b > a) {
        ctx.fillStyle = `rgba(${th.apricot.join(',')},0.10)`
        ctx.fillRect(a, MARGIN.t, b - a, ph)
        ctx.strokeStyle = `rgba(${th.apricot.join(',')},0.55)`
        ctx.lineWidth = 1
        ctx.setLineDash([3, 4])
        ctx.beginPath()
        ctx.moveTo(a, MARGIN.t); ctx.lineTo(a, MARGIN.t + ph)
        ctx.moveTo(b, MARGIN.t); ctx.lineTo(b, MARGIN.t + ph)
        ctx.stroke()
        ctx.setLineDash([])
      }
    }

    // grid lines
    ctx.lineWidth = 1
    ctx.strokeStyle = th.line
    ctx.fillStyle = th.fg3
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    const tick = dbTop - dbBot > 40 ? 10 : 5
    for (let db = Math.ceil(dbBot / tick) * tick; db <= dbTop; db += tick) {
      const yy = Math.round(y(db)) + 0.5
      ctx.beginPath(); ctx.moveTo(MARGIN.l, yy); ctx.lineTo(MARGIN.l + pw, yy); ctx.stroke()
      ctx.fillText(String(db), MARGIN.l - 5, yy)
    }
    for (let m = v0; m <= v1; m++) {
      if (m % 12 !== 0) continue
      const xx = Math.round(xl(m)) + 0.5
      ctx.beginPath(); ctx.moveTo(xx, MARGIN.t); ctx.lineTo(xx, MARGIN.t + ph); ctx.stroke()
    }
    // caption instead of a rotated label
    ctx.fillStyle = th.fg3
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('Softer to louder (dBFS)', MARGIN.l, 14)

    // smooth heat: one texel per cell (smoothed), scaled up with bilinear filtering
    const rows = (dbTop - dbBot) / DB_STEP
    const l0 = (dbBot - DB_MIN) / DB_STEP
    const off = document.createElement('canvas')
    off.width = span
    off.height = rows
    const octx = off.getContext('2d')
    if (octx) {
      const img = octx.createImageData(span, rows)
      const raw = (c: number, r: number) => {
        const p = v0 + c - MIDI_MIN
        const l = l0 + (rows - 1 - r)
        if (p < 0 || p >= P || l < 0 || l >= L) return 0
        return heatOf(grid[p * L + l], maxCount)
      }
      const dim = compare ? 0.5 : 1
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < span; c++) {
          let sm = 0
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) sm += raw(c + dc, r + dr) * (dr ? 1 : 2) * (dc ? 1 : 2)
          sm /= 16
          const t = Math.min(1, 0.55 * raw(c, r) + 0.75 * sm)
          const col = t < 0.5 ? mix(th.light ? [170, 168, 175] : [255, 255, 255], th.apricot, t / 0.5) : t < 0.8 ? mix(th.apricot, th.mid, (t - 0.5) / 0.3) : mix(th.mid, th.hot, (t - 0.8) / 0.2)
          const i = (r * span + c) * 4
          img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]
          img.data[i + 3] = t < 0.02 ? 0 : Math.min(255, Math.pow(t, 0.8) * 255 * 0.95 * dim)
        }
      }
      octx.putImageData(img, 0, 0)
      ctx.save()
      ctx.beginPath(); ctx.rect(MARGIN.l, MARGIN.t, pw, ph); ctx.clip()
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(off, MARGIN.l, MARGIN.t, pw, ph)
      ctx.restore()
    }

    // smooth contour outline (Catmull-Rom), ignoring stray low-count cells
    const outline = (g: Float32Array, color: string, width: number, dash: number[]) => {
      let mx = 0
      for (let i = 0; i < g.length; i++) if (g[i] > mx) mx = g[i]
      const c = contourOf(g, Math.max(MIN_COUNT, mx * 0.04))
      const xs: number[] = []
      const hi: number[] = []
      const lo: number[] = []
      for (let p = 0; p < P; p++) {
        const k: Contour | null = c[p]
        const midi = p + MIDI_MIN
        if (!k || midi < v0 || midi > v1) continue
        xs.push(geo.x(midi))
        hi.push(DB_MIN + (k.hi + 1) * DB_STEP)
        lo.push(DB_MIN + k.lo * DB_STEP)
      }
      if (xs.length < 3) return
      const sh = blur3(blur3(hi))
      const sl = blur3(blur3(lo))
      const top = xs.map((x, i): [number, number] => [x, y(sh[i])])
      const bot = xs.map((x, i): [number, number] => [x, y(sl[i])]).reverse()
      ctx.beginPath()
      smoothPath(ctx, top, true)
      smoothPath(ctx, bot, false)
      ctx.closePath()
      ctx.setLineDash(dash)
      ctx.lineWidth = width
      ctx.lineJoin = 'round'
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (compare) {
      outline(compare.first, th.fg2, 1.5, [5, 4])
      outline(compare.now, `rgb(${th.apricot.join(',')})`, 2, [])
    } else {
      outline(grid, th.fg2, 1.25, [])
    }

    // mini keyboard strip aligned to the semitone columns
    const ky = MARGIN.t + ph + 6
    const kh = 18
    const WHITE = (pc: number) => !BLACK.has(pc)
    ctx.save()
    ctx.beginPath(); ctx.rect(MARGIN.l, ky, pw, kh + 16); ctx.clip()
    for (let m = v0 - 1; m <= v1 + 1; m++) {
      const pc = ((m % 12) + 12) % 12
      if (!WHITE(pc)) continue
      const left = xl(m) - (BLACK.has(((m - 1) % 12 + 12) % 12) ? cw / 2 : 0)
      const right = xl(m + 1) + (BLACK.has((m + 1) % 12) ? cw / 2 : 0)
      ctx.fillStyle = th.light ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.88)'
      ctx.beginPath()
      ctx.roundRect(left + 0.5, ky, Math.max(1, right - left - 1), kh, [0, 0, 3, 3])
      ctx.fill()
      if (pc === 0) {
        ctx.fillStyle = th.fg2
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(`C${Math.floor(m / 12) - 1}`, (left + right) / 2, ky + kh + 4)
      }
    }
    for (let m = v0 - 1; m <= v1 + 1; m++) {
      if (!BLACK.has(((m % 12) + 12) % 12)) continue
      ctx.fillStyle = th.light ? '#2a2c33' : '#0c0d11'
      ctx.fillRect(xl(m) + cw * 0.08, ky, Math.max(1, cw * 0.84), kh * 0.62)
    }
    ctx.restore()
    ctx.strokeStyle = th.lineStrong
    ctx.strokeRect(MARGIN.l + 0.5, ky + 0.5, pw - 1, kh - 1)
  }, [grid, maxCount, comfort, compare, geo, size, themeKey])

  // live overlay
  useEffect(() => {
    const cv = over.current
    if (!cv) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    if (cv.width !== size.w * dpr) { cv.width = size.w * dpr; cv.height = size.h * dpr }
    const ctx = cv.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size.w, size.h)
    if (!live) return
    const th = readTheme()
    const x = geo.x(live.midi - 0.0)
    const y = geo.y(Math.max(geo.dbBot, Math.min(geo.dbTop, live.db)))
    if (x < MARGIN.l || x > MARGIN.l + geo.pw) return
    ctx.strokeStyle = th.lineStrong
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, MARGIN.t); ctx.lineTo(x, MARGIN.t + geo.ph)
    ctx.moveTo(MARGIN.l, y); ctx.lineTo(MARGIN.l + geo.pw, y)
    ctx.stroke()
    const g = ctx.createRadialGradient(x, y, 0, x, y, 16)
    g.addColorStop(0, `rgba(${th.apricot.join(',')},0.55)`)
    g.addColorStop(1, `rgba(${th.apricot.join(',')},0)`)
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = th.light ? `rgb(${th.hot.join(',')})` : '#fff'
    ctx.strokeStyle = `rgb(${th.apricot.join(',')})`
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }, [live, geo, size, themeKey])

  const onMove = (e: React.PointerEvent) => {
    if (!onHover) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    const midi = Math.floor(geo.v0 + ((px - MARGIN.l) / geo.pw) * geo.span)
    const db = geo.dbBot + (1 - (py - MARGIN.t) / geo.ph) * (geo.dbTop - geo.dbBot)
    if (midi < geo.v0 || midi > geo.v1 || py < MARGIN.t || py > MARGIN.t + geo.ph) return onHover(null)
    const lb = Math.max(0, Math.min(L - 1, Math.floor((db - DB_MIN) / DB_STEP)))
    onHover({ midi, db, count: grid[(midi - MIDI_MIN) * L + lb] ?? 0 })
  }

  return (
    <div ref={wrap} className={cn('relative w-full select-none', className)} onPointerMove={onMove} onPointerLeave={() => onHover?.(null)}>
      <div className="relative" style={{ height: size.h }}>
        <canvas ref={heat} role="img" aria-label={summary} style={{ width: size.w, height: size.h }} className="absolute inset-0" />
        <canvas ref={over} aria-hidden style={{ width: size.w, height: size.h }} className="pointer-events-none absolute inset-0" />
      </div>
    </div>
  )
}
