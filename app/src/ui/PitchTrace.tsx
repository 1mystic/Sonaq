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

const NOW_FRAC = 0.7

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))

export function PitchTrace({ frames, targets = [], curve, now, windowMs = 6000, minMidi, maxMidi, height = 280, className }: PitchTraceProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [themeKey, setThemeKey] = useState(0)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // theme changes: re-read tokens
  useEffect(() => {
    const mo = new MutationObserver(() => setThemeKey((k) => k + 1))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-contrast'] })
    return () => mo.disconnect()
  }, [])

  const colors = useRef<{ key: number; c: Record<string, string>; mono: string; light: boolean } | null>(null)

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

    if (!colors.current || colors.current.key !== themeKey) {
      const cs = getComputedStyle(canvas)
      const v = (n: string, fb = '#888') => cs.getPropertyValue(n).trim() || fb
      const root = document.documentElement
      colors.current = {
        key: themeKey,
        light: root.dataset.theme === 'light' || root.classList.contains('light'),
        mono: v('--font-mono', 'ui-monospace, monospace'),
        c: {
          ok: v('--color-ok'), near: v('--color-near'), off: v('--color-off'),
          ember: v('--color-ember'), flare: v('--color-flare'), accent: v('--color-violet'),
          fg: v('--color-fg', '#fff'), fg2: v('--color-fg-2'), fg3: v('--color-fg-3'),
          ink850: v('--color-ink-850', '#131519'), ink800: v('--color-ink-800', '#1a1d22'), ink950: v('--color-ink-950', '#08090c'),
          line: v('--color-line'), lineStrong: v('--color-line-strong'),
        },
      }
    }
    const { c, mono, light } = colors.current
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const tNow = performance.now()

    const W = width, H = height
    const rows = maxMidi - minMidi + 1
    const rowH = H / rows
    const G = clamp(Math.round(H * 0.2), 44, 60)          // gutter width
    const labelW = G >= 52 ? 22 : 18
    const keyL = labelW, keyW = G - labelW - 4
    const plotL = G
    const plotW = W - G
    const yOf = (m: number) => (maxMidi + 0.5 - m) * rowH
    const xOf = (t: number) => plotL + plotW * NOW_FRAC + ((t - now) / windowMs) * plotW
    const nx = xOf(now)

    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = c.ink850
    ctx.fillRect(0, 0, W, H)

    const activeTarget = targets.find((t) => now >= t.start && now <= t.end)
    const activeMidi = activeTarget?.midi
    const voiced = frames.filter((f) => f.midi != null && f.t <= now && f.t >= now - windowMs * NOW_FRAC - 200)
    let last: PitchFrame | null = null
    for (let i = frames.length - 1; i >= 0; i--) {
      const f = frames[i]
      if (f.midi != null && f.t <= now) { last = f; break }
    }
    const headLive = !!last && now - last.t < 400
    const sungMidi = headLive && last && last.midi != null ? Math.round(last.midi) : null

    // ---- lane ----
    ctx.save()
    ctx.beginPath(); ctx.rect(plotL, 0, plotW, H); ctx.clip()
    for (let m = minMidi; m <= maxMidi; m++) {
      const y = yOf(m) - rowH / 2
      if (isBlack(m)) { ctx.globalAlpha = 0.035; ctx.fillStyle = c.fg; ctx.fillRect(plotL, y, plotW, rowH); ctx.globalAlpha = 1 }
    }
    ctx.lineWidth = 1
    for (let m = minMidi; m <= maxMidi; m++) {
      const y = Math.round(yOf(m) + rowH / 2) + 0.5
      const isC = m % 12 === 0
      const isT = targets.some((t) => t.midi === m && t.end >= now - windowMs * NOW_FRAC && t.start <= now + windowMs * (1 - NOW_FRAC))
      ctx.strokeStyle = isC || isT ? c.lineStrong : c.line
      ctx.globalAlpha = isC || isT ? 1 : 0.55
      ctx.beginPath(); ctx.moveTo(plotL, y); ctx.lineTo(W, y); ctx.stroke()
    }
    ctx.globalAlpha = 1

    // time ticks
    const tickMs = windowMs > 8000 ? 2000 : 1000
    ctx.strokeStyle = c.line; ctx.globalAlpha = 0.5
    for (let t = Math.floor((now - windowMs * NOW_FRAC) / tickMs) * tickMs; t < now + windowMs * (1 - NOW_FRAC); t += tickMs) {
      const x = Math.round(xOf(t)) + 0.5
      if (x < plotL || x > W) continue
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 5); ctx.moveTo(x, H - 5); ctx.lineTo(x, H); ctx.stroke()
    }
    ctx.globalAlpha = 1

    // ---- targets ----
    const barH = clamp(rowH * 0.78, 8, 26)
    for (const t of targets) {
      const x1 = xOf(t.start), x2 = xOf(t.end)
      if (x2 < plotL || x1 > W) continue
      const y = yOf(t.midi)
      const w = Math.max(6, x2 - x1 - 2)
      const isActive = t === activeTarget
      const upcoming = t.start > now
      const g = ctx.createLinearGradient(x1, 0, x1 + w, 0)
      g.addColorStop(0, c.accent); g.addColorStop(1, c.ember)
      ctx.save()
      if (isActive) { ctx.shadowColor = c.accent; ctx.shadowBlur = reduced ? 10 : 12 + Math.sin(tNow / 380) * 4 }
      else { ctx.shadowColor = c.accent; ctx.shadowBlur = 6 }
      ctx.globalAlpha = isActive ? 0.95 : upcoming ? 0.5 : 0.65
      ctx.fillStyle = g
      roundRect(ctx, x1, y - barH / 2, w, barH, barH / 2); ctx.fill()
      ctx.restore()
      // top sheen
      ctx.globalAlpha = 0.28; ctx.fillStyle = '#fff'
      roundRect(ctx, x1 + barH * 0.3, y - barH / 2 + 1.5, Math.max(0, w - barH * 0.6), barH * 0.3, barH * 0.15); ctx.fill()
      ctx.globalAlpha = 1
      if (isActive) {
        ctx.strokeStyle = c.accent; ctx.globalAlpha = 0.35; ctx.lineWidth = 2
        roundRect(ctx, x1 - 3, y - barH / 2 - 3, w + 6, barH + 6, barH / 2 + 3); ctx.stroke()
        ctx.globalAlpha = 1
      }
      const name = t.label ?? (isActive ? midiToNote(t.midi) : '')
      if (name && w > 30 && barH >= 14) {
        ctx.fillStyle = light ? '#3a2a1c' : '#2a1d12'
        ctx.font = `700 ${Math.min(11, barH - 6)}px ${mono}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'
        ctx.fillText(name, Math.max(x1 + barH * 0.5, plotL + 6), y + 0.5)
      } else if (name && w > 30) {
        ctx.fillStyle = c.fg2; ctx.font = `600 10px ${mono}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'
        ctx.fillText(name, Math.max(x1 + 4, plotL + 4), y - barH / 2 - 7)
      }
    }
    // reference curve
    if (curve && curve.length > 1) {
      ctx.strokeStyle = c.fg3; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.lineCap = 'round'; ctx.beginPath()
      curve.forEach((p, i) => { const x = xOf(p.t), y = yOf(p.midi); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y) })
      ctx.stroke(); ctx.setLineDash([])
    }

    // ---- playhead ----
    const ph = ctx.createLinearGradient(nx - 7, 0, nx + 7, 0)
    ph.addColorStop(0, 'rgba(0,0,0,0)'); ph.addColorStop(0.5, c.accent); ph.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = 0.18; ctx.fillStyle = ph; ctx.fillRect(nx - 7, 0, 14, H)
    ctx.globalAlpha = 0.7; ctx.fillStyle = c.accent; ctx.fillRect(nx - 0.5, 0, 1, H)
    ctx.globalAlpha = 1
    ctx.beginPath(); ctx.moveTo(nx - 5, 0); ctx.lineTo(nx + 5, 0); ctx.lineTo(nx, 7); ctx.closePath()
    ctx.fillStyle = c.accent; ctx.fill()

    // ---- voice line ----
    const color = (cents: number) => { const a = Math.abs(cents); return a <= 15 ? c.ok : a <= 35 ? c.near : c.off }
    const maxAge = windowMs * NOW_FRAC + 200
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    let run: PitchFrame[] = []
    const flush = () => {
      const n = run.length
      if (n >= 2) {
        const pt = (f: PitchFrame) => [xOf(f.t), yOf(f.midi as number)] as const
        for (let i = 0; i < n; i++) {
          const f = run[i]
          const [px, py] = pt(f)
          const [ax, ay] = i > 0 ? pt(run[i - 1]) : [px, py]
          const [bx, by] = i < n - 1 ? pt(run[i + 1]) : [px, py]
          const sx = i > 0 ? (ax + px) / 2 : px, sy = i > 0 ? (ay + py) / 2 : py
          const ex = i < n - 1 ? (px + bx) / 2 : px, ey = i < n - 1 ? (py + by) / 2 : py
          const age = clamp((now - f.t) / maxAge, 0, 1)
          ctx.globalAlpha = 0.3 + 0.7 * (1 - age)
          ctx.strokeStyle = color(f.cents)
          ctx.lineWidth = 2 + clamp(f.rms * 6, 0, 1) * 3.5
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(px, py, ex, ey); ctx.stroke()
        }
        ctx.globalAlpha = 1
      }
      run = []
    }
    for (const f of voiced) {
      const p = run[run.length - 1]
      if (p && f.t - p.t > 200) flush()
      run.push(f)
    }
    flush()

    // head dot
    if (headLive && last && last.midi != null) {
      const col = color(last.cents)
      const hy = yOf(last.midi)
      const pulse = reduced ? 0 : Math.sin(tNow / 260) * 1.5
      ctx.save()
      ctx.shadowColor = col; ctx.shadowBlur = reduced ? 8 : 14 + pulse * 2
      ctx.fillStyle = col
      ctx.beginPath(); ctx.arc(nx, hy, 5.5 + pulse * 0.4, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
      ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.85
      ctx.beginPath(); ctx.arc(nx, hy, 2, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1

      const cents = Math.round(last.cents)
      const txt = `${last.note ?? midiToNote(last.midi)} ${cents > 0 ? '+' : ''}${cents}`
      ctx.font = `700 12px ${mono}`
      const bw = ctx.measureText(txt).width + 22, bh = 24
      const bx = clamp(nx - bw / 2, plotL + 4, W - bw - 4)
      let by = hy - bh - 12
      if (by < 4) by = hy + 12
      by = clamp(by, 4, H - bh - 4)
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3
      ctx.fillStyle = c.ink800
      roundRect(ctx, bx, by, bw, bh, 12); ctx.fill()
      ctx.restore()
      ctx.strokeStyle = col; ctx.lineWidth = 1.25
      roundRect(ctx, bx, by, bw, bh, 12); ctx.stroke()
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(bx + 11, by + bh / 2, 3, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = c.fg; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'
      ctx.fillText(txt, bx + 18, by + bh / 2 + 0.5)
    }

    // empty state
    if (!voiced.length && !headLive) {
      const cx = plotL + plotW / 2, cy = H / 2 - 10
      const br = reduced ? 1 : 1 + Math.sin(tNow / 700) * 0.06
      ctx.save()
      ctx.translate(cx, cy); ctx.scale(br, br)
      ctx.strokeStyle = c.accent; ctx.fillStyle = c.accent
      ctx.globalAlpha = reduced ? 0.8 : 0.65 + Math.sin(tNow / 700) * 0.2
      ctx.lineWidth = 2; ctx.lineCap = 'round'
      roundRect(ctx, -5, -13, 10, 18, 5); ctx.fill()
      ctx.beginPath(); ctx.arc(0, -2, 10, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 14); ctx.moveTo(-5, 14); ctx.lineTo(5, 14); ctx.stroke()
      ctx.restore()
      ctx.globalAlpha = 1
      ctx.fillStyle = c.fg2; ctx.font = `500 13px ${mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('Sing to see your pitch', cx, cy + 34); ctx.textAlign = 'left'
    }

    // edge fade
    for (const top of [true, false]) {
      const fh = Math.min(26, H * 0.12)
      const g = ctx.createLinearGradient(0, top ? 0 : H, 0, top ? fh : H - fh)
      g.addColorStop(0, c.ink850); g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = 0.85; ctx.fillStyle = g
      ctx.fillRect(plotL, top ? 0 : H - fh, plotW, fh)
    }
    ctx.globalAlpha = 1
    ctx.restore()

    // ---- keyboard gutter ----
    ctx.fillStyle = c.ink800; ctx.fillRect(0, 0, G, H)
    const kTop = light ? '#ffffff' : '#f3efeb', kBot = light ? '#efebe7' : '#d9d3cd'
    for (let m = minMidi; m <= maxMidi; m++) {
      const y = yOf(m) - rowH / 2
      const black = isBlack(m)
      if (!black) {
        const isAct = m === sungMidi || m === activeMidi
        const g = ctx.createLinearGradient(keyL, 0, keyL + keyW, 0)
        if (isAct) { g.addColorStop(0, c.accent); g.addColorStop(1, c.ember) } else { g.addColorStop(0, kBot); g.addColorStop(0.35, kTop); g.addColorStop(1, kBot) }
        ctx.save()
        if (isAct) { ctx.shadowColor = c.accent; ctx.shadowBlur = reduced ? 6 : 10 }
        ctx.fillStyle = g
        roundRect(ctx, keyL, y + 0.5, keyW, rowH - 1, Math.min(3, rowH / 3)); ctx.fill()
        ctx.restore()
      }
    }
    // white-key separators (between adjacent naturals)
    ctx.strokeStyle = 'rgba(60,45,35,0.22)'; ctx.lineWidth = 1
    for (let m = minMidi; m < maxMidi; m++) {
      if (!isBlack(m) && !isBlack(m + 1)) {
        const y = Math.round(yOf(m) - rowH / 2) + 0.5
        ctx.beginPath(); ctx.moveTo(keyL + 1, y); ctx.lineTo(keyL + keyW - 1, y); ctx.stroke()
      }
    }
    // black keys
    for (let m = minMidi; m <= maxMidi; m++) {
      if (!isBlack(m)) continue
      const y = yOf(m) - rowH / 2
      const isAct = m === sungMidi || m === activeMidi
      const bh = Math.max(3, rowH * 0.78), bw = keyW * 0.62
      ctx.save()
      ctx.shadowColor = isAct ? c.accent : 'rgba(0,0,0,0.35)'; ctx.shadowBlur = isAct ? (reduced ? 6 : 10) : 3; ctx.shadowOffsetY = isAct ? 0 : 1
      const g = ctx.createLinearGradient(0, y, 0, y + rowH)
      if (isAct) { g.addColorStop(0, c.accent); g.addColorStop(1, c.flare) } else { g.addColorStop(0, '#3a3d45'); g.addColorStop(1, '#14161a') }
      ctx.fillStyle = g
      roundRect(ctx, keyL, y + (rowH - bh) / 2, bw, bh, Math.min(3, bh / 2)); ctx.fill()
      ctx.restore()
    }
    // gutter edge
    ctx.fillStyle = c.line; ctx.fillRect(G - 1, 0, 1, H)
    // labels at each C (and the active note)
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
    for (let m = minMidi; m <= maxMidi; m++) {
      const act = m === sungMidi || m === activeMidi
      if (m % 12 !== 0 && !(act && !isBlack(m) && rowH >= 12)) continue
      ctx.fillStyle = act ? c.fg : c.fg2
      ctx.font = `${act ? 700 : 600} ${clamp(Math.round(rowH - 2), 9, 11)}px ${mono}`
      ctx.fillText(midiToNote(m), labelW - 3, yOf(m) + 0.5)
    }
    ctx.textAlign = 'left'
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
