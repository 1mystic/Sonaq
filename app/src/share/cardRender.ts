/**
 * Share card drawing. Pure canvas code: drawFrame(ctx, data, t, durationSec) paints one 1080x1920 frame.
 * The card is always the dark Sonaq look, whatever theme the app is in.
 */
import type { TakeAnalysis } from '@/cover/types'

export const CARD_W = 1080
export const CARD_H = 1920
export const ENV_FPS = 30
export const SITE = 'sonaq-e3c8d.web.app'

export interface ShareStat { label: string; value: string }

export interface ShareCardData {
  kind: 'cover' | 'take'
  title: string
  artist?: string
  /** Small caption under the title. */
  caption: string
  /** Big stat, e.g. "62% to 94%" with label "In tune". */
  statLabel: string
  statValue: string
  /** Extra small stats shown as pills (take report). */
  stats?: ShareStat[]
  /** Pitch curves. Missing for saved covers: waveform-only layout. */
  analysis?: TakeAnalysis | null
  /** Per-frame RMS (0..1) of the clip window at ENV_FPS, filled by prepareShare. */
  envelope?: Float32Array | null
  /** Where the clip window starts and the whole source length, for the playhead on the curves. */
  windowStartSec?: number
  sourceDurSec?: number
}

const FONT = '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif'
const MONO = '"JetBrains Mono", ui-monospace, monospace'
const INK = '#0C0D11'
const APRICOT = '#EFDCCB'
const APRICOT_D = '#D8AD8C'
const CREAM = '#FBF7F3'

/* ---------------- pure helpers ---------------- */

/** Start of the loudest `winSec` window of a mono-mixed signal (RMS over 0.5 s hops). */
export function pickWindow(channels: Float32Array[], sampleRate: number, winSec: number): number {
  const total = channels[0]?.length ?? 0
  const dur = total / sampleRate
  if (dur <= winSec) return 0
  const hop = Math.max(1, Math.floor(sampleRate * 0.5))
  const n = Math.floor(total / hop)
  const e = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0
    for (const ch of channels) for (let j = i * hop; j < (i + 1) * hop; j += 8) s += ch[j] * ch[j]
    e[i] = s
  }
  const w = Math.max(1, Math.round(winSec / 0.5))
  let sum = 0
  for (let i = 0; i < w && i < n; i++) sum += e[i]
  let best = sum
  let bi = 0
  for (let i = w; i < n; i++) {
    sum += e[i] - e[i - w]
    if (sum > best) { best = sum; bi = i - w + 1 }
  }
  return Math.min(bi * 0.5, dur - winSec)
}

/** RMS envelope at ENV_FPS for [startSec, startSec+durSec), normalised to 0..1. */
export function buildEnvelope(channels: Float32Array[], sampleRate: number, startSec: number, durSec: number): Float32Array {
  const n = Math.max(1, Math.ceil(durSec * ENV_FPS))
  const out = new Float32Array(n)
  const hop = sampleRate / ENV_FPS
  let max = 1e-6
  for (let i = 0; i < n; i++) {
    const a = Math.floor(startSec * sampleRate + i * hop)
    const b = Math.floor(a + hop)
    let s = 0
    let c = 0
    for (const ch of channels) for (let j = a; j < b && j < ch.length; j += 2) { s += ch[j] * ch[j]; c++ }
    out[i] = c ? Math.sqrt(s / c) : 0
    if (out[i] > max) max = out[i]
  }
  for (let i = 0; i < n; i++) out[i] = Math.min(1, Math.pow(out[i] / max, 0.8))
  return out
}

export function shareSlug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'song'
}

/* ---------------- drawing ---------------- */

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text
  let s = text
  while (s.length > 1 && ctx.measureText(s + '...').width > maxW) s = s.slice(0, -1)
  return s.trimEnd() + '...'
}

