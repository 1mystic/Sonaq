import { cn } from './cn'

export interface LangBadgeProps {
  code: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE = {
  sm: 'size-6 rounded-md text-micro',
  md: 'size-14 rounded-md text-meta',
  lg: 'size-16 rounded-xl text-body',
} as const

/** Language code tile that replaces the emoji flag: uppercase code on a surface with an accent ring. */
export function LangBadge({ code, size = 'md', className }: LangBadgeProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'surface-2 inline-flex shrink-0 items-center justify-center font-mono font-semibold uppercase tracking-wide text-fg ring-1 ring-violet/35',
        SIZE[size],
        className,
      )}
    >
      {code}
    </span>
  )
}
