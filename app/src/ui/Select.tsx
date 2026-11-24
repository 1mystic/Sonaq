import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from './cn'
import { Sheet } from './overlay'

export interface SelectOption<T extends string | number> {
  value: T
  label: string
  description?: string
  icon?: ReactNode
  disabled?: boolean
}
export interface SelectProps<T extends string | number> {
  value: T
  onChange: (v: T) => void
  options: SelectOption<T>[]
  label?: string
  placeholder?: string
  size?: 'sm' | 'md'
  className?: string
  disabled?: boolean
  'aria-label'?: string
}

const MAX_H = 320
const GAP = 6
const MARGIN = 8
const SHEET_THRESHOLD = 8

interface Pos { left: number; width: number; top?: number; bottom?: number; maxH: number }

function useCoarse() {
  const [coarse, setCoarse] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches)
  useEffect(() => {
    const mq = window.matchMedia?.('(pointer: coarse)')
    if (!mq) return
    const on = () => setCoarse(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return coarse
}

export function Select<T extends string | number>({
  value, onChange, options, label, placeholder = 'Select', size = 'md', className, disabled, 'aria-label': ariaLabel,
}: SelectProps<T>) {
  const uid = useId()
  const listId = `${uid}-list`
  const labelId = `${uid}-label`
  const optId = (i: number) => `${uid}-opt-${i}`
  const reduce = useReducedMotion()
  const coarse = useCoarse()
  const asSheet = coarse && options.length > SHEET_THRESHOLD

  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<Pos | null>(null)
  const selectedIdx = options.findIndex((o) => o.value === value)
  const [active, setActive] = useState(-1)
  const typed = useRef({ buf: '', t: 0 })

  const firstEnabled = useCallback((from: number, dir: 1 | -1) => {
    for (let i = from; i >= 0 && i < options.length; i += dir) if (!options[i].disabled) return i
    return -1
  }, [options])

  const openMenu = () => {
    if (disabled) return
    setActive(selectedIdx >= 0 && !options[selectedIdx].disabled ? selectedIdx : firstEnabled(0, 1))
    setOpen(true)
  }
  const close = useCallback((refocus = false) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }, [])
  const commit = (i: number) => {
    const o = options[i]
    if (!o || o.disabled) return
    onChange(o.value)
    close(true)
  }

  const reposition = useCallback(() => {
    const t = triggerRef.current
    if (!t) return
    const r = t.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const width = Math.min(Math.max(r.width, 180), vw - MARGIN * 2)
    const left = Math.min(Math.max(MARGIN, r.left), vw - width - MARGIN)
    const below = vh - r.bottom - GAP - MARGIN
    const above = r.top - GAP - MARGIN
    const want = Math.min(MAX_H, (menuRef.current?.scrollHeight ?? MAX_H) )
    const flip = below < want && above > below
    setPos(flip
      ? { left, width, bottom: vh - r.top + GAP, maxH: Math.min(MAX_H, above) }
      : { left, width, top: r.bottom + GAP, maxH: Math.min(MAX_H, below) })
  }, [])

  useLayoutEffect(() => {
    if (open && !asSheet) reposition()
  }, [open, asSheet, reposition, options.length])

  useEffect(() => {
    if (!open || asSheet) return
    const on = () => reposition()
    window.addEventListener('resize', on)
    window.addEventListener('scroll', on, true)
    const down = (e: PointerEvent) => {
      const n = e.target as Node
      if (menuRef.current?.contains(n) || triggerRef.current?.contains(n)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', down)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('scroll', on, true)
      document.removeEventListener('pointerdown', down)
    }
  }, [open, asSheet, reposition])

  // keep the active option in view
  useEffect(() => {
    if (!open || active < 0) return
    document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active])

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (disabled) return
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openMenu() }
      return
    }
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActive((a) => { const n = firstEnabled(a + 1, 1); return n < 0 ? a : n }); break
      case 'ArrowUp': e.preventDefault(); setActive((a) => { const n = firstEnabled(a - 1, -1); return n < 0 ? a : n }); break
      case 'Home': e.preventDefault(); setActive(firstEnabled(0, 1)); break
      case 'End': e.preventDefault(); setActive(firstEnabled(options.length - 1, -1)); break
      case 'Enter': case ' ': e.preventDefault(); commit(active); break
      case 'Escape': e.preventDefault(); e.stopPropagation(); close(true); break
      case 'Tab': close(false); break
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const now = Date.now()
          const ty = typed.current
          ty.buf = now - ty.t > 600 ? e.key.toLowerCase() : ty.buf + e.key.toLowerCase()
          ty.t = now
          const start = ty.buf.length === 1 ? active + 1 : active
          const hit = [...options.keys()].map((k) => (k + start) % options.length)
            .find((k) => !options[k].disabled && options[k].label.toLowerCase().startsWith(ty.buf))
          if (hit !== undefined) setActive(hit)
        }
    }
  }

  const selected = selectedIdx >= 0 ? options[selectedIdx] : null
  const rows = useMemo(() => options.map((o, i) => {
    const isSel = i === selectedIdx
    return (
      <div
        key={String(o.value)}
        id={optId(i)}
        role="option"
        aria-selected={isSel}
        aria-disabled={o.disabled || undefined}
        onPointerEnter={() => !o.disabled && setActive(i)}
        onClick={() => commit(i)}
        className={cn(
          'flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-3 py-1.5 text-body text-fg transition-colors duration-150',
          i === active && 'bg-[var(--fill-tint)]',
          isSel && 'font-semibold',
          o.disabled && 'cursor-not-allowed opacity-40',
        )}
      >
        {o.icon && <span className="inline-flex shrink-0 text-fg-2 [&>svg]:size-4">{o.icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate">{o.label}</span>
          {o.description && <span className="block truncate text-meta font-normal text-fg-2">{o.description}</span>}
        </span>
        {isSel && <Check size={16} className="shrink-0 text-violet" aria-hidden />}
      </div>
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [options, selectedIdx, active])

  const dist = reduce ? 0 : 4
  const menu = (
    <AnimatePresence>
      {open && !asSheet && pos && (
        <motion.div
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-labelledby={label ? labelId : undefined}
          aria-label={!label ? ariaLabel : undefined}
          aria-activedescendant={active >= 0 ? optId(active) : undefined}
          initial={{ opacity: 0, y: pos.bottom != null ? dist : -dist }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
          style={{ position: 'fixed', left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH }}
          className="nav-glass z-[70] overflow-y-auto overscroll-contain rounded-lg p-1 shadow-e3 [scrollbar-width:thin]"
        >
          {rows}
        </motion.div>
      )}
    </AnimatePresence>
  )

  return (
    <div className={cn('block', className)}>
      {label && <span id={labelId} className="mb-1 block text-meta text-fg-2">{label}</span>}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={label ? labelId : undefined}
        aria-label={!label ? ariaLabel : undefined}
        aria-activedescendant={open && !asSheet && active >= 0 ? optId(active) : undefined}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKeyDown}
        className={cn(
          'field interactive flex w-full items-center gap-2 rounded-md px-3 text-left text-body text-fg',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet disabled:opacity-40',
          size === 'sm' ? 'h-9 text-meta' : 'h-11',
          open && 'border-violet',
        )}
      >
        {selected?.icon && <span className="inline-flex shrink-0 text-fg-2 [&>svg]:size-4">{selected.icon}</span>}
        <span className={cn('min-w-0 flex-1 truncate', !selected && 'text-fg-3')}>{selected ? selected.label : placeholder}</span>
        <ChevronDown size={16} aria-hidden className={cn('shrink-0 text-fg-2 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {typeof document !== 'undefined' && createPortal(menu, document.body)}
      {asSheet && (
        <Sheet open={open} onClose={() => close(true)} title={label ?? ariaLabel ?? placeholder}>
          <div id={listId} role="listbox" aria-label={label ?? ariaLabel ?? placeholder} className="max-h-[60vh] overflow-y-auto p-1 [scrollbar-width:thin]">
            {rows}
          </div>
        </Sheet>
      )}
    </div>
  )
}
