import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { playNote, resumeAudio } from '@/audio'
import { cn } from '@/ui'
import { isBlack, labelOf, nameOf, pretty, pcName } from '@/content/keys'
import type { KeysLabelMode } from '@/content/keys'

/* ---------- input bus: keyboard -> drills ---------- */
export interface KeyInput {
  emit(m: number): void
  subscribe(fn: (m: number) => void): () => void
}
export function createKeyInput(): KeyInput {
  const subs = new Set<(m: number) => void>()
  return { emit: (m) => subs.forEach((f) => f(m)), subscribe: (fn) => { subs.add(fn); return () => { subs.delete(fn) } } }
}
export function useKeyInput(): KeyInput {
  return useMemo(createKeyInput, [])
}
/** Subscribe to presses for the lifetime of the component. `fn` may change every render. */
export function useOnKey(input: KeyInput, fn: (m: number) => void): void {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => input.subscribe((m) => ref.current(m)), [input])
}

export type Flash = 'good' | 'bad'
export interface KeyboardHandle {
  setHint(notes: number[], fingers?: Map<number, string> | null): void
  flash(m: number, kind: Flash): void
  /** Light a key during playback (no sound). */
  show(m: number, on: boolean): void
  centerOn(m: number): void
}

type Lit = 'press' | 'good' | 'bad' | 'show'
const KMAP: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16 }

export interface PlayKeyboardProps {
  input: KeyInput
  /** MIDI range, default C2..C7 (61 keys). */
  lo?: number
  hi?: number
  labels?: KeysLabelMode
  className?: string
  /** Show the computer-key hint line. */
  showHelp?: boolean
  /** Notes to light as targets from the start. */
  initialHint?: number[]
}

