import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Magnet, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { effEnd, snapTime, type Onset } from '@/songs/lyrics'
import { IconButton, cn } from '@/ui'
import { fmtTime } from '../format'
import { toLines, type Row } from './types'

const RULER = 22
const WAVE = 92
const LANE = 60
const MAX_PPS = 600

export interface TimelineProps {
  duration: number
  /** Fine peaks 0..1, `peaksPerSec` entries per second. */
  peaks: number[]
  peaksPerSec: number
  onsets: Onset[]
  rows: Row[]
  selectedId: string | null
  position: number
  playing: boolean
  snap: boolean
  onSnap: (v: boolean) => void
  onSeek: (t: number) => void
  onSelect: (id: string) => void
  /** Live change while dragging. */
  onChange: (rows: Row[]) => void
  /** Called once when a drag starts, so the parent can snapshot for undo. */
  onDragStart: () => void
}

type Drag = { id: string; mode: 'move' | 'start' | 'end'; x0: number; t0: number; e0: number }

export function Timeline({ duration, peaks, peaksPerSec, onsets, rows, selectedId, position, playing, snap, onSnap, onSeek, onSelect, onChange, onDragStart }: TimelineProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const [W, setW] = useState(0)
  const [pps, setPps] = useState(0) // 0 = fit
  const [vs, setVs] = useState(0)
  const ptrs = useRef(new Map<number, { x: number }>())
  const pinch = useRef<{ d: number; pps: number } | null>(null)
  const scrub = useRef(false)
  const drag = useRef<Drag | null>(null)
  const guide = useRef<number | null>(null)
  const [, force] = useState(0)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const minPps = W && duration ? W / duration : 1
  const p = Math.max(minPps, Math.min(MAX_PPS, pps || minPps))
  const span = W / p
  const maxVs = Math.max(0, duration - span)
  const vsC = Math.max(0, Math.min(maxVs, vs))
  const xOf = (t: number) => (t - vsC) * p
  const tOf = (x: number) => vsC + x / p

  const zoomTo = useCallback((next: number, anchorX = W / 2) => {
    const np = Math.max(minPps, Math.min(MAX_PPS, next))
    const anchorT = vsC + anchorX / p
    setPps(np)
    setVs(Math.max(0, Math.min(Math.max(0, duration - W / np), anchorT - anchorX / np)))
  }, [W, minPps, vsC, p, duration])

  // wheel: ctrl/meta zoom at cursor, otherwise pan
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const h = (e: WheelEvent) => {
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomTo(p * Math.exp(-e.deltaY * 0.01), e.clientX - r.left)
      } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        e.preventDefault()
        setVs(Math.max(0, Math.min(maxVs, vsC + (e.deltaX || e.deltaY) / p)))
      }
    }
    el.addEventListener('wheel', h, { passive: false })
    return () => el.removeEventListener('wheel', h)
  }, [zoomTo, p, maxVs, vsC])

  // follow the playhead while playing
  useEffect(() => {
    if (!playing || !W || drag.current || scrub.current) return
    if (position < vsC || position > vsC + span * 0.88) setVs(Math.max(0, Math.min(maxVs, position - span * 0.12)))
  }, [position, playing]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- canvas: ruler + waveform ---------- */
  useEffect(() => {
    const canvas = cvs.current
    if (!canvas || !W || !duration) return
    const H = RULER + WAVE
    const dpr = window.devicePixelRatio || 1
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const cs = getComputedStyle(canvas)
    const v = (n: string) => cs.getPropertyValue(n).trim() || '#999'
    const col = { fg: v('--color-fg'), fg2: v('--color-fg-2'), fg3: v('--color-fg-3'), accent: v('--color-violet'), strong: v('--color-line-strong'), line: v('--color-line'), ink: v('--color-ink-850') }
    const mono = v('--font-mono') || 'monospace'
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = col.ink
    ctx.fillRect(0, 0, W, H)

    // ruler
    const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]
    const step = steps.find((s) => s * p >= 64) ?? 600
    ctx.font = `500 10px ${mono}`
    ctx.textBaseline = 'middle'
    ctx.fillStyle = col.fg3
    ctx.strokeStyle = col.strong
    ctx.lineWidth = 1
    for (let t = Math.floor(vsC / step) * step; t <= vsC + span + step; t += step) {
      const x = Math.round((t - vsC) * p) + 0.5
      ctx.beginPath(); ctx.moveTo(x, RULER - 7); ctx.lineTo(x, H); ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1
      ctx.fillText(step < 1 ? t.toFixed(2) : fmtTime(t), x + 4, RULER / 2)
    }

    // waveform
    const mid = RULER + WAVE / 2
    const amp = WAVE / 2 - 4
    const i0 = Math.max(0, Math.floor(vsC * peaksPerSec))
    const i1 = Math.min(peaks.length, Math.ceil((vsC + span) * peaksPerSec) + 1)
    const bw = Math.max(1, (p / peaksPerSec) - 0.4)
    for (let i = i0; i < i1; i++) {
      const x = (i / peaksPerSec - vsC) * p
      const played = i / peaksPerSec <= position
      ctx.fillStyle = played ? col.accent : col.fg3
      ctx.globalAlpha = played ? 0.95 : 0.65
      const h = Math.max(1, peaks[i] * amp)
      ctx.fillRect(x, mid - h, bw, h * 2)
    }
    ctx.globalAlpha = 1

    // onset ticks
    ctx.fillStyle = col.fg2
    ctx.globalAlpha = 0.5
    for (const o of onsets) {
      if (o.t < vsC - 0.1) continue
      if (o.t > vsC + span) break
      ctx.fillRect(Math.round((o.t - vsC) * p), RULER, 1, 5)
    }
    ctx.globalAlpha = 1

    // snap guide
    if (guide.current != null) {
      ctx.strokeStyle = col.accent
      ctx.setLineDash([3, 3])
      const x = Math.round((guide.current - vsC) * p) + 0.5
      ctx.beginPath(); ctx.moveTo(x, RULER); ctx.lineTo(x, H); ctx.stroke()
      ctx.setLineDash([])
    }
    // playhead
    const px = (position - vsC) * p
    if (px >= -4 && px <= W + 4) {
      ctx.strokeStyle = col.fg
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke()
      ctx.fillStyle = col.fg
      ctx.beginPath(); ctx.moveTo(px - 5, 0); ctx.lineTo(px + 5, 0); ctx.lineTo(px, 7); ctx.closePath(); ctx.fill()
    }
  })

  /* ---------- seeking and pinch ---------- */
  const timeAtClient = (cx: number) => {
    const r = wrap.current!.getBoundingClientRect()
    return Math.max(0, Math.min(duration, tOf(cx - r.left)))
  }
  const onPointerDown = (e: React.PointerEvent) => {
    ptrs.current.set(e.pointerId, { x: e.clientX })
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()]
      pinch.current = { d: Math.abs(a.x - b.x) || 1, pps: p }
      scrub.current = false
      return
    }
    scrub.current = true
    onSeek(timeAtClient(e.clientX))
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return
    ptrs.current.set(e.pointerId, { x: e.clientX })
    if (pinch.current && ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()]
      const r = wrap.current!.getBoundingClientRect()
      zoomTo(pinch.current.pps * (Math.abs(a.x - b.x) / pinch.current.d), (a.x + b.x) / 2 - r.left)
      return
    }
    if (scrub.current) onSeek(timeAtClient(e.clientX))
  }
  const onPointerUp = (e: React.PointerEvent) => {
    ptrs.current.delete(e.pointerId)
    if (ptrs.current.size < 2) pinch.current = null
    if (!ptrs.current.size) scrub.current = false
  }

  /* ---------- block dragging ---------- */
  const cands = useMemo(() => {
    const list = onsets.map((o) => o.t)
    return list
  }, [onsets])

  const startDrag = (e: React.PointerEvent, r: Row, i: number, mode: Drag['mode']) => {
    e.stopPropagation()
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    onSelect(r.id)
    onDragStart()
    drag.current = { id: r.id, mode, x0: e.clientX, t0: r.t, e0: effEnd(toLines(rows), i) }
  }
  const moveDrag = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const i = rows.findIndex((x) => x.id === d.id)
    if (i < 0) return
    const dt = (e.clientX - d.x0) / p
    const maxD = 9 / p
    const other: number[] = []
    if (snap) {
      rows.forEach((x, k) => { if (k !== i) other.push(x.t, effEnd(toLines(rows), k)) })
    }
    const all = snap ? [...cands, ...other] : []
    const trySnap = (t: number) => (snap ? snapTime(t, all, maxD) : null)
    const prevT = i > 0 ? rows[i - 1].t + 0.02 : 0
    const next = i + 1 < rows.length ? rows[i + 1].t : duration
    let t = d.t0
    let en = d.e0
    guide.current = null
    if (d.mode === 'move') {
      const len = d.e0 - d.t0
      t = d.t0 + dt
      const sS = trySnap(t)
      const sE = trySnap(t + len)
      if (sS != null && (sE == null || Math.abs(sS - t) <= Math.abs(sE - (t + len)))) { t = sS; guide.current = sS }
      else if (sE != null) { t = sE - len; guide.current = sE }
      t = Math.max(prevT, Math.min(Math.max(prevT, next - len), t))
      en = t + len
    } else if (d.mode === 'start') {
      t = d.t0 + dt
      const s = trySnap(t)
      if (s != null) { t = s; guide.current = s }
      t = Math.max(prevT, Math.min(d.e0 - 0.1, t))
    } else {
      en = d.e0 + dt
      const s = trySnap(en)
      if (s != null) { en = s; guide.current = s }
      en = Math.max(d.t0 + 0.1, Math.min(next, en))
    }
    const r3 = (n: number) => Math.round(n * 1000) / 1000
    onChange(rows.map((x, k) => (k === i ? { ...x, t: r3(t), e: r3(en) } : x)))
  }
  const endDrag = () => { drag.current = null; guide.current = null; force((n) => n + 1) }

  const lines = toLines(rows)
  const sliderVal = Math.round((Math.log(p / minPps) / Math.log(MAX_PPS / minPps || 2)) * 100) || 0

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-micro font-medium text-fg-3">Zoom</span>
        <IconButton icon={<ZoomOut />} aria-label="Zoom out" size={44} onClick={() => zoomTo(p / 1.5)} />
        <input
          type="range" min={0} max={100} value={Math.max(0, Math.min(100, sliderVal))}
          onChange={(e) => zoomTo(minPps * Math.pow(MAX_PPS / minPps, Number(e.target.value) / 100))}
          className="h-8 min-w-24 flex-1 accent-[var(--color-violet)]" aria-label="Timeline zoom"
        />
        <IconButton icon={<ZoomIn />} aria-label="Zoom in" size={44} onClick={() => zoomTo(p * 1.5)} />
        <IconButton icon={<Maximize2 />} aria-label="Fit whole song" size={44} onClick={() => { setPps(0); setVs(0) }} />
        <button
          type="button" role="switch" aria-checked={snap} onClick={() => onSnap(!snap)}
          className={cn('interactive field inline-flex h-11 items-center gap-2 rounded-full px-4 text-meta', snap && 'interactive-on text-fg')}
        >
          <Magnet className="size-[18px]" aria-hidden /> Snap
        </button>
      </div>

      <div
        ref={wrap}
        className="relative w-full select-none overflow-hidden rounded-xl border border-line bg-ink-850"
        style={{ height: RULER + WAVE + LANE, touchAction: 'pan-y' }}
      >
        <div
          className="absolute inset-x-0 top-0 cursor-crosshair"
          style={{ height: RULER + WAVE, touchAction: 'none' }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
          role="slider" tabIndex={-1} aria-label="Song waveform" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(position)}
        >
          <canvas ref={cvs} className="block" style={{ width: '100%', height: RULER + WAVE }} />
        </div>

        {/* lyric lane */}
        <div className="absolute inset-x-0 border-t border-line bg-black/[0.06]" style={{ top: RULER + WAVE, height: LANE }}>
          <span className="pointer-events-none absolute left-2 top-1 z-10 rounded-xs bg-ink-850/80 px-1.5 text-micro font-medium text-fg-3">Lyrics</span>
          {!rows.length && (
            <div className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-md border border-dashed border-line-strong text-micro text-fg-3">
              Lyric blocks appear here. Add lyrics to start.
            </div>
          )}
          {W > 0 && rows.map((r, i) => {
            const e = effEnd(lines, i)
            const x1 = xOf(r.t)
            const x2 = xOf(e)
            if (x2 < -4 || x1 > W + 4) return null
            const sel = r.id === selectedId
            const live = position >= r.t && position < e
            const w = Math.max(10, x2 - x1)
            return (
              <div
                key={r.id}
                role="button"
                tabIndex={-1}
                aria-label={`Line ${i + 1}: ${r.text}`}
                onPointerDown={(ev) => startDrag(ev, r, i, 'move')}
                onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
                className={cn(
                  'group absolute top-2 bottom-2 flex cursor-grab touch-none items-center overflow-hidden rounded-md border px-3 text-micro font-medium transition-colors active:cursor-grabbing',
                  sel ? 'border-violet bg-violet/35 text-fg' : live ? 'border-violet/60 bg-violet/20 text-fg' : 'border-line-strong bg-white/[0.06] text-fg-2 hover:bg-violet/15 hover:text-fg',
                )}
                style={{ left: x1, width: w }}
              >
                <span className="pointer-events-none truncate"><span className="mr-1.5 font-mono opacity-60">{i + 1}</span>{r.text}</span>
                <span
                  onPointerDown={(ev) => startDrag(ev, r, i, 'start')} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
                  className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize bg-violet/0 hover:bg-violet/50" aria-hidden
                />
                <span
                  onPointerDown={(ev) => startDrag(ev, r, i, 'end')} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
                  className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize bg-violet/0 hover:bg-violet/50" aria-hidden
                />
              </div>
            )
          })}
          {W > 0 && position >= vsC && position <= vsC + span && (
            <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-fg" style={{ left: xOf(position) - 1 }} />
          )}
        </div>
      </div>

      <Minimap peaks={peaks} duration={duration} vs={vsC} span={span} rows={rows} onPan={(v) => setVs(Math.max(0, Math.min(maxVs, v)))} />
    </div>
  )
}


