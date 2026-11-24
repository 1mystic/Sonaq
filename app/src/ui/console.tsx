import { useRef } from 'react'
import type { HTMLAttributes, KeyboardEvent, PointerEvent, ReactNode, WheelEvent } from 'react'
import { cn } from './cn'

/* ---------------- ConsolePanel ---------------- */
export function ConsolePanel({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('console-grain relative rounded-2xl border border-white/10 p-5 text-white shadow-e3', className)} {...rest}>
      {children}
    </div>
  )
}

/* ---------------- Knob ---------------- */
export interface KnobProps {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  label?: string
  /** Text shown under label, e.g. "120 BPM" */
  valueText?: string
  /** Visual size in px (default 128) */
  size?: 96 | 128 | 160
  className?: string
}
const SWEEP = 270 // degrees of travel, -135..+135
export function Knob({ value, onChange, min = 0, max = 100, step = 1, label, valueText, size = 128, className }: KnobProps) {
  const drag = useRef<{ y: number; x: number; v: number } | null>(null)
  const clamp = (v: number) => {
    const s = Math.round((v - min) / step) * step + min
    return Math.max(min, Math.min(max, Number(s.toFixed(6))))
  }
  const frac = (value - min) / (max - min || 1)
  const angle = -SWEEP / 2 + Math.max(0, Math.min(1, frac)) * SWEEP

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, x: e.clientX, v: value }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    // vertical drag (up = increase) plus horizontal (right = increase); 200px = full range
    const delta = (d.y - e.clientY + (e.clientX - d.x)) / 200
    const next = clamp(d.v + delta * (max - min))
    if (next !== value) onChange(next)
  }
  const onUp = () => { drag.current = null }
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    onChange(clamp(value + (e.deltaY < 0 ? step : -step)))
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const big = Math.max(step, (max - min) / 10)
    const map: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: big, PageDown: -big }
    if (e.key in map) { e.preventDefault(); onChange(clamp(value + map[e.key])) }
    else if (e.key === 'Home') { e.preventDefault(); onChange(min) }
    else if (e.key === 'End') { e.preventDefault(); onChange(max) }
  }
  const ticks = Array.from({ length: 11 }, (_, i) => -SWEEP / 2 + (i / 10) * SWEEP)
  const pad = 16
  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div className="relative touch-none select-none" style={{ width: size + pad * 2, height: size + pad * 2 }}>
        {ticks.map((a, i) => (
          <span
            key={i}
            className={cn('absolute left-1/2 top-0 h-2 w-0.5 -translate-x-1/2 rounded-full', i / 10 <= frac + 0.001 ? 'bg-led-amber' : 'bg-white/20')}
            style={{ transform: `translateX(-50%) rotate(${a}deg)`, transformOrigin: `50% ${(size + pad * 2) / 2}px` }}
            aria-hidden
          />
        ))}
        <div
          role="slider"
          tabIndex={0}
          aria-label={label ?? 'Knob'}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={valueText}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={onWheel}
          onKeyDown={onKey}
          className="console-grain absolute rounded-full shadow-knob active:cursor-grabbing"
          style={{ inset: pad, cursor: 'grab' }}
        >
          <div className="absolute inset-3 rounded-full bg-black/25 shadow-console-inset" aria-hidden />
          <div className="absolute inset-4 rounded-full console-grain shadow-knob" aria-hidden />
          <div className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }} aria-hidden>
            <span className="absolute left-1/2 top-6 size-2.5 -translate-x-1/2 rounded-full bg-led-amber" style={{ boxShadow: '0 0 8px var(--color-led-amber)' }} />
          </div>
        </div>
      </div>
      {label && <span className="text-micro uppercase text-white/60">{label}</span>}
    </div>
  )
}

