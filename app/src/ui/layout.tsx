import { useId } from 'react'
import { motion } from 'motion/react'
import type { HTMLAttributes, ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Star } from 'lucide-react'
import { cn } from './cn'
import { IconButton } from './controls'
import { hasInAppHistory, parentOf } from './backNav'

/* ---------------- Screen ---------------- */
/**
 * Responsive page container.
 * - width="app"   (default): phone column → 720px tablet → 1120px desktop content area (screens add their own lg: grids)
 * - width="focus": reading/flow column (lesson, exercise, onboarding): 480 → 680px
 * On lg+ the AppShell adds the sidebar offset; bottom padding shrinks because the bottom nav is hidden.
 */
export interface ScreenProps extends HTMLAttributes<HTMLDivElement> { width?: 'app' | 'focus' }
export function Screen({ className, children, width = 'app', ...rest }: ScreenProps) {
  return (
    <div className="min-h-dvh">
      <div
        className={cn(
          'safe-top mx-auto min-h-dvh w-full px-5 pb-28 md:px-8 lg:px-10 lg:pt-8 lg:pb-16',
          width === 'app' ? 'max-w-[480px] md:max-w-[760px] lg:max-w-[1120px] 2xl:max-w-[1360px]' : 'max-w-[480px] md:max-w-[680px] xl:max-w-[760px]',
          className,
        )}
        {...rest}
      >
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
    <img src={src} alt={name} className={cn('shrink-0 rounded-full object-cover ring-1 ring-line-strong', dim, className)} />
  ) : (
    <span
      role="img"
      aria-label={name || 'Avatar'}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-accent font-bold text-on-accent ring-1 ring-line-strong', dim, className)}
    >
      {initials}
    </span>
  )
}

/* ---------------- Badge / count badge ---------------- */
export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> { tone?: 'neutral' | 'accent' | 'ok' | 'near' | 'off' }
const badgeTone = {
  neutral: 'surface-2 text-fg-2',
  accent: 'bg-accent text-on-accent',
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

/* ---------------- BackButton ---------------- */
/** The one back arrow. Pops in-app history when there is some, otherwise goes to the route's logical parent (or `to`). */
export function BackButton({ to, onClick, className }: { to?: string; onClick?: () => void; className?: string }) {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const go = () => {
    if (onClick) return onClick()
    if (hasInAppHistory()) return nav(-1)
    nav(to ?? parentOf(pathname), { replace: true })
  }
  return <IconButton icon={<ArrowLeft size={20} strokeWidth={1.75} />} aria-label="Back" size={44} variant="surface" onClick={go} className={cn('shrink-0', className)} />
}

/* ---------------- TopBar ---------------- */
export interface TopBarProps { title: string; /** Show the back arrow (default true). */ back?: boolean; onBack?: () => void; backTo?: string; action?: ReactNode; /** Optional pills/meta rendered under the title, aligned to the title column. */ meta?: ReactNode; /** Optional description under the title, aligned to the title column (not under the back button). */ subtitle?: ReactNode; className?: string }
export function TopBar({ title, back = true, onBack, backTo, action, meta, subtitle, className }: TopBarProps) {
  if (meta || subtitle) {
    // Grid so the description and pills can run under the action button too: on phones a subtitle
    // squeezed into the title column (beside the action) wrapped into a tall, narrow strip.
    const c1 = back ? 'col-start-2' : 'col-start-1'
    return (
      <header className={cn('grid items-start gap-x-3 py-2', back ? 'grid-cols-[auto_minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,1fr)_auto]', className)}>
        {back && <div className="col-start-1 row-start-1"><BackButton to={backTo} onClick={onBack} /></div>}
        <h1 className={cn('row-start-1 min-w-0 pt-0.5 line-clamp-2 text-section font-semibold leading-snug lg:text-title', c1)}>{title}</h1>
        {action && <div className="col-end-[-1] row-start-1 flex shrink-0 justify-end">{action}</div>}
        {subtitle && <div className={cn('row-start-2 mt-1 max-w-[72ch] text-meta text-fg-2 lg:text-body', c1, 'col-end-[-1]')}>{subtitle}</div>}
        {meta && <div className={cn('mt-2 flex flex-wrap items-center gap-2', c1, 'col-end-[-1]', subtitle ? 'row-start-3' : 'row-start-2')}>{meta}</div>}
      </header>
    )
  }
  return (
    <header className={cn('flex h-14 items-center gap-3 lg:h-16', className)}>
      {back && <BackButton to={backTo} onClick={onBack} />}
      <h1 className="min-w-0 flex-1 truncate text-section font-semibold lg:text-title">{title}</h1>
      {action && <div className="flex shrink-0 justify-end">{action}</div>}
    </header>
  )
}

/** The one header every screen uses: back arrow, title, optional one-line subtitle, optional action. */
export function PageHeader({ title, subtitle, back, onBack, backTo, action, className }: { title: string; subtitle?: string; back?: boolean; onBack?: () => void; backTo?: string; action?: ReactNode; className?: string }) {
  return (
    <>
      <TopBar title={title} subtitle={subtitle} back={back} onBack={onBack} backTo={backTo} action={action} className={cn(subtitle && 'mb-2', className)} />
    </>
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
export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'glow' | 'hero'
  padded?: boolean
  /** Hover colour fill + 1px lift + press scale. Pair with onClick / role="button" for a11y. */
  interactive?: boolean
}
export function Card({ variant = 'default', padded = true, interactive, className, children, ...rest }: CardProps) {
  const clickable = interactive && !!rest.onClick
  return (
    <div
      {...(clickable && rest.role == null ? { role: 'button', tabIndex: 0, onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click() } } } : {})}
      className={cn(
        'surface-1 relative isolate rounded-xl',
        variant === 'hero' && 'rounded-2xl shadow-e2',
        padded && (variant === 'hero' ? 'p-5' : 'p-4'),
        interactive && 'interactive lift cursor-pointer',
        className,
      )}
      {...rest}
    >
      {/* Glow sits behind content (isolate + -z-1), so children render directly and the
          Card's own flex/grid className applies to them. */}
      {variant !== 'default' && <div className="bg-accent-soft pointer-events-none absolute inset-0 -z-[1] rounded-[inherit] opacity-80" aria-hidden />}
      {children}
    </div>
  )
}

