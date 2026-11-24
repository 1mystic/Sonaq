import { useId } from 'react'
import type { HTMLAttributes, ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { ArrowLeft, Bell, Star } from 'lucide-react'
import { cn } from './cn'
import { IconButton } from './controls'

/* ---------------- Screen ---------------- */
export function Screen({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className="bg-app min-h-dvh">
      <div className={cn('safe-top mx-auto min-h-dvh w-full max-w-[480px] px-5 pb-28', className)} {...rest}>
        {children}
      </div>
    </div>
  )
}

/* ---------------- Avatar ---------------- */
export interface AvatarProps { name?: string; src?: string; size?: 32 | 40 | 48 | 64; className?: string }
export function Avatar({ name = '', src, size = 48, className }: AvatarProps) {
  const initials = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
  const dim = { 32: 'size-8 text-micro', 40: 'size-10 text-meta', 48: 'size-12 text-body', 64: 'size-16 text-section' }[size]
  return src ? (
    <img src={src} alt={name} className={cn('shrink-0 rounded-full object-cover ring-1 ring-white/15', dim, className)} />
  ) : (
    <span
      role="img"
      aria-label={name || 'Avatar'}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-accent font-bold text-white ring-1 ring-white/15', dim, className)}
    >
      {initials}
    </span>
  )
}

/* ---------------- Badge / count badge ---------------- */
export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> { tone?: 'neutral' | 'accent' | 'ok' | 'near' | 'off' }
const badgeTone = {
  neutral: 'surface-2 text-fg-2',
  accent: 'bg-accent text-white',
  ok: 'bg-ok/15 text-ok',
  near: 'bg-near/15 text-near',
  off: 'bg-off/15 text-off',
}
export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  return <span className={cn('inline-flex h-5 items-center rounded-xs px-2 text-micro', badgeTone[tone], className)} {...rest} />
}

/* ---------------- Tag (register zones) ---------------- */
export type Zone = 'chest' | 'mix' | 'head' | 'whistle'
const zoneBg: Record<Zone, string> = { chest: 'bg-zone-chest', mix: 'bg-zone-mix', head: 'bg-zone-head', whistle: 'bg-zone-whistle' }
const zoneText: Record<Zone, string> = { chest: 'text-zone-chest', mix: 'text-zone-mix', head: 'text-zone-head', whistle: 'text-zone-whistle' }
export function Tag({ zone, children, className }: { zone: Zone; children?: ReactNode; className?: string }) {
  return (
    <span className={cn('surface-2 inline-flex h-5 items-center gap-1.5 rounded-xs px-2 text-micro', zoneText[zone], className)}>
      <span className={cn('size-1.5 rounded-full', zoneBg[zone])} aria-hidden />
      {children ?? zone[0].toUpperCase() + zone.slice(1)}
    </span>
  )
}

/* ---------------- TopBar ---------------- */
export type TopBarProps =
  | { variant?: 'title'; title: string; onBack?: () => void; action?: ReactNode; className?: string }
  | { variant: 'greeting'; name: string; greeting?: string; avatarSrc?: string; notifications?: number; onBell?: () => void; className?: string }
export function TopBar(props: TopBarProps) {
  if (props.variant === 'greeting') {
    const { name, greeting = 'Good to see you,', avatarSrc, notifications = 0, onBell, className } = props
    return (
      <header className={cn('flex h-14 items-center gap-3', className)}>
        <Avatar name={name} src={avatarSrc} size={48} />
        <div className="min-w-0 flex-1">
          <p className="text-meta text-fg-2">{greeting}</p>
          <p className="truncate text-body font-semibold">{name}</p>
        </div>
        <div className="relative">
          <IconButton icon={<Bell />} aria-label={notifications ? `Notifications, ${notifications} new` : 'Notifications'} onClick={onBell} />
          {notifications > 0 && (
            <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 font-mono text-micro text-white shadow-glow">
              {notifications > 9 ? '9+' : notifications}
            </span>
          )}
        </div>
      </header>
    )
  }
  const { title, onBack, action, className } = props
  return (
    <header className={cn('grid h-14 grid-cols-[48px_1fr_48px] items-center gap-2', className)}>
      {onBack ? <IconButton icon={<ArrowLeft />} aria-label="Back" onClick={onBack} /> : <span />}
      <h1 className="truncate text-center text-section font-semibold">{title}</h1>
      <div className="flex justify-end">{action}</div>
    </header>
  )
}

