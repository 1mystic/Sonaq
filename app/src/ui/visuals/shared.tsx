import type { ReactNode } from 'react'

/** Accent gradient def referencing token CSS variables. */
export function AccentDefs({ id, vertical }: { id: string; vertical?: boolean }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2={vertical ? '0' : '1'} y2={vertical ? '1' : '1'}>
      <stop offset="0" stopColor="var(--color-ember)" />
      <stop offset="0.52" stopColor="var(--color-flare)" />
      <stop offset="1" stopColor="var(--color-violet)" />
    </linearGradient>
  )
}

export function VisualFrame({ children, caption, className }: { children: ReactNode; caption?: ReactNode; className?: string }) {
  return (
    <figure className={`surface-1 rounded-xl p-4 ${className ?? ''}`}>
      {children}
      {caption && <figcaption className="mt-3 text-center text-meta text-fg-2">{caption}</figcaption>}
    </figure>
  )
}