/* ---------------- StatTile ---------------- */
export function StatTile({ value, label, icon, className, onClick }: { value: ReactNode; label: string; icon?: ReactNode; className?: string; onClick?: () => void }) {
  const body = (
    <>
      {icon && <span className="mb-1 inline-flex text-fg-2 [&>svg]:size-5">{icon}</span>}
      <span className="font-mono text-title font-bold tabular-nums">{value}</span>
      <span className="text-meta text-fg-2">{label}</span>
    </>
  )
  const base = 'surface-2 flex flex-col items-center rounded-lg p-4 text-center'
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(base, 'interactive lift w-full', className)}>{body}</button>
  ) : (
    <div className={cn(base, className)}>{body}</div>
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
      className={cn('relative h-2 w-full rounded-full bg-ink-700 shadow-inset', className)}
    >
      <div className="bg-accent h-full rounded-full" style={{ width: `${pct}%` }} />
      {thumb && (
        <span
          className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-paper shadow-glow"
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
export interface NavItem { to: string; icon: ReactNode; label: string; end?: boolean; /** extra path prefixes that also mark this item active */ match?: string[] }
const matches = (it: NavItem, pathname: string) => !!it.match?.some((p) => pathname === p || pathname.startsWith(p + '/'))
export function BottomNav({ items, className, trailing }: { items: NavItem[]; className?: string; /** extra control after the items (e.g. theme toggle) */ trailing?: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Primary"
      className={cn('pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-5 lg:hidden', className)}
      style={{ paddingBottom: 'calc(max(env(safe-area-inset-bottom), 0px) + 12px)' }}
    >
      <ul className="nav-glass pointer-events-auto flex items-center gap-1 rounded-full p-1.5 shadow-e3">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              end={it.end ?? it.to === '/'}
              aria-label={it.label}
              className={({ isActive }) =>
                cn(
                  'interactive inline-flex size-14 items-center justify-center rounded-full [&>svg]:size-[22px] [&>svg]:stroke-[1.75]',
                  isActive || matches(it, pathname) ? 'text-on-accent' : 'text-fg-2 hover:text-fg',
                )
              }
            >
              {({ isActive: a }) => { const isActive = a || matches(it, pathname); return (
                <>
                  {isActive && <motion.span layoutId="bottomnav-pill" className="bg-accent absolute inset-0 -z-[1] rounded-full shadow-glow" transition={{ type: 'spring', stiffness: 420, damping: 36 }} aria-hidden />}
                  {it.icon}
                </>
              )}}
            </NavLink>
          </li>
        ))}
        {trailing && (
          <>
            <li aria-hidden className="bg-line-strong mx-1 h-6 w-px" />
            <li>{trailing}</li>
          </>
        )}
      </ul>
    </nav>
  )
}