function background(ctx: CanvasRenderingContext2D, t: number) {
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  const drift = Math.sin(t * 0.6) * 60
  let g = ctx.createRadialGradient(240 + drift, 260, 0, 240 + drift, 260, 900)
  g.addColorStop(0, 'rgba(216,173,140,0.42)')
  g.addColorStop(1, 'rgba(216,173,140,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  g = ctx.createRadialGradient(900 - drift, 1500, 0, 900 - drift, 1500, 800)
  g.addColorStop(0, 'rgba(251,247,243,0.16)')
  g.addColorStop(1, 'rgba(251,247,243,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  g.addColorStop(0, 'rgba(255,255,255,0.05)')
  g.addColorStop(0.5, 'rgba(255,255,255,0)')
  g.addColorStop(1, 'rgba(255,255,255,0.04)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, CARD_W, CARD_H)
}

function glass(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 44) {
  rr(ctx, x, y, w, h, r)
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h)
  g.addColorStop(0, 'rgba(255,255,255,0.13)')
  g.addColorStop(1, 'rgba(255,255,255,0.04)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 2
  ctx.stroke()
}

export function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const k = size / 48
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.lineCap = 'round'
  ctx.strokeStyle = CREAM
  ctx.lineWidth = 4.5
  ctx.beginPath()
  ctx.moveTo(16, 14)
  ctx.lineTo(16, 34)
  ctx.stroke()
  const half = (52 / 2) * (Math.PI / 180)
  for (const r of [9, 17]) {
    ctx.strokeStyle = r === 9 ? APRICOT : APRICOT_D
    ctx.beginPath()
    ctx.arc(16, 24, r, -half, half)
    ctx.stroke()
  }
  ctx.restore()
}

function drawCurves(ctx: CanvasRenderingContext2D, a: TakeAnalysis, x: number, y: number, w: number, h: number, frac: number) {
  const n = a.midi.length
  if (n < 2) return
  const vals: number[] = []
  for (let i = 0; i < n; i += 2) for (const arr of [a.midi, a.target, a.corrected]) { const v = arr[i]; if (v != null) vals.push(v) }
  if (!vals.length) return
  vals.sort((p, q) => p - q)
  const lo = vals[Math.floor(vals.length * 0.03)] - 1.5
  const hi = vals[Math.floor(vals.length * 0.97)] + 1.5
  const px = (i: number) => x + (i / (n - 1)) * w
  const py = (m: number) => y + h - ((Math.min(hi, Math.max(lo, m)) - lo) / (hi - lo)) * h
  const step = Math.max(1, Math.floor(n / 360))
  const line = (arr: (number | null)[], color: string, lw: number, alpha: number) => {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = color
    ctx.lineWidth = lw
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    let pen = false
    for (let i = 0; i < n; i += step) {
      const v = arr[i]
      if (v == null) { pen = false; continue }
      if (!pen) { ctx.moveTo(px(i), py(v)); pen = true } else ctx.lineTo(px(i), py(v))
    }
    ctx.stroke()
    ctx.restore()
  }
  line(a.target, APRICOT_D, 12, 0.5)
  line(a.midi, CREAM, 4, 0.28)
  // corrected line is revealed up to the playhead, with a soft glow
  ctx.save()
  ctx.beginPath()
  ctx.rect(x - 10, y - 20, w * frac + 10, h + 40)
  ctx.clip()
  ctx.shadowColor = 'rgba(239,220,203,0.7)'
  ctx.shadowBlur = 18
  line(a.corrected, APRICOT, 7, 1)
  ctx.restore()
  // playhead
  const hx = x + w * frac
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, 'rgba(251,247,243,0)')
  g.addColorStop(0.5, 'rgba(251,247,243,0.9)')
  g.addColorStop(1, 'rgba(251,247,243,0)')
  ctx.fillStyle = g
  ctx.fillRect(hx - 1.5, y - 10, 3, h + 20)
}

function drawBars(ctx: CanvasRenderingContext2D, env: Float32Array | null | undefined, x: number, y: number, w: number, h: number, t: number, big: boolean) {
  const count = 44
  const gap = 8
  const bw = (w - gap * (count - 1)) / count
  const idx = Math.floor(t * ENV_FPS)
  for (let i = 0; i < count; i++) {
    // newest bar on the right, history to the left
    const k = idx - (count - 1 - i) * 2
    let v = env && env.length ? env[Math.max(0, Math.min(env.length - 1, k))] : 0.2 + 0.2 * Math.sin(t * 3 + i * 0.7)
    if (!big) v = 0.12 + v * 0.88
    const bh = Math.max(10, v * h)
    const bx = x + i * (bw + gap)
    const age = i / (count - 1)
    ctx.fillStyle = `rgba(${239 - (1 - age) * 30},${220 - (1 - age) * 50},${203 - (1 - age) * 60},${0.25 + age * 0.75})`
    rr(ctx, bx, y + (h - bh) / 2, bw, bh, bw / 2)
    ctx.fill()
  }
}

/** Paint one frame. t is seconds into the clip (0..durationSec). */
export function drawFrame(ctx: CanvasRenderingContext2D, data: ShareCardData, t: number, durationSec: number) {
  const W = CARD_W
  const pad = 84
  const inner = W - pad * 2
  ctx.save()
  ctx.textBaseline = 'alphabetic'
  background(ctx, t)

  // header: mark + wordmark
  drawMark(ctx, pad, 96, 76)
  ctx.fillStyle = CREAM
  ctx.font = `700 52px ${FONT}`
  ctx.textAlign = 'left'
  ctx.fillText('Sonaq', pad + 96, 150)

  // title block
  ctx.fillStyle = CREAM
  ctx.font = `800 82px ${FONT}`
  ctx.fillText(fit(ctx, data.title, inner), pad, 330)
  if (data.artist) {
    ctx.fillStyle = 'rgba(251,247,243,0.62)'
    ctx.font = `500 42px ${FONT}`
    ctx.fillText(fit(ctx, data.artist, inner), pad, 392)
  }
  ctx.fillStyle = APRICOT
  ctx.font = `600 36px ${FONT}`
  ctx.fillText(fit(ctx, data.caption, inner), pad, data.artist ? 462 : 400)

  // big stat panel
  const sy = 540
  const sh = data.stats?.length ? 430 : 360
  glass(ctx, pad, sy, inner, sh)
  ctx.fillStyle = 'rgba(251,247,243,0.6)'
  ctx.font = `600 34px ${FONT}`
  ctx.fillText(data.statLabel.toUpperCase(), pad + 56, sy + 82)
  let fs = 150
  ctx.font = `800 ${fs}px ${FONT}`
  while (ctx.measureText(data.statValue).width > inner - 112 && fs > 60) { fs -= 6; ctx.font = `800 ${fs}px ${FONT}` }
  const tg = ctx.createLinearGradient(pad, 0, pad + inner, 0)
  tg.addColorStop(0, CREAM)
  tg.addColorStop(1, APRICOT_D)
  ctx.fillStyle = tg
  ctx.fillText(data.statValue, pad + 56, sy + 82 + fs + 14)
  if (data.stats?.length) {
    const n = data.stats.length
    const gap = 20
    const pw = (inner - 112 - gap * (n - 1)) / n
    data.stats.forEach((s, i) => {
      const px = pad + 56 + i * (pw + gap)
      const py = sy + sh - 150
      rr(ctx, px, py, pw, 104, 28)
      ctx.fillStyle = 'rgba(255,255,255,0.08)'
      ctx.fill()
      ctx.fillStyle = CREAM
      ctx.font = `700 40px ${MONO}`
      ctx.textAlign = 'center'
      ctx.fillText(s.value, px + pw / 2, py + 52)
      ctx.fillStyle = 'rgba(251,247,243,0.58)'
      ctx.font = `600 24px ${FONT}`
      ctx.fillText(s.label, px + pw / 2, py + 86)
    })
    ctx.textAlign = 'left'
  }

  // curves panel
  const cy = sy + sh + 56
  const frac = Math.max(0, Math.min(1, durationSec > 0 ? t / durationSec : 0))
  const hasCurves = !!data.analysis && data.analysis.midi.length > 2
  const ch = hasCurves ? 470 : 0
  if (hasCurves && data.analysis) {
    glass(ctx, pad, cy, inner, ch)
    const src = data.sourceDurSec ?? durationSec
    const f = src > 0 ? ((data.windowStartSec ?? 0) + t) / src : frac
    drawCurves(ctx, data.analysis, pad + 44, cy + 56, inner - 88, ch - 150, Math.max(0, Math.min(1, f)))
    // legend
    const ly = cy + ch - 40
    const items: [string, string, number][] = [['Target', APRICOT_D, 0.6], ['As sung', CREAM, 0.35], ['Corrected', APRICOT, 1]]
    ctx.font = `600 26px ${FONT}`
    let lx = pad + 44
    for (const [name, col, al] of items) {
      ctx.globalAlpha = al
      ctx.fillStyle = col
      rr(ctx, lx, ly - 12, 36, 8, 4)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.fillStyle = 'rgba(251,247,243,0.7)'
      ctx.fillText(name, lx + 50, ly)
      lx += 50 + ctx.measureText(name).width + 40
    }
  }

  // waveform bars
  const by = cy + (hasCurves ? ch + 56 : 0)
  const bh = hasCurves ? 230 : 520
  drawBars(ctx, data.envelope, pad, by, inner, bh, t, !hasCurves)
  // progress line
  const py2 = by + bh + 36
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  rr(ctx, pad, py2, inner, 8, 4)
  ctx.fill()
  ctx.fillStyle = APRICOT
  rr(ctx, pad, py2, Math.max(8, inner * frac), 8, 4)
  ctx.fill()

  // footer
  ctx.fillStyle = 'rgba(251,247,243,0.9)'
  ctx.font = `700 40px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText('Made with Sonaq', W / 2, CARD_H - 150)
  ctx.fillStyle = 'rgba(251,247,243,0.55)'
  ctx.font = `500 32px ${MONO}`
  ctx.fillText(SITE, W / 2, CARD_H - 98)
  ctx.textAlign = 'left'
  ctx.restore()
}
