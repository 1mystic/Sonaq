import { forwardRef, useId } from 'react'
import { motion } from 'motion/react'
import type { ButtonHTMLAttributes, ReactNode, InputHTMLAttributes } from 'react'
import { Loader2, Search, Sparkles } from 'lucide-react'
import { cn } from './cn'

/* ---------------- IconButton ---------------- */
export type IconButtonVariant = 'ghost' | 'surface' | 'accent' | 'glass'
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: ReactNode
  'aria-label': string
  variant?: IconButtonVariant
  /** 48 (default), 44 or 32 (visual size; 32 keeps a 44px hit area). */
  size?: 48 | 44 | 32
}
const iconVariant: Record<IconButtonVariant, string> = {
  ghost: 'interactive bg-transparent text-fg',
  surface: 'interactive surface-2 text-fg',
  accent: 'interactive-accent bg-accent text-on-accent shadow-glow',
  glass: 'interactive glass text-fg',
}
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, variant = 'surface', size = 48, className, type = 'button', ...rest },
  ref,
) {
  const dims = size === 48 ? 'size-12 rounded-md' : size === 44 ? 'size-11 rounded-md' : 'size-8 rounded-sm'
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center disabled:opacity-40',
        dims,
        iconVariant[variant],
        size === 32 && 'after:absolute after:-inset-1.5 after:content-[""]',
        className,
      )}
      {...rest}
    >
      <span className="inline-flex [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{icon}</span>
    </button>
  )
})

/* ---------------- Button ---------------- */
export type ButtonVariant = 'accent' | 'white' | 'surface' | 'ghost'
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
  full?: boolean
}
const btnVariant: Record<ButtonVariant, string> = {
  accent: 'interactive-accent bg-accent text-on-accent shadow-glow',
  white: 'interactive bg-paper text-on-light shadow-e1',
  surface: 'interactive surface-2 text-fg',
  ghost: 'interactive bg-transparent text-fg',
}
const btnSize = { sm: 'h-9 px-4 text-meta', md: 'h-12 px-5 text-body', lg: 'h-14 px-6 text-body' }
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'accent', size = 'md', loading, icon, full, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold disabled:opacity-50 disabled:shadow-none',
        size === 'sm' && 'after:absolute after:-inset-y-1 after:inset-x-0 after:content-[""]',
        btnVariant[variant],
        btnSize[size],
        full && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : icon && <span className="inline-flex [&>svg]:size-[18px] [&>svg]:stroke-[1.75]">{icon}</span>}
      {children}
    </button>
  )
})

/* ---------------- Chip ---------------- */
export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  selected?: boolean
  icon?: ReactNode
}
export function Chip({ selected, icon, className, children, type = 'button', ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-meta font-medium after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[""]',
        selected ? 'interactive-accent bg-accent text-on-accent shadow-glow' : 'interactive surface-2 text-fg-2 hover:text-fg',
        className,
      )}
      {...rest}
    >
      {icon && <span className="inline-flex [&>svg]:size-4">{icon}</span>}
      {children}
    </button>
  )
}

/* ---------------- SegmentedControl ---------------- */
export interface SegmentedControlProps<T extends string> {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
  className?: string
  'aria-label'?: string
}
export function SegmentedControl<T extends string>({ options, value, onChange, className, ...rest }: SegmentedControlProps<T>) {
  const gid = useId()
  return (
    <div role="tablist" aria-label={rest['aria-label']} className={cn('field flex rounded-full p-1', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative h-10 min-w-11 flex-1 rounded-full px-4 text-meta font-semibold transition-colors duration-200 ease-out active:scale-[0.97]',
              active ? 'text-on-accent' : 'text-fg-2 hover:text-fg',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${gid}`}
                className="bg-accent absolute inset-0 rounded-full shadow-glow"
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                aria-hidden
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------------- Tabs (underline-less text tabs) ---------------- */
export interface TabsProps<T extends string> {
  tabs: { value: T; label: string; count?: number }[]
  value: T
  onChange: (v: T) => void
  className?: string
}
export function Tabs<T extends string>({ tabs, value, onChange, className }: TabsProps<T>) {
  const gid = useId()
  return (
    <div role="tablist" className={cn('flex gap-6 border-b border-line', className)}>
      {tabs.map((t) => {
        const active = t.value === value
        return (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={cn('relative h-11 text-body font-semibold transition-colors duration-200 ease-out', active ? 'text-fg' : 'text-fg-3 hover:text-fg-2')}
          >
            {t.label}
            {t.count != null && <span className="ml-1.5 font-mono text-micro text-fg-3">{t.count}</span>}
            {active && (
              <motion.span
                layoutId={`tab-${gid}`}
                className="bg-accent absolute inset-x-0 -bottom-px h-0.5 rounded-full"
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ---------------- SearchBar ---------------- */
export interface SearchBarProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string
  onChange: (v: string) => void
  /** Label for the gradient pill on the right; pass null to hide. Default "Coach". */
  pillLabel?: string | null
  onPillClick?: () => void
}
export function SearchBar({ value, onChange, pillLabel = 'Coach', onPillClick, className, placeholder = 'Search', ...rest }: SearchBarProps) {
  const id = useId()
  return (
    <div className={cn('field flex h-14 items-center gap-3 rounded-full pl-5 pr-2', className)}>
      <Search className="size-5 shrink-0 text-fg-3" strokeWidth={1.75} aria-hidden />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={rest['aria-label'] ?? placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-body text-fg placeholder:text-fg-3 focus:outline-none"
        {...rest}
      />
      {pillLabel && (
        <button
          type="button"
          onClick={onPillClick}
          className="interactive-accent inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-meta font-semibold text-on-accent shadow-glow"
        >
          <Sparkles className="size-4" aria-hidden />
          {pillLabel}
        </button>
      )}
    </div>
  )
}