const MINI = 40

/** Overview scrollbar: whole-song waveform with a draggable window for the visible range. */
function Minimap({ peaks, duration, vs, span, rows, onPan }: { peaks: number[]; duration: number; vs: number; span: number; rows: Row[]; onPan: (t: number) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const [w, setW] = useState(0)
  const grab = useRef<number | null>(null)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const bins = useMemo(() => {
    if (!w) return []
    const out = new Array<number>(w).fill(0)
    peaks.forEach((v, i) => { const b = Math.min(w - 1, Math.floor((i / peaks.length) * w)); if (v > out[b]) out[b] = v })
    return out
  }, [peaks, w])
  useEffect(() => {
    const c = cvs.current
    if (!c || !w) return
    const dpr = window.devicePixelRatio || 1
    c.width = Math.round(w * dpr)
    c.height = Math.round(MINI * dpr)
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const cs = getComputedStyle(c)
    const fg3 = cs.getPropertyValue('--color-fg-3').trim() || '#999'
    const accent = cs.getPropertyValue('--color-violet').trim() || '#d8ad8c'
    ctx.clearRect(0, 0, w, MINI)
    ctx.fillStyle = fg3
    ctx.globalAlpha = 0.6
    bins.forEach((v, x) => { const h = Math.max(1, v * (MINI - 8)); ctx.fillRect(x, (MINI - h) / 2, 1, h) })
    ctx.fillStyle = accent
    ctx.globalAlpha = 0.9
    rows.forEach((r) => ctx.fillRect(Math.round((r.t / duration) * w), MINI - 4, 2, 3))
    ctx.globalAlpha = 1
  }, [bins, w, rows, duration])
  const winL = (vs / duration) * w
  const winW = Math.max(14, (span / duration) * w)
  const tAt = (cx: number) => ((cx - wrap.current!.getBoundingClientRect().left) / w) * duration
  return (
    <div className="flex items-center gap-2">
      <span className="text-micro font-medium text-fg-3">Overview</span>
      <div
        ref={wrap}
        className="relative h-10 min-w-0 flex-1 cursor-pointer touch-none select-none overflow-hidden rounded-md border border-line bg-ink-850"
        role="slider" aria-label="Timeline overview. Drag the window to scroll." aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(vs)} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') onPan(vs - span / 5); if (e.key === 'ArrowRight') onPan(vs + span / 5) }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          const t = tAt(e.clientX)
          if (t >= vs && t <= vs + span) grab.current = t - vs
          else { grab.current = span / 2; onPan(t - span / 2) }
        }}
        onPointerMove={(e) => { if (grab.current != null) onPan(tAt(e.clientX) - grab.current) }}
        onPointerUp={() => { grab.current = null }}
        onPointerCancel={() => { grab.current = null }}
      >
        <canvas ref={cvs} className="block" style={{ width: '100%', height: MINI }} />
        <div className="pointer-events-none absolute inset-y-0 rounded-sm border border-violet bg-violet/20" style={{ left: winL, width: winW }} />
      </div>
    </div>
  )
}