export const PlayKeyboard = forwardRef<KeyboardHandle, PlayKeyboardProps>(function PlayKeyboard(
  { input, lo = 36, hi = 96, labels = 'none', className, showHelp = true, initialHint },
  ref,
) {
  const wrap = useRef<HTMLDivElement>(null)
  const [cw, setCw] = useState(340)
  const [hint, setHintS] = useState<Set<number>>(new Set(initialHint ?? []))
  const [fingers, setFingers] = useState<Map<number, string> | null>(null)
  const [lit, setLit] = useState<Map<number, Lit>>(new Map())
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const base = useRef(60)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setCw(el.clientWidth))
    ro.observe(el)
    setCw(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  useEffect(() => () => { timers.current.forEach(clearTimeout) }, [])

  const whites = useMemo(() => {
    const w: number[] = []
    for (let m = lo; m <= hi; m++) if (!isBlack(m)) w.push(m)
    return w
  }, [lo, hi])
  const W = Math.max(26, Math.min(48, cw / Math.min(whites.length, 14)))
  const total = whites.length * W
  const whiteX = useMemo(() => new Map(whites.map((m, i) => [m, i])), [whites])
  const xOf = useCallback((m: number) => {
    if (!isBlack(m)) return (whiteX.get(m) ?? 0) * W
    return (whiteX.get(m - 1) ?? 0) * W + W
  }, [whiteX, W])

  const set = useCallback((m: number, k: Lit | null, ms = 0) => {
    const t = timers.current.get(m)
    if (t) clearTimeout(t)
    setLit((prev) => { const n = new Map(prev); if (k) n.set(m, k); else n.delete(m); return n })
    if (k && ms) timers.current.set(m, setTimeout(() => setLit((prev) => { const n = new Map(prev); n.delete(m); return n }), ms))
  }, [])

  const centerOn = useCallback((m: number) => {
    const el = wrap.current
    if (!el) return
    const left = Math.max(0, Math.min(total - el.clientWidth, xOf(m) + W / 2 - el.clientWidth / 2))
    el.scrollTo({ left, behavior: 'smooth' })
  }, [total, xOf, W])

  useImperativeHandle(ref, () => ({
    setHint(notes, f = null) {
      setHintS(new Set(notes))
      setFingers(f)
      if (notes.length) {
        base.current = Math.max(24, Math.min(84, Math.floor(notes[0] / 12) * 12))
        const el = wrap.current
        const x = xOf(notes[0])
        if (el && (x < el.scrollLeft + W || x > el.scrollLeft + el.clientWidth - 2 * W)) centerOn(notes[0])
      }
    },
    flash: (m, kind) => set(m, kind, 420),
    show: (m, on) => set(m, on ? 'show' : null),
    centerOn,
  }), [set, centerOn, xOf, W])

  // initial scroll: middle C near the centre (about two octaves visible on phones)
  const didInit = useRef(false)
  useEffect(() => {
    const el = wrap.current
    if (!el || didInit.current || cw < 50) return
    didInit.current = true
    const first = initialHint?.[0] ?? 60
    el.scrollLeft = Math.max(0, xOf(first) + W / 2 - el.clientWidth / 2)
  }, [cw, xOf, W, initialHint])

  const press = useCallback((m: number) => {
    void resumeAudio()
    playNote(m, 1.1, { gain: 0.55 })
    set(m, 'press', 160)
    input.emit(m)
  }, [input, set])

  useEffect(() => {
    const down = new Set<string>()
    const onDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const k = e.key.toLowerCase()
      if (k === 'z') { base.current = Math.max(24, base.current - 12); return }
      if (k === 'x') { base.current = Math.min(84, base.current + 12); return }
      const off = KMAP[k]
      if (off === undefined || down.has(k)) return
      const m = base.current + off
      if (m < lo || m > hi) return
      down.add(k)
      press(m)
    }
    const onUp = (e: KeyboardEvent) => down.delete(e.key.toLowerCase())
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp) }
  }, [press, lo, hi])

  const keyLabel = (m: number) => {
    if (labels !== 'none') return labelOf(m, labels) + (pcName(m) === 'C' && labels === 'names' ? String(Math.floor(m / 12) - 1) : '')
    return pcName(m) === 'C' ? 'C' + (Math.floor(m / 12) - 1) : ''
  }
  const bw = W * 0.62

  const renderKey = (m: number, black: boolean) => {
    const st = lit.get(m)
    const target = hint.has(m)
    const f = fingers?.get(m)
    const fill = st === 'good' ? 'bg-ok text-on-light' : st === 'bad' ? 'bg-off text-on-light' : st === 'press' ? 'bg-flare text-on-accent' : st === 'show' || target ? 'bg-accent text-on-accent' : black ? 'bg-console text-white/70' : 'bg-paper text-on-light'
    const lab = keyLabel(m)
    return (
      <div
        key={m}
        role="button"
        aria-label={pretty(nameOf(m))}
        data-midi={m}
        onPointerDown={() => press(m)}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse' && e.buttons === 1) press(m) }}
        style={{ left: xOf(m) - (black ? bw / 2 : 0), width: black ? bw : W }}
        className={cn(
          'absolute top-0 flex cursor-pointer select-none flex-col items-center justify-end pb-1.5 text-micro font-semibold transition-colors duration-100',
          black
            ? 'z-10 h-[62%] rounded-b-sm shadow-e1 ring-1 ring-black/30'
            : 'h-full rounded-b-sm border border-line-strong shadow-e1',
          fill,
        )}
      >
        {f && (
          <span className={cn('mb-1 inline-flex size-5 items-center justify-center rounded-full font-mono text-micro font-bold', black ? 'bg-paper text-on-light' : 'bg-console text-white')}>{f}</span>
        )}
        {(!black || W >= 34) && lab && <span className="leading-none">{lab}</span>}
      </div>
    )
  }

  return (
    <div className={className}>
      <div ref={wrap} className="overflow-x-auto overflow-y-hidden rounded-lg pb-1 [scrollbar-width:thin]" style={{ touchAction: 'pan-x' }}>
        <div className="relative mx-auto h-40 md:h-44" style={{ width: total }}>
          {whites.map((m) => renderKey(m, false))}
          {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((m) => isBlack(m) && whiteX.has(m - 1)).map((m) => renderKey(m, true))}
        </div>
      </div>
      {showHelp && (
        <p className="mt-2 hidden text-micro text-fg-3 md:block">
          Computer keys: <span className="font-mono">A S D F G H J K L</span> (white) and <span className="font-mono">W E T Y U O P</span> (black). <span className="font-mono">Z</span> / <span className="font-mono">X</span> shift the octave.
        </p>
      )}
    </div>
  )
})
