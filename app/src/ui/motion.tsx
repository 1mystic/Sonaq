/* Motion primitives: the ONE entrance system for the app (see DESIGN.md §7).
   Reveal: fade + 12px rise on mount/scroll-into-view. Stagger: reveals children in sequence.
   API is a contract used by screens; ui-polish may refine visuals but keep props. */
import { Children, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { cn } from './cn'

/** Shared easing tokens, same curves as --ease-out / --ease-spring in index.css. */
export const EASE = [0.22, 1, 0.36, 1] as const
export const DUR = { fast: 0.2, base: 0.32, enter: 0.42 } as const

export interface RevealProps { children: ReactNode; delay?: number; y?: number; className?: string; once?: boolean }
export function Reveal({ children, delay = 0, y = 12, className, once = true }: RevealProps) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 0.15 }}
      transition={{ duration: DUR.enter, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  )
}

export interface StaggerProps { children: ReactNode; step?: number; delay?: number; className?: string; itemClassName?: string }
export function Stagger({ children, step = 0.05, delay = 0, className, itemClassName }: StaggerProps) {
  return (
    <div className={className}>
      {Children.toArray(children).map((c, i) => (
        <Reveal key={i} delay={delay + Math.min(i, 10) * step} className={cn('min-w-0', itemClassName)}>{c}</Reveal>
      ))}
    </div>
  )
}

/** Route transition wrapper: fade + 8px rise. Key it by pathname: <PageTransition key={location.pathname}>. */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: DUR.base, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}
