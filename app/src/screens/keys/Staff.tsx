import { useEffect, useMemo, useRef } from 'react'
import { accidental, barInfo, dia, parseSeq, pretty, sargamOf } from '@/content/keys'
import type { Clef, KeysLabelMode, SeqItem } from '@/content/keys'
import { cn } from '@/ui'

const baseDur = (d: number) => {
  if (Math.abs(d - 3) < 0.01) return 2
  if (Math.abs(d - 1.5) < 0.01) return 1
  if (Math.abs(d - 0.75) < 0.01) return 0.5
  if (Math.abs(d - 0.375) < 0.01) return 0.25
  return [4, 2, 1, 0.5, 0.25].reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a))
}
const dotted = (d: number) => [3, 1.5, 0.75, 0.375].some((v) => Math.abs(v - d) < 0.01)

export interface StaffProps {
  items: SeqItem[]
  clef?: Clef
  time?: [number, number]
  pickup?: number
  labels?: KeysLabelMode
  chords?: string[]
  noteW?: number
  /** Highlighted item index (-1 none). */
  cur?: number
  /** Items before this index are shown as done. */
  doneUpTo?: number
  className?: string
  /** Keep the current item in view inside the scroll container. */
  follow?: boolean
  label?: string
}

/** Notation as SVG built from React nodes (no raw HTML). Colours come from theme tokens. */
export function Staff({ items, clef = 'treble', time, pickup, labels = 'none', chords, noteW = 34, cur = -1, doneUpTo = 0, className, follow, label }: StaffProps) {
  const box = useRef<HTMLDivElement>(null)
  const layout = useMemo(() => {
    const sp = 10, top = 40
    const ref = clef === 'treble' ? dia('E4') : dia('G2')
    const posY = (p: number) => top + 4 * sp - (p * sp) / 2
    let minP = 0, maxP = 8
    items.forEach((it) => { if (it.n !== 'R') { const p = dia(it.n) - ref; if (p < minP) minP = p; if (p > maxP) maxP = p } })
    const chordY = posY(maxP) - (maxP > 8 ? 24 : 16) - 4
    const yTop = Math.min(chordY - 16, 6)
    const yLab = Math.max(posY(0), posY(minP) + 8) + 26
    const H = yLab + 10 - yTop
    const info = barInfo(items, time, pickup)
    const startX = 52 + (time ? 30 : 0)
    let x = startX
    const cols: { i: number; x: number; w: number; cx: number; bar: boolean }[] = []
    items.forEach((it, i) => {
      const w = Math.max(26, noteW * Math.min(1.7, Math.max(0.78, Math.sqrt(it.d))))
      const barBefore = !!time && i > 0 && info[i].start
      if (barBefore) x += 6
      cols.push({ i, x, w, cx: x + 13, bar: barBefore })
      x += w
    })
    return { sp, top, ref, posY, yTop, yLab, H, info, startX, cols, chordY, W: x + 16 }
  }, [items, clef, time, pickup, noteW])

  useEffect(() => {
    if (!follow || cur < 0) return
    const el = box.current, c = layout.cols[cur]
    if (el && c) el.scrollTo({ left: Math.max(0, c.cx - el.clientWidth * 0.35), behavior: 'smooth' })
  }, [cur, follow, layout])

  const { sp, top, ref, posY, yTop, yLab, H, info, startX, cols, chordY, W } = layout
  return (
    <div ref={box} className={cn('overflow-x-auto text-fg [scrollbar-width:thin]', className)}>
      <svg viewBox={`0 ${yTop} ${W} ${H}`} width={W} height={H} role="img" aria-label={label ?? 'Music notation'} className="max-w-none">
        {[0, 1, 2, 3, 4].map((k) => <line key={k} x1={4} x2={W - 4} y1={top + k * sp} y2={top + k * sp} className="stroke-fg-3" strokeWidth={1} />)}
        <line x1={W - 10} x2={W - 10} y1={top} y2={top + 4 * sp} className="stroke-fg-2" strokeWidth={1.4} />
        <line x1={W - 5} x2={W - 5} y1={top} y2={top + 4 * sp} className="stroke-fg-2" strokeWidth={3.2} />
        <text x={8} y={clef === 'treble' ? top + 3 * sp : top + sp} fontSize={40} className="fill-fg-2">{clef === 'treble' ? '\u{1D11E}' : '\u{1D122}'}</text>
        {time && (
          <>
            <text x={startX - 30} y={top + 2 * sp - 1} fontSize={22} fontWeight={700} className="fill-fg">{time[0]}</text>
            <text x={startX - 30} y={top + 4 * sp - 1} fontSize={22} fontWeight={700} className="fill-fg">{time[1]}</text>
          </>
        )}
        {cols.map((c) => c.bar && <line key={'b' + c.i} x1={c.x - 3} x2={c.x - 3} y1={top} y2={top + 4 * sp} className="stroke-fg-3" strokeWidth={1.4} />)}
        {items.map((it, i) => {
          const c = cols[i]
          const isCur = i === cur
          const isDone = !isCur && i < doneUpTo
          const ink = isCur ? 'var(--color-violet)' : isDone ? 'var(--color-fg-3)' : 'var(--color-fg)'
          const chord = time && info[i].start && chords?.[info[i].bar]
          const p = it.n === 'R' ? 0 : dia(it.n) - ref
          const y = posY(p)
          const b = baseDur(it.d)
          const up = p < 4
          const sx = up ? c.cx + 5.7 : c.cx - 5.7
          const y2 = up ? y - 32 : y + 32
          const ac = it.n === 'R' ? '' : accidental(it.n)
          const lab = it.n === 'R' || it.m == null ? '' : labels === 'sargam' ? sargamOf(it.m) : labels === 'names' ? pretty(it.n.replace(/-?\d+$/, '')) : ''
          const ledgers: number[] = []
          if (it.n !== 'R') { for (let q = -2; q >= p; q -= 2) ledgers.push(q); for (let q = 10; q <= p; q += 2) ledgers.push(q) }
          return (
            <g key={i} data-i={i}>
              {isCur && <rect x={c.x - 1} y={yTop + 2} width={c.w - 2} height={H - 4} rx={7} fill="var(--fill-tint-strong)" />}
              {chord && <text x={c.cx - 7} y={chordY} fontSize={13} fontWeight={700} className="fill-fg-2">{pretty(chord).replace(/ /g, '  ')}</text>}
              {it.n === 'R' ? (
                <Rest b={baseDur(it.d)} cx={c.cx} top={top} sp={sp} ink={ink} />
              ) : (
                <>
                  {ledgers.map((q) => <line key={q} x1={c.cx - 10} x2={c.cx + 10} y1={posY(q)} y2={posY(q)} className="stroke-fg-3" strokeWidth={1} />)}
                  {ac && <text x={c.cx - 21} y={y + 5} fontSize={15} fill={ink}>{ac === '#' ? '♯' : '♭'}</text>}
                  <ellipse cx={c.cx} cy={y} rx={6.2} ry={4.5} transform={`rotate(-20 ${c.cx} ${y})`} fill={b >= 2 ? 'none' : ink} stroke={ink} strokeWidth={1.6} />
                  {b < 4 && <line x1={sx} x2={sx} y1={y} y2={y2} stroke={ink} strokeWidth={1.5} />}
                  {b < 1 && Array.from({ length: b === 0.5 ? 1 : 2 }, (_, f) => {
                    const fy = y2 + (up ? f * 7 : -f * 7)
                    return <path key={f} d={`M${sx} ${fy} q 9 ${up ? 7 : -7} 6 ${up ? 17 : -17}`} fill="none" stroke={ink} strokeWidth={1.5} />
                  })}
                  {dotted(it.d) && <circle cx={c.cx + 11} cy={p % 2 === 0 ? y - 4 : y} r={1.7} fill={ink} />}
                  {lab && <text x={c.cx} y={yLab} textAnchor="middle" fontSize={11} fontWeight={600} fill={isCur ? 'var(--color-violet)' : 'var(--color-fg-2)'}>{lab}</text>}
                </>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** Convenience: staff straight from a sequence string. */
export function SeqStaff({ seq, ...rest }: { seq: string } & Omit<StaffProps, 'items'>) {
  const items = useMemo(() => parseSeq(seq), [seq])
  return <Staff items={items} {...rest} />
}

/** Rests drawn as simple shapes (no music font needed). */
function Rest({ b, cx, top, sp, ink }: { b: number; cx: number; top: number; sp: number; ink: string }) {
  if (b >= 4) return <rect x={cx - 6} y={top + sp} width={12} height={sp / 2} fill={ink} />
  if (b >= 2) return <rect x={cx - 6} y={top + 2 * sp - sp / 2} width={12} height={sp / 2} fill={ink} />
  if (b >= 1) return <path d={`M${cx - 3} ${top + sp} L${cx + 3} ${top + 2 * sp - 2} L${cx - 3} ${top + 2 * sp + 3} L${cx + 3} ${top + 3 * sp}`} fill="none" stroke={ink} strokeWidth={2.2} strokeLinejoin="round" />
  return (
    <g stroke={ink} strokeWidth={1.8} fill={ink}>
      <circle cx={cx - 2} cy={top + 1.6 * sp} r={2} />
      <path d={`M${cx + 3} ${top + 1.5 * sp} L${cx - 2} ${top + 3 * sp}`} fill="none" />
    </g>
  )
}
