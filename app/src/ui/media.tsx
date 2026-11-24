import type { ReactNode } from 'react'
import { ArrowRight, ChevronRight, Clock, Heart, Mic, Pause, Play, Square } from 'lucide-react'
import { cn } from './cn'
import { IconButton } from './controls'
import { ProgressRing } from './layout'

/** Thumbnail source: image url, gradient (bg-accent) or icon. */
export type Thumb =
  | { kind: 'image'; src: string; alt?: string }
  | { kind: 'gradient'; icon?: ReactNode }
  | { kind: 'icon'; icon: ReactNode }
  /** Custom illustration (e.g. <LessonArt/>) */
  | { kind: 'art'; node: ReactNode }

function ThumbView({ thumb, className }: { thumb: Thumb; className?: string }) {
  if (thumb.kind === 'image') return <img src={thumb.src} alt={thumb.alt ?? ''} className={cn('object-cover', className)} />
  if (thumb.kind === 'art') return <span className={cn('block overflow-hidden', className)} aria-hidden>{thumb.node}</span>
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
        <ProgressRing value={playing ? progress : 0} size={44} stroke={3} className={cn(!playing && '[&>svg]:opacity-0')}>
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
  /** Optional structured meta: shows a clock + "N min". Falls back to parsing "N min · Level L" from `meta`. */
  minutes?: number
  /** 1-5, shown as dots */
  level?: number
  cta?: string
  onCta?: () => void
  onPress?: () => void
  liked?: boolean
  onLike?: () => void
  className?: string
}
/* Art frame: 4:3, glassy gradient, top hairline, bottom inset shadow, dot texture. Both themes. */
const FRAME_CSS = `
.mt-frame{position:relative;aspect-ratio:4/3;overflow:hidden;border-radius:16px;isolation:isolate;
  background:linear-gradient(145deg,color-mix(in oklab,var(--color-violet) 16%,var(--color-ink-900)),var(--color-ink-900) 70%);
  box-shadow:inset 0 1px 0 rgb(255 255 255/.16),inset 0 -14px 22px -12px rgb(0 0 0/.5),0 0 0 1px var(--color-line);--mt-sheen:.07}
.mt-frame::before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;
  background:linear-gradient(135deg,rgb(255 255 255/var(--mt-sheen)),transparent 55%);transition:opacity 300ms ease-out;opacity:.9}
.mt-frame::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.07;color:var(--color-fg);
  background-image:radial-gradient(currentColor 0.8px,transparent 1px);background-size:12px 12px}
.mt-card:hover .mt-frame::before{opacity:1;--mt-sheen:.14}
:root[data-theme="light"] .mt-frame{
  background:linear-gradient(145deg,#fff,color-mix(in oklab,var(--color-flare) 38%,#F6F6F8) 120%);
  box-shadow:inset 0 1px 0 rgb(255 255 255/1),inset 0 -12px 20px -12px rgb(150 158 176/.45),0 0 0 1px var(--color-line);--mt-sheen:.5}
:root[data-theme="light"] .mt-card:hover .mt-frame::before{--mt-sheen:.85}
@media (hover:hover){.mt-card:hover .mt-art{transform:scale(1.03)}}
`
const LEVEL_RE = /^\s*(\d+)\s*min\s*[·•-]\s*Level\s*(\d)\s*$/i

export function MediaTile({ thumb, title, meta, minutes, level, cta = 'Start', onCta, onPress, liked, onLike, className }: MediaTileProps) {
  const m = meta ? LEVEL_RE.exec(meta) : null
  const mins = minutes ?? (m ? Number(m[1]) : undefined)
  const lvl = level ?? (m ? Number(m[2]) : undefined)
  const metaText = mins !== undefined ? `${mins} min` : m ? undefined : meta
  return (
    <div className={cn('surface-1 mt-card group relative flex w-44 flex-col overflow-hidden rounded-xl p-2 transition duration-300 ease-out hover:border-line-strong hover:-translate-y-0.5 hover:shadow-e2 active:scale-[0.97]', className)}>
      <style>{FRAME_CSS}</style>
      <div className="mt-frame">
        <div className="mt-art absolute inset-0 z-[1] transition-transform duration-300 ease-out">
          {thumb.kind === 'image' ? (
            <ThumbView thumb={thumb} className="absolute inset-0 size-full" />
          ) : thumb.kind === 'art' ? (
            <ThumbView thumb={thumb} className="absolute inset-0 size-full" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-violet [&>svg]:size-9 [&>svg]:stroke-[1.5]" aria-hidden>
              <span className="absolute size-24 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-violet)_32%,transparent),transparent)]" />
              <span className="relative">{thumb.icon}</span>
            </span>
          )}
        </div>
      </div>
      {onPress && <button type="button" onClick={onPress} aria-label={title} className="absolute inset-0 z-[1] rounded-xl" />}
      {onLike && (
        <IconButton
          variant="glass"
          size={32}
          className="absolute right-4 top-4 z-[3]"
          aria-label={liked ? `Unlike ${title}` : `Like ${title}`}
          aria-pressed={liked}
          onClick={onLike}
          icon={<Heart className={cn('!size-4', liked && 'fill-flare text-flare')} />}
        />
      )}
      <div className="pointer-events-none relative z-[2] px-1.5 pt-3 pb-0.5">
        <p className="text-body text-fg line-clamp-1 font-semibold" title={title}>{title}</p>
        {(metaText || lvl !== undefined || mins !== undefined) && (
          <div className="text-meta text-fg-2 mt-1 flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1">
              {mins !== undefined && <Clock className="size-3.5 shrink-0" aria-hidden />}
              <span className="truncate">{metaText}</span>
            </span>
            {lvl !== undefined && (
              <span className="flex shrink-0 items-center gap-0.5" role="img" aria-label={`Level ${lvl} of 5`}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <span key={i} className={cn('size-1 rounded-full', i <= lvl ? 'bg-violet' : 'bg-[var(--color-line-strong)]')} />
                ))}
              </span>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={onCta ?? onPress}
          className="pointer-events-auto interactive glass text-meta text-fg relative mt-3 flex h-11 w-full items-center justify-between rounded-full pl-4 pr-3 font-semibold"
        >
          {cta}
          <ArrowRight className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" aria-hidden />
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
