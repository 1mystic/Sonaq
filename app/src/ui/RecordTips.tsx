import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { DoorClosed, Headphones, Mic, Wand2 } from 'lucide-react'
import { Button } from './controls'
import { DUR, EASE } from './motion'

export type RecordKind = 'sing' | 'speak' | 'cover'
export interface ConfirmRecordingOpts {
  kind?: RecordKind
}

interface RecordTipsCtx {
  /** Shows the headphones and mic tips. Resolves true on "Start recording", false on Cancel, Esc or backdrop. */
  confirmRecording: (opts?: ConfirmRecordingOpts) => Promise<boolean>
}
const Ctx = createContext<RecordTipsCtx | null>(null)

/** Wrap the app once, next to ToastProvider. */
export function RecordTipsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<RecordKind>('sing')
  // One pending request at a time: a second call while the dialog is open shares its answer.
  const pendingRef = useRef<Promise<boolean> | null>(null)
  const resolveRef = useRef<((v: boolean) => void) | null>(null)

  const confirmRecording = useCallback((opts?: ConfirmRecordingOpts) => {
    if (pendingRef.current) return pendingRef.current
    const p = new Promise<boolean>((resolve) => { resolveRef.current = resolve })
    pendingRef.current = p
    setKind(opts?.kind ?? 'sing')
    setOpen(true)
    return p
  }, [])

  const settle = useCallback((v: boolean) => {
    const resolve = resolveRef.current
    resolveRef.current = null
    pendingRef.current = null
    setOpen(false)
    resolve?.(v)
  }, [])

  const value = useMemo(() => ({ confirmRecording }), [confirmRecording])
  return (
    <Ctx.Provider value={value}>
      {children}
      <RecordTipsDialog open={open} kind={kind} onSettle={settle} />
    </Ctx.Provider>
  )
}

/** Returns { confirmRecording }. Outside a provider it never blocks (resolves true). */
export function useRecordTips(): RecordTipsCtx {
  const c = useContext(Ctx)
  return c ?? { confirmRecording: () => Promise.resolve(true) }
}

const TIPS = [
  { icon: Headphones, text: 'Wear headphones so the track does not leak into your mic.' },
  { icon: Mic, text: 'Use a headset or earbuds mic, held close and steady.' },
  { icon: DoorClosed, text: 'Find a quiet room, away from fans, TVs and traffic.' },
] as const

function RecordTipsDialog({ open, kind, onSettle }: { open: boolean; kind: RecordKind; onSettle: (v: boolean) => void }) {
  const titleId = useId()
  const settleRef = useRef(onSettle)
  settleRef.current = onSettle

  useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') settleRef.current(false) }
    window.addEventListener('keydown', onKey)
    // Lock page scroll behind the dialog, same as Sheet.
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      prevFocus?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (typeof document === 'undefined') return null
  // Portal to <body> so no transformed ancestor traps the fixed overlay (same reason as Sheet).
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[58] flex items-end justify-center md:items-center md:p-6">
          <motion.div
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DUR.fast, ease: EASE }}
            onClick={() => settleRef.current(false)}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="surface-1 relative max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-3 shadow-e3 md:max-w-[520px] md:rounded-2xl md:px-8 md:pb-8 md:pt-8"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: DUR.base, ease: EASE }}
          >
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-line-strong md:hidden" aria-hidden />

            <div className="flex items-center justify-center gap-3" aria-hidden>
              <span className="bg-accent text-on-accent inline-flex size-14 items-center justify-center rounded-full shadow-glow">
                <Headphones className="size-6" strokeWidth={1.75} />
              </span>
              <span className="surface-2 text-fg-2 inline-flex size-11 items-center justify-center rounded-full">
                <Mic className="size-5" strokeWidth={1.75} />
              </span>
            </div>

            <h2 id={titleId} className="text-section md:text-title mt-5 text-center font-semibold">
              Headphones on for the best take
            </h2>
            <p className="text-meta text-fg-2 mx-auto mt-2 max-w-[36ch] text-center">
              For the best experience, use headphones and a good mic.
            </p>

            <ul className="mt-6 flex flex-col gap-2">
              {TIPS.map(({ icon: I, text }) => (
                <li key={text} className="surface-2 flex items-start gap-3 rounded-lg p-3">
                  <I className="text-fg-2 mt-0.5 size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
                  <span className="text-body text-fg-2">{text}</span>
                </li>
              ))}
            </ul>

            {kind === 'cover' && (
              <p className="text-meta text-fg-2 mt-4 flex items-start gap-3 rounded-lg px-1">
                <Wand2 className="text-fg-3 mt-0.5 size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
                <span>Your cover is tuned from your mic only, so a clean take sounds best.</span>
              </p>
            )}

            <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
              <Button full autoFocus onClick={() => settleRef.current(true)}>
                Start recording
              </Button>
              <Button variant="surface" full onClick={() => settleRef.current(false)}>
                Cancel
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