/* ---------------- Sidebar (desktop web-app navigation, lg+) ---------------- */
export interface SidebarProps {
  primary: NavItem[]
  secondary?: NavItem[]
  secondaryLabel?: string
  brand?: ReactNode
  footer?: ReactNode
  className?: string
}
export function Sidebar({ primary, secondary, secondaryLabel = 'Explore', brand, footer, className }: SidebarProps) {
  const { pathname } = useLocation()
  const link = (it: NavItem) => (
    <li key={it.to}>
      <NavLink
        to={it.to}
        end={it.end ?? it.to === '/'}
        className={({ isActive }) =>
          cn(
            'interactive text-body flex h-11 items-center gap-3 rounded-md border border-transparent px-3 font-medium [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:stroke-[1.75]',
            isActive || matches(it, pathname) ? 'text-on-accent' : 'text-fg-2 hover:text-fg',
          )
        }
      >
        {({ isActive: a }) => { const isActive = a || matches(it, pathname); return (
          <>
            {isActive && <motion.span layoutId="sidebar-pill" className="bg-accent absolute inset-0 -z-[1] rounded-md shadow-glow" transition={{ type: 'spring', stiffness: 420, damping: 36 }} aria-hidden />}
            {it.icon}
            <span className="truncate">{it.label}</span>
          </>
        )}}
      </NavLink>
    </li>
  )
  return (
    <aside
      aria-label="Primary"
      className={cn(
        'border-line bg-ink-900/70 shadow-e1 fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r px-4 py-6 backdrop-blur-xl lg:flex',
        className,
      )}
    >
      {brand && <div className="mb-8 px-3">{brand}</div>}
      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto">
        <ul className="flex flex-col gap-1">{primary.map(link)}</ul>
        {secondary && secondary.length > 0 && (
          <div>
            <p className="text-micro text-fg-3 mb-2 px-3 uppercase">{secondaryLabel}</p>
            <ul className="flex flex-col gap-1">{secondary.map(link)}</ul>
          </div>
        )}
      </nav>
      {footer && <div className="mt-6">{footer}</div>}
    </aside>
  )
}

/* ---------------- Layout helpers (desktop) ---------------- */
const COLS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4', 5: 'grid-cols-5', 6: 'grid-cols-6' }
const MD: Record<number, string> = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4', 5: 'md:grid-cols-5', 6: 'md:grid-cols-6' }
const LG: Record<number, string> = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6' }
const XL: Record<number, string> = { 1: 'xl:grid-cols-1', 2: 'xl:grid-cols-2', 3: 'xl:grid-cols-3', 4: 'xl:grid-cols-4', 5: 'xl:grid-cols-5', 6: 'xl:grid-cols-6' }
export interface ResponsiveGridProps extends HTMLAttributes<HTMLDivElement> {
  /** Columns below md (default 1). */
  base?: 1 | 2 | 3
  md?: 1 | 2 | 3 | 4
  lg?: 1 | 2 | 3 | 4 | 5
  xl?: 1 | 2 | 3 | 4 | 5 | 6
  /** Gap in 4px units (default 3 = 12px, 4 from lg). */
  gap?: 2 | 3 | 4 | 6
}
/** Mobile-first grid: <ResponsiveGrid base={1} md={2} lg={3} xl={4}>. Pair with <Stagger> children if desired. */
export function ResponsiveGrid({ base = 1, md, lg, xl, gap = 3, className, ...rest }: ResponsiveGridProps) {
  const g = { 2: 'gap-2', 3: 'gap-3 lg:gap-4', 4: 'gap-4', 6: 'gap-6' }[gap]
  return <div className={cn('grid', COLS[base], md && MD[md], lg && LG[lg], xl && XL[xl], g, className)} {...rest} />
}

/** Main column plus a 360px right rail on lg+; stacks (main first, aside after) below lg. */
export interface TwoPaneProps { main: ReactNode; aside: ReactNode; className?: string; asideClassName?: string; mainClassName?: string; /** Make the rail sticky (default true). */ sticky?: boolean; /** Equal-height columns on lg: both stretch so their last cards can fill and align. */ stretch?: boolean }
export function TwoPane({ main, aside, className, asideClassName, mainClassName, sticky = true, stretch = false }: TwoPaneProps) {
  return (
    <div className={cn('grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8', stretch ? 'lg:items-stretch' : 'lg:items-start', className)}>
      <div className={cn('min-w-0', mainClassName)}>{main}</div>
      <aside className={cn('min-w-0', stretch ? 'flex flex-col gap-4' : 'space-y-4', sticky && !stretch && 'lg:sticky lg:top-8', asideClassName)}>{aside}</aside>
    </div>
  )
}
