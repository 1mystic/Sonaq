import { useEffect, useRef, useState } from 'react'
import type { PitchFrame } from '../types'
import { isBlack, midiToNote } from './visuals/noteUtils'

export interface PitchTarget { midi: number; start: number; end: number; label?: string }
export interface PitchTraceProps {
  frames: PitchFrame[]
  targets?: PitchTarget[]
  curve?: { t: number; midi: number }[]
  now: number
  windowMs?: number
  minMidi: number
  maxMidi: number
  height?: number
  className?: string
}

const RULER_W = 48
const NOW_FRAC = 0.7

export function PitchTrace({ frames, targets = [], curve, now, windowMs = 6000, minMidi, maxMidi, height = 280, className }: PitchTraceProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)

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
    if (!canvas || !width) return
    const dpr = window.devicePixelRatio || 1
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const cs = getComputedStyle(canvas)
    const v = (n: string) => cs.getPropertyValue(n).trim() || '#fff'
    const c = {
      ok: v('--color-ok'), near: v('--color-near'), off: v('--color-off'),
      ember: v('--color-ember'), flare: v('--color-flare'), violet: v('--color-violet'),
      fg: v('--color-fg'), fg2: v('--color-fg-2'), fg3: v('--color-fg-3'),
      ink850: v('--color-ink-850'), ink800: v('--color-ink-800'), ink950: v('--color-ink-950'),
      line: v('--color-line'), lineStrong: v('--color-line-strong'),
    }
    const mono = v('--font-mono') || 'monospace'
    const W = width, H = height
    const rows = maxMidi - minMidi + 1
    const rowH = H / rows
    const plotL = RULER_W
    const plotW = W - RULER_W
    const yOf = (m: number) => (maxMidi + 0.5 - m) * rowH
    const xOf = (t: number) => plotL + plotW * NOW_FRAC + ((t - now) / windowMs) * plotW
    const accentGrad = ctx.createLinearGradient(plotL, 0, W, 0)
    accentGrad.addColorStop(0, c.ember); accentGrad.addColorStop(0.52, c.flare); accentGrad.addColorStop(1, c.violet)

    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = c.ink850
    ctx.fillRect(0, 0, W, H)

    const activeTarget = targets.find((t) => now >= t.start && now <= t.end)
    const activeMidi = activeTarget?.midi

    // grid + black-key shading
    for (let m = minMidi; m <= maxMidi; m++) {
      const y = yOf(m) - rowH / 2
      if (isBlack(m)) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(plotL, y, plotW, rowH) }
      ctx.strokeStyle = m % 12 === 0 ? c.lineStrong : c.line
      ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(plotL, y + rowH); ctx.lineTo(W, y + rowH); ctx.stroke()
    }

    // targets (highway)
    ctx.save()
    ctx.beginPath(); ctx.rect(plotL, 0, plotW, H); ctx.clip()
    for (const t of targets) {
      const x1 = xOf(t.start), x2 = xOf(t.end)
      if (x2 < plotL || x1 > W) continue
      const bandH = rowH * 0.5
      const y = yOf(t.midi)
      ctx.fillStyle = 'rgba(255,255,255,0.06)'
      roundRect(ctx, x1, y - bandH / 2, x2 - x1, bandH, bandH / 2); ctx.fill()
      const barH = Math.max(8, rowH * 0.34)
      ctx.globalAlpha = 0.35
      ctx.fillStyle = accentGrad
      roundRect(ctx, x1, y - barH / 2, x2 - x1, barH, barH / 2); ctx.fill()
      ctx.globalAlpha = 1
      if (t.label && x2 - x1 > 28) {
        ctx.fillStyle = c.fg2; ctx.font = `600 10px ${mono}`; ctx.textBaseline = 'middle'
        ctx.fillText(t.label, Math.max(x1 + 8, plotL + 4), y - barH / 2 - 8)
      }
    }
    // reference curve
    if (curve && curve.length > 1) {
      ctx.strokeStyle = c.fg3; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath()
      curve.forEach((p, i) => { const x = xOf(p.t), y = yOf(p.midi); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y) })
      ctx.stroke(); ctx.setLineDash([])
    }
    // now line
    const nx = xOf(now)
    ctx.strokeStyle = c.lineStrong; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(nx, 0); ctx.lineTo(nx, H); ctx.stroke()

    // voice trace
    const color = (cents: number) => { const a = Math.abs(cents); return a <= 15 ? c.ok : a <= 35 ? c.near : c.off }
    ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    let prev: PitchFrame | null = null
    let last: PitchFrame | null = null
    for (const f of frames) {
      if (f.midi == null || f.t < now - windowMs * NOW_FRAC - 200 || f.t > now) { prev = null; continue }
      if (prev && prev.midi != null && f.t - prev.t < 200) {
        const x0 = xOf(prev.t), y0 = yOf(prev.midi), x1 = xOf(f.t), y1 = yOf(f.midi)
        ctx.strokeStyle = color(f.cents)
        ctx.beginPath(); ctx.moveTo(x0, y0)
        ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
        ctx.lineTo(x1, y1); ctx.stroke()
      }
      prev = f; last = f
    }
    ctx.restore()

    // ruler
    for (let m = minMidi; m <= maxMidi; m++) {
      const y = yOf(m) - rowH / 2
      const black = isBlack(m)
      const isActive = m === activeMidi
      ctx.fillStyle = isActive ? accentGrad : black ? c.ink950 : c.fg
      if (isActive) { ctx.fillStyle = c.flare }
      ctx.fillRect(0, y + 0.5, black ? RULER_W * 0.7 : RULER_W - 1, rowH - 1)
      const label = !black && (rowH >= 14 || m % 12 === 0)
      if (label || isActive) {
        ctx.fillStyle = isActive ? c.fg : black ? c.fg2 : c.ink950
        ctx.font = `600 ${Math.min(10, Math.max(8, rowH - 3))}px ${mono}`
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
        ctx.fillText(midiToNote(m), RULER_W - 5, y + rowH / 2)
        ctx.textAlign = 'left'
      }
    }

    // bubble
    if (last && last.midi != null && now - last.t < 400) {
      const col = color(last.cents)
      const cents = Math.round(last.cents)
      const txt = `${last.note ?? midiToNote(last.midi)} ${cents > 0 ? '+' : ''}${cents}¢`
      ctx.font = `700 12px ${mono}`
      const bw = ctx.measureText(txt).width + 20, bh = 24
      const by = Math.max(2, Math.min(H - bh - 2, yOf(last.midi) - bh - 10))
      const bx = Math.max(plotL + 2, Math.min(W - bw - 2, nx - bw / 2))
      ctx.fillStyle = c.ink800; ctx.strokeStyle = col; ctx.lineWidth = 1.5
      roundRect(ctx, bx, by, bw, bh, 12); ctx.fill(); ctx.stroke()
      ctx.fillStyle = c.fg; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'
      ctx.fillText(txt, bx + bw / 2, by + bh / 2 + 0.5); ctx.textAlign = 'left'
      ctx.fillStyle = col
      ctx.beginPath(); ctx.arc(nx, yOf(last.midi), 5, 0, Math.PI * 2); ctx.fill()
    }
  })

  const lastF = [...frames].reverse().find((f) => f.midi != null && now - f.t < 400)
  return (
    <div ref={wrap} className={className} style={{ height }}>
      <canvas
        ref={cvs}
        role="img"
        aria-label={lastF ? `Live pitch ${lastF.note ?? ''}, ${Math.round(lastF.cents)} cents` : 'Live pitch trace, no voice detected'}
        className="block rounded-xl"
        style={{ width: '100%', height }}
      />
    </div>
  )
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}