/* ---------------- LCD ---------------- */
export interface LCDProps {
  value: ReactNode
  caption?: string
  subs?: ReactNode[]
  className?: string
}
export function LCD({ value, caption, subs, className }: LCDProps) {
  return (
    <div className={cn('bg-lcd text-lcd-ink relative overflow-hidden rounded-md p-4 shadow-console-inset', className)}>
      <div className="pointer-events-none absolute inset-0 bg-linear-to-br from-white/25 to-transparent" aria-hidden />
      <div className="relative">
        {caption && <p className="text-micro uppercase opacity-70">{caption}</p>}
        <p className="my-1 text-center font-mono text-display font-bold tabular-nums tracking-widest" style={{ fontSize: 48, lineHeight: '52px' }}>
          {value}
        </p>
        {subs && subs.length > 0 && (
          <div className="flex items-center justify-between gap-2 font-mono text-micro uppercase opacity-70">
            {subs.map((s, i) => <span key={i}>{s}</span>)}
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------------- LedReadout ---------------- */
export function LedReadout({ value, unit, className }: { value: ReactNode; unit?: string; className?: string }) {
  return (
    <div className={cn('inline-flex items-baseline gap-1.5 rounded-md bg-black/70 px-4 py-2 shadow-console-inset', className)}>
      <span className="font-mono text-title font-bold tabular-nums text-led-amber" style={{ textShadow: '0 0 10px var(--color-led-amber)' }}>
        {value}
      </span>
      {unit && <span className="text-micro uppercase text-led-amber/70">{unit}</span>}
    </div>
  )
}

/* ---------------- Led ---------------- */
export function Led({ color = 'green', on = true, label, className }: { color?: 'green' | 'amber'; on?: boolean; label?: string; className?: string }) {
  const c = color === 'green' ? 'var(--color-led-green)' : 'var(--color-led-amber)'
  return (
    <span
      role="img"
      aria-label={label ? `${label}: ${on ? 'on' : 'off'}` : on ? 'on' : 'off'}
      className={cn('inline-block size-2.5 rounded-full', className)}
      style={{ background: on ? c : 'rgb(0 0 0 / 0.55)', boxShadow: on ? `0 0 10px ${c}, inset 0 1px 1px rgb(255 255 255 / 0.4)` : 'inset 3px 3px 8px rgb(0 0 0 / 0.55), inset -2px -2px 6px rgb(255 255 255 / 0.05)' }}
    />
  )
}

/* ---------------- ToggleSwitch ---------------- */
export function ToggleSwitch({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative inline-flex h-11 w-16 items-center', className)}
    >
      <span className="absolute inset-x-0 top-1/2 h-8 -translate-y-1/2 rounded-full bg-black/40 shadow-console-inset" />
      <span
        className={cn('console-grain absolute top-1/2 size-6 -translate-y-1/2 rounded-full shadow-knob transition-all duration-200 ease-out', checked ? 'left-[34px]' : 'left-1.5')}
      >
        <span className="absolute inset-2 rounded-full" style={{ background: checked ? 'var(--color-led-green)' : 'rgb(0 0 0 / 0.4)', boxShadow: checked ? '0 0 8px var(--color-led-green)' : undefined }} />
      </span>
    </button>
  )
}

/* ---------------- ConsoleButton ---------------- */
export interface ConsoleButtonProps extends Omit<HTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: ReactNode
  label: string
  active?: boolean
  disabled?: boolean
  onClick?: () => void
}
export function ConsoleButton({ icon, label, active, className, disabled, onClick, ...rest }: ConsoleButtonProps) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={active} className={cn('group flex w-16 flex-col items-center gap-2 disabled:opacity-40', className)} {...rest}>
      <span
        className={cn(
          'console-grain console-glow inline-flex size-14 items-center justify-center rounded-full [&>svg]:size-[22px] [&>svg]:stroke-[1.75]',
          active ? 'shadow-console-inset text-led-amber' : 'shadow-knob text-white active:shadow-console-inset',
        )}
      >
        {icon}
      </span>
      <span className="text-micro uppercase text-white/60">{label}</span>
    </button>
  )
}
