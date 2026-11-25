import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import { cn } from './cn'
import { DUR, EASE } from './motion'

/* ---------------- Sheet ---------------- */
export interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children?: ReactNode
  className?: string
}
export function Sheet({ open, onClose, title, children, className }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null)
  // Keep the latest onClose without re-running the effect: callers pass inline functions,
  // and re-running would steal focus from inputs inside the sheet on every keystroke.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    // Focus the panel once on open, unless something inside already has focus.
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    // Lock page scroll behind the sheet.
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [open])
  if (typeof document === 'undefined') return null
  // Portal to <body>: an ancestor with transform, filter or backdrop-filter (Reveal motion, glass cards)
  // would otherwise trap the fixed overlay and its z-index, letting page content paint over the sheet.
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center">
          <motion.div
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DUR.fast, ease: EASE }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className={cn('surface-1 relative max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl px-5 pb-8 pt-3 shadow-e3 focus:outline-none', className)}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: DUR.base, ease: EASE }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => info.offset.y > 100 && onClose()}
          >
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-line-strong" aria-hidden />
            {title && <h2 className="mb-4 text-section font-semibold">{title}</h2>}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ---------------- Toast ---------------- */
export type ToastTone = 'info' | 'ok' | 'warn'
interface ToastItem { id: number; message: string; tone: ToastTone }
interface ToastCtx { toast: (message: string, tone?: ToastTone) => void; items: ToastItem[]; dismiss: (id: number) => void }
const Ctx = createContext<ToastCtx | null>(null)

/** Wrap the app once: <ToastProvider>…<Toaster /></ToastProvider> */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const dismiss = useCallback((id: number) => setItems((s) => s.filter((t) => t.id !== id)), [])
  const toast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.random()
    setItems((s) => [...s.slice(-2), { id, message, tone }])
    setTimeout(() => dismiss(id), 3200)
  }, [dismiss])
  const value = useMemo(() => ({ toast, items, dismiss }), [toast, items, dismiss])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Returns { toast(message, tone?) }. Falls back to a no-op outside a provider. */
export function useToast() {
  const c = useContext(Ctx)
  return { toast: c?.toast ?? (() => {}) }
}

const toneIcon = { info: Info, ok: CheckCircle2, warn: TriangleAlert }
const toneColor = { info: 'text-fg-2', ok: 'text-ok', warn: 'text-near' }
export function Toaster() {
  const c = useContext(Ctx)
  if (!c) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-5 safe-top" aria-live="polite">
      <AnimatePresence>
        {c.items.map((t) => {
          const I = toneIcon[t.tone]
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: DUR.fast, ease: EASE }}
              className="glass pointer-events-auto flex max-w-[440px] items-center gap-3 rounded-full py-3 pl-4 pr-5 text-meta font-medium shadow-e2"
              role="status"
              onClick={() => c.dismiss(t.id)}
            >
              <I className={cn('size-[18px] shrink-0', toneColor[t.tone])} aria-hidden />
              {t.message}
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
