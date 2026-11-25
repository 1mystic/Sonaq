import { memo, useMemo } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { contourToNotes, notesToPhrases } from '@/songs/dsp'
import { lineAt, resolveLyrics, type TimedLine } from '@/songs/lyrics'
import type { Song } from '@/songs/types'
import { cn } from '@/ui'

/** Timed lines for a song (real timing, LRC, or auto-spread over the melody). */
export function useLyricLines(song: Song) {
  const contour = song.referenceContour
  const phrases = useMemo(() => (contour ? notesToPhrases(contourToNotes(contour.track, contour.hz)) : []), [contour])
  return useMemo(() => resolveLyrics(song, phrases), [song.lyrics, song.lyricsTimed, phrases]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** One line whose words fill from apricot to full colour as `frac` advances. */
const FillLine = memo(function FillLine({ text, frac, className }: { text: string; frac: number; className?: string }) {
  const words = useMemo(() => {
    const parts = text.split(/\s+/).filter(Boolean)
    const total = parts.reduce((a, w) => a + w.length + 1, 0)
    let acc = 0
    return parts.map((w) => {
      const a = acc / total
      acc += w.length + 1
      return { w, a, b: acc / total }
    })
  }, [text])
  return (
    <span className={cn('block text-balance', className)}>
      {words.map((x, i) => {
        const p = Math.max(0, Math.min(1, (frac - x.a) / (x.b - x.a)))
        return (
          <span key={i} className="relative inline-block whitespace-pre">
            <span className="text-fg-3">{x.w}</span>
            <span
              aria-hidden
              className="absolute inset-0 bg-gradient-to-r from-[var(--color-violet)] to-[var(--color-fg)] bg-clip-text text-transparent [transition:clip-path_90ms_linear]"
              style={{ clipPath: `inset(-0.2em ${(1 - p) * 100}% -0.2em 0)` }}
            >
              {x.w}
            </span>
            {i < words.length - 1 ? ' ' : ''}
          </span>
        )
      })}
    </span>
  )
})

function Countdown({ secs }: { secs: number }) {
  // dots light as the entry approaches: 3, 2, 1
  const lit = secs <= 1 ? 3 : secs <= 2 ? 2 : secs <= 3.2 ? 1 : 0
  return (
    <div className="flex items-center justify-center gap-2.5" role="img" aria-label={`Next line in ${Math.ceil(secs)} seconds`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn('size-2.5 rounded-full transition-all duration-300', i < lit ? 'scale-110 bg-violet shadow-[0_0_12px_var(--color-violet)]' : 'bg-fg-3/50')}
        />
      ))}
    </div>
  )
}

export interface KaraokeLinesProps {
  lines: TimedLine[]
  /** Current song time in seconds. */
  nowSec: number
  /** stage: large, centred. inline: compact current + next. */
  variant?: 'stage' | 'inline'
  className?: string
}

const SIZE = {
  stage: { cur: 'text-[clamp(1.55rem,5.2vw,3.4rem)] leading-[1.15] font-bold tracking-tight', side: 'text-[clamp(1rem,2.6vw,1.6rem)] leading-snug font-semibold', box: 'min-h-[15rem] md:min-h-[19rem]' },
  inline: { cur: 'text-[1.25rem] leading-snug font-bold tracking-tight sm:text-[1.5rem]', side: 'text-meta font-semibold', box: 'min-h-[7.5rem]' },
}

export function KaraokeLines({ lines, nowSec, variant = 'stage', className }: KaraokeLinesProps) {
  const reduce = useReducedMotion()
  const sz = SIZE[variant]
  const pos = lineAt(lines, nowSec)
  const cur = pos.index
  const stage = variant === 'stage'
  const past = cur >= 0 && pos.frac >= 1
  const showDots = Number.isFinite(pos.untilNext) && pos.untilNext <= 3.4 && (cur < 0 || past)
  const slots: number[] = stage ? [cur - 1, cur, cur + 1, cur + 2] : [cur, cur + 1]
  const visible = slots.filter((i) => i >= 0 && i < lines.length)
  if (!lines.length) return null
  const dist = (i: number) => i - cur

  return (
    <div className={cn('flex w-full flex-col items-center justify-center text-center', sz.box, className)} aria-live="off">
      <span className="sr-only" aria-live="polite">{cur >= 0 ? lines[cur].text : ''}</span>
      <div className="mb-3 h-3">{showDots && <Countdown secs={pos.untilNext} />}</div>
      <div className="flex w-full flex-col items-center gap-3 md:gap-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((i) => {
            const d = dist(i)
            const isCur = d === 0
            const opacity = isCur ? 1 : d < 0 ? 0.28 : d === 1 ? 0.6 : 0.32
            return (
              <motion.p
                key={i}
                layout={reduce ? false : 'position'}
                initial={reduce ? { opacity } : { opacity: 0, y: 18 }}
                animate={{ opacity, y: 0, scale: isCur || reduce ? 1 : 0.94 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -18 }}
                transition={{ duration: reduce ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-[34ch] px-2 sm:max-w-[40ch]"
              >
                {isCur ? (
                  <FillLine text={lines[i].text} frac={pos.frac} className={sz.cur} />
                ) : (
                  <span className={cn('block text-balance', d < 0 || d > 1 ? 'text-fg-2' : 'text-fg', sz.side)}>{lines[i].text}</span>
                )}
              </motion.p>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}
