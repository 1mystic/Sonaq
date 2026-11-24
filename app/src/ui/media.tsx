import type { ReactNode } from 'react'
import { ChevronRight, Heart, Mic, Pause, Play, Square } from 'lucide-react'
import { cn } from './cn'
import { IconButton } from './controls'
import { ProgressRing } from './layout'

/** Thumbnail source: image url, gradient (bg-accent) or icon. */
export type Thumb =
  | { kind: 'image'; src: string; alt?: string }
  | { kind: 'gradient'; icon?: ReactNode }
  | { kind: 'icon'; icon: ReactNode }

function ThumbView({ thumb, className }: { thumb: Thumb; className?: string }) {
  if (thumb.kind === 'image') return <img src={thumb.src} alt={thumb.alt ?? ''} className={cn('object-cover', className)} />
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center [&>svg]:size-6 [&>svg]:stroke-[1.75]',
        thumb.kind === 'gradient' ? 'bg-accent' : 'surface-2 text-fg-2',
        className,
      )}
      aria-hidden
    >
      {thumb.icon}
    </span>
  )
}

/* ---------------- Equaliser bars ---------------- */
export function EqBars({ className, active = true }: { className?: string; active?: boolean }) {
  return (
    <span className={cn('inline-flex h-4 items-end gap-0.5', className)} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="w-0.5 origin-bottom rounded-full bg-current"
          style={{
            height: '100%',
            transform: active ? undefined : 'scaleY(0.3)',
            animation: active ? `ui-eq ${0.7 + i * 0.13}s ease-in-out ${i * 0.1}s infinite alternate` : undefined,
          }}
        />
      ))}
      <style>{`@keyframes ui-eq{from{transform:scaleY(.25)}to{transform:scaleY(1)}}`}</style>
    </span>
  )
}

/* ---------------- ListRow ---------------- */
export interface ListRowProps {
  thumb: Thumb
  title: string
  subtitle?: string
  meta?: string
  playing?: boolean
  /** 0-1 progress shown as ring around the play button while playing */
  progress?: number
  onPress?: () => void
  onPlay?: () => void
  /** Replace the circular play button */
  trailing?: ReactNode
  playLabel?: string
  className?: string
}
export function ListRow({ thumb, title, subtitle, meta, playing, progress = 0, onPress, onPlay, trailing, playLabel, className }: ListRowProps) {
  const Main = onPress ? 'button' : 'div'
  return (
    <div className={cn('surface-1 flex items-center gap-3 rounded-lg p-3', onPress && 'interactive lift', playing && 'border-line-strong', className)}>
      <Main
        {...(onPress ? { type: 'button' as const, onClick: onPress } : {})}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <span className="relative size-14 shrink-0 overflow-hidden rounded-sm">
          <ThumbView thumb={thumb} className="size-14" />
          {playing && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
              <EqBars />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold">{title}</span>
          {subtitle && <span className="block truncate text-meta text-fg-2">{subtitle}</span>}
        </span>
        {meta && <span className="shrink-0 font-mono text-meta tabular-nums text-fg-2">{meta}</span>}
      </Main>
      {trailing ?? (!onPlay && !playing ? (
        <ChevronRight className="text-fg-3 mr-1 size-5 shrink-0" aria-hidden />
      ) : (
        <ProgressRing value={playing ? progress : 0} size={44} stroke={3} className={cn(!playing && '[&_svg]:opacity-0')}>
          <button
            type="button"
            onClick={onPlay}
            aria-label={playLabel ?? (playing ? `Pause ${title}` : `Play ${title}`)}
            className="surface-2 interactive text-fg inline-flex size-9 items-center justify-center rounded-full after:absolute after:inset-0 after:content-['']"
          >
            {playing ? <Pause className="size-4 fill-current" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}
          </button>
        </ProgressRing>
      ))}
    </div>
  )
}

/* ---------------- MediaTile ---------------- */
export interface MediaTileProps {
  thumb: Thumb
  title: string
  meta?: string
  cta?: string
  onCta?: () => void
  onPress?: () => void
  liked?: boolean
  onLike?: () => void
  className?: string
}
export function MediaTile({ thumb, title, meta, cta = 'Start', onCta, onPress, liked, onLike, className }: MediaTileProps) {
  return (
    <div className={cn('surface-1 group lift relative h-[220px] w-40 overflow-hidden rounded-xl transition duration-200 ease-out hover:border-line-strong active:scale-[0.97]', className)}>
      <ThumbView thumb={thumb} className="absolute inset-0 size-full [&>svg]:size-10" />
      <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-transparent" aria-hidden />
      <div className="pointer-events-none absolute inset-0 origin-left scale-x-0 bg-[var(--fill-tint)] transition-transform duration-[280ms] ease-out group-hover:scale-x-100" aria-hidden />
      {onPress && <button type="button" onClick={onPress} aria-label={title} className="absolute inset-0" />}
      {onLike && (
        <IconButton
          variant="glass"
          size={32}
          className="absolute right-3 top-3"
          aria-label={liked ? `Unlike ${title}` : `Like ${title}`}
          aria-pressed={liked}
          onClick={onLike}
          icon={<Heart className={cn('!size-4', liked && 'fill-flare text-flare')} />}
        />
      )}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 text-white">
        <p className="truncate text-body font-semibold">{title}</p>
        {meta && <p className="mb-2 truncate text-meta text-white/70">{meta}</p>}
        <button
          type="button"
          onClick={onCta}
          className="pointer-events-auto interactive relative mt-2 h-9 w-full rounded-full bg-paper text-meta font-semibold text-on-light"
        >
          {cta}
        </button>
      </div>
    </div>
  )
}

/* ---------------- MicButton / MoodOrb ---------------- */
export interface MicButtonProps {
  active?: boolean
  onClick?: () => void
  icon?: ReactNode
  label?: string
  className?: string
  /** Shows a stop square when active (default true) */
  stopIcon?: boolean
}
export function MicButton({ active, onClick, icon, label, className, stopIcon = true }: MicButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label ?? (active ? 'Stop listening' : 'Start listening')}
      className={cn('relative inline-flex size-22 items-center justify-center rounded-full active:scale-[0.97]', className)}
      style={{ width: 88, height: 88 }}
    >
      {active && (
        <>
          <span className="animate-pulse-ring bg-accent absolute inset-0 rounded-full" aria-hidden />
          <span className="animate-pulse-ring bg-accent absolute inset-0 rounded-full [animation-delay:0.8s]" aria-hidden />
        </>
      )}
      <span className="bg-accent relative inline-flex size-full items-center justify-center rounded-full text-on-accent shadow-glow ring-4 ring-line-strong">
        {icon ?? (active && stopIcon ? <Square className="size-7 fill-current" aria-hidden /> : <Mic className="size-8" strokeWidth={1.75} aria-hidden />)}
      </span>
    </button>
  )
}
export const MoodOrb = MicButton