/* ---------------- SectionHeader ---------------- */
export function SectionHeader({ title, onSeeAll, seeAllLabel = 'See all', className }: { title: string; onSeeAll?: () => void; seeAllLabel?: string; className?: string }) {
  return (
    <div className={cn('mb-4 flex items-center justify-between', className)}>
      <h2 className="text-section font-semibold">{title}</h2>
      {onSeeAll && (
        <button type="button" onClick={onSeeAll} className="-mr-2 h-11 px-2 text-meta text-fg-2">
          {seeAllLabel}
        </button>
      )}
    </div>
  )
}

/* ---------------- Card ---------------- */
export interface CardProps extends HTMLAttributes<HTMLDivElement> { variant?: 'default' | 'glow' | 'hero'; padded?: boolean }
export function Card({ variant = 'default', padded = true, className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'surface-1 relative overflow-hidden rounded-xl',
        variant === 'hero' && 'rounded-2xl shadow-e2',
        padded && (variant === 'hero' ? 'p-5' : 'p-4'),
        className,
      )}
      {...rest}
    >
      {variant !== 'default' && <div className="bg-accent-soft pointer-events-none absolute inset-0 opacity-80" aria-hidden />}
      <div className="relative">{children}</div>
    </div>
  )
}

/* ---------------- StatTile ---------------- */
export function StatTile({ value, label, icon, className }: { value: ReactNode; label: string; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('surface-2 flex flex-col items-center rounded-lg p-4 text-center', className)}>
      {icon && <span className="mb-1 inline-flex text-fg-2 [&>svg]:size-5">{icon}</span>}
      <span className="font-mono text-title font-bold tabular-nums">{value}</span>
      <span className="text-meta text-fg-2">{label}</span>
    </div>
  )
}

/* ---------------- ProgressBar ---------------- */
export function ProgressBar({ value, thumb, className, label }: { value: number; thumb?: boolean; className?: string; label?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn('relative h-2 w-full rounded-full bg-ink-700', className)}
    >
      <div className="bg-accent h-full rounded-full" style={{ width: `${pct}%` }} />
      {thumb && (
        <span
          className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-glow"
          style={{ left: `${pct}%` }}
          aria-hidden
        />
      )}
    </div>
  )
}

/* ---------------- ProgressRing ---------------- */
export interface ProgressRingProps { value: number; size?: number; stroke?: number; children?: ReactNode; className?: string; label?: string }
export function ProgressRing({ value, size = 64, stroke = 6, children, className, label }: ProgressRingProps) {
  const id = useId().replace(/:/g, '')
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-ember)" />
            <stop offset="0.52" stopColor="var(--color-flare)" />
            <stop offset="1" stopColor="var(--color-violet)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-ink-700)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  )
}

/* ---------------- Stars (0-3) ---------------- */
export function Stars({ value, max = 3, size = 20, className }: { value: number; max?: number; size?: number; className?: string }) {
  return (
    <span role="img" aria-label={`${value} of ${max} stars`} className={cn('inline-flex gap-1', className)}>
      {Array.from({ length: max }, (_, i) => (
        <Star
          key={i}
          width={size}
          height={size}
          strokeWidth={1.75}
          className={i < value ? 'fill-near text-near' : 'text-fg-3'}
          aria-hidden
        />
      ))}
    </span>
  )
}

/* ---------------- Carousel ---------------- */
export function Carousel({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 [&>*]:snap-start', className)}
      {...rest}
    >
      {children}
    </div>
  )
}

/* ---------------- EmptyState ---------------- */
export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center px-5 py-8 text-center', className)}>
      {icon && <span className="surface-2 mb-4 inline-flex size-16 items-center justify-center rounded-xl text-fg-2 [&>svg]:size-7">{icon}</span>}
      <h3 className="text-section font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-[280px] text-meta text-fg-2">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/* ---------------- BottomNav ---------------- */
export interface NavItem { to: string; icon: ReactNode; label: string; end?: boolean }
export function BottomNav({ items, className }: { items: NavItem[]; className?: string }) {
  return (
    <nav
      aria-label="Primary"
      className={cn('pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-5', className)}
      style={{ paddingBottom: 'calc(max(env(safe-area-inset-bottom), 0px) + 12px)' }}
    >
      <ul className="glass pointer-events-auto flex items-center gap-1 rounded-full p-1.5 shadow-e2">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              end={it.end ?? it.to === '/'}
              aria-label={it.label}
              className={({ isActive }) =>
                cn(
                  'inline-flex size-14 items-center justify-center rounded-full transition duration-200 ease-out active:scale-[0.95] [&>svg]:size-[22px] [&>svg]:stroke-[1.75]',
                  isActive ? 'bg-accent text-white shadow-glow' : 'text-fg-2',
                )
              }
            >
              {it.icon}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
