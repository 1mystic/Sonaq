import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Pause, Play, Redo2, RotateCcw, Timer, Undo2, Wand2, X } from 'lucide-react'
import type { PlayerState, SongPlayer } from '@/songs/player'
import {
  autoTimeFromPhrases, fmtStamp, hasStamps, lineAt, nudgeLines, parseLrc, plainLines, toLrc, type TimedLine,
} from '@/songs/lyrics'
import type { Phrase, Song } from '@/songs/types'
import { Badge, Button, Card, cn, useToast } from '@/ui'

const REACTION_MS = 120

export interface LyricsEditorProps {
  song: Song
  update: (p: Partial<Song> | ((s: Song) => Partial<Song>)) => void
  player: SongPlayer
  state: PlayerState
  position: number
  phrases: Phrase[]
}

export function LyricsEditor({ song, update, player, state, position, phrases }: LyricsEditorProps) {
  const { toast } = useToast()
  const timed = song.lyricsTimed
  const [draft, setDraft] = useState(() => (timed?.length ? toLrc(timed) : song.lyrics ?? ''))
  const [syncing, setSyncing] = useState(false)
  const [taps, setTaps] = useState<number[]>([])
  const draftRef = useRef(draft)
  draftRef.current = draft

  // keep the draft in step when timing is written from elsewhere
  const lastTimed = useRef(timed)
  useEffect(() => {
    if (lastTimed.current === timed) return
    lastTimed.current = timed
    if (timed?.length) setDraft(toLrc(timed))
  }, [timed])

  /** Turn the draft text into lines, keeping old timing when only wording changed. */
  const parseDraft = useCallback((text: string): { lyrics: string; lines: string[]; timed: TimedLine[] | undefined } => {
    if (hasStamps(text)) {
      const t = parseLrc(text)
      return { lyrics: t.map((l) => l.text).join('\n'), lines: t.map((l) => l.text), timed: t.length ? t : undefined }
    }
    const lines = plainLines(text)
    const old = song.lyricsTimed
    const keep = old && old.length === lines.length ? old.map((o, i) => ({ t: o.t, text: lines[i] })) : undefined
    return { lyrics: lines.join('\n'), lines, timed: keep }
  }, [song.lyricsTimed])

  const parsed = useMemo(() => parseDraft(draft), [draft, parseDraft])
  const save = useCallback((text = draftRef.current) => {
    const p = parseDraft(text)
    update({ lyrics: p.lyrics, lyricsTimed: p.timed })
    return p
  }, [parseDraft, update])

  const autoTime = () => {
    const p = parseDraft(draft)
    if (!p.lines.length) { toast('Paste some lyrics first.', 'warn'); return }
    const t = autoTimeFromPhrases(p.lines, phrases)
    if (!t.length) { toast('Add a reference melody first, then auto-time can follow it.', 'warn'); return }
    update({ lyrics: p.lines.join('\n'), lyricsTimed: t })
    setDraft(toLrc(t))
    toast('Timed from the melody. Tap a line below to check it.', 'ok')
  }

  const clearTiming = () => {
    const p = parseDraft(draft)
    update({ lyrics: p.lines.join('\n'), lyricsTimed: undefined })
    setDraft(p.lines.join('\n'))
  }

  const nudgeAll = (ms: number) => {
    const base = parsed.timed
    if (!base) return
    const next = nudgeLines(base, ms)
    update({ lyrics: parsed.lyrics, lyricsTimed: next })
    setDraft(toLrc(next))
  }

  /* ---- tap to sync ---- */
  const lines = syncing ? plainLines(parsed.lyrics) : parsed.lines
  const startSync = () => {
    const p = save()
    if (!p.lines.length) { toast('Paste some lyrics first.', 'warn'); return }
    setTaps([])
    setSyncing(true)
    player.setLoop(null)
    player.setRate(1)
    player.seek(0)
    void player.play()
  }
  const finishSync = useCallback((all: number[], textLines: string[]) => {
    player.pause()
    // fill any untapped lines after the last tap using an estimated sung length
    const out: TimedLine[] = textLines.map((text, i) => ({ text, t: all[i] ?? NaN }))
    for (let i = 0; i < out.length; i++) {
      if (!Number.isNaN(out[i].t)) continue
      const prev = out[i - 1]
      out[i].t = prev ? prev.t + Math.max(1.4, prev.text.length * 0.08) + 0.3 : 0
    }
    update({ lyrics: textLines.join('\n'), lyricsTimed: out.map((l) => ({ ...l, t: Math.round(l.t * 1000) / 1000 })) })
    setDraft(toLrc(out))
    setSyncing(false)
    toast('Lyrics synced.', 'ok')
  }, [player, update, toast])

  const tapRef = useRef({ taps, lines })
  tapRef.current = { taps, lines }
  const tap = useCallback(() => {
    const { taps: cur, lines: ls } = tapRef.current
    if (cur.length >= ls.length) return
    const t = Math.max(0, player.getPosition() - REACTION_MS / 1000)
    const next = [...cur, t]
    setTaps(next)
    if (next.length >= ls.length) finishSync(next, ls)
  }, [player, finishSync])

  useEffect(() => {
    if (!syncing) return
    const isField = (e: KeyboardEvent) => (e.target as HTMLElement | null)?.closest('textarea,input') != null
    const down = (e: KeyboardEvent) => {
      if (isField(e)) return
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) tap() }
      else if (e.key === 'Backspace') { e.preventDefault(); setTaps((t) => t.slice(0, -1)) }
    }
    const up = (e: KeyboardEvent) => { if (e.code === 'Space' && !isField(e)) e.preventDefault() }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [syncing, tap])

  const syncingRef = useRef(false)
  syncingRef.current = syncing
  useEffect(() => () => { if (syncingRef.current) player.pause() }, [player])

  const cancelSync = () => { player.pause(); setSyncing(false); setTaps([]) }

  /* ---- preview ---- */
  const preview = syncing ? null : parsed.timed
  const cur = preview ? lineAt(preview, position).index : -1

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-section font-semibold">Lyrics</h2>
        {!syncing && (parsed.timed ? <Badge tone="accent">Timed</Badge> : parsed.lines.length > 0 ? <Badge>Untimed</Badge> : null)}
      </div>

      {!syncing && (
        <>
          <label className="mt-3 block">
            <span className="sr-only">Lyrics text, plain or with [mm:ss.xx] timestamps</span>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => save()}
              rows={6}
              placeholder="Paste lyrics here, plain or LRC with [01:23.45] stamps. Then time them to the song."
              className="field w-full resize-y rounded-md p-4 text-body leading-relaxed text-fg"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" icon={<Wand2 />} onClick={autoTime} disabled={!parsed.lines.length || !phrases.length}>Auto-time from melody</Button>
            <Button size="sm" variant="surface" icon={<Timer />} onClick={startSync} disabled={!parsed.lines.length}>Tap to sync</Button>
            {parsed.timed && <Button size="sm" variant="ghost" icon={<RotateCcw />} onClick={clearTiming}>Clear timing</Button>}
          </div>
          <p className="mt-2 text-micro text-fg-3">
            {phrases.length ? 'Without timing, Sonaq spreads the lines over the melody when you sing.' : 'Add a reference melody to let Sonaq spread untimed lines over it.'}
          </p>
          {parsed.timed && (
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Shift all lyric timing">
              <span className="text-meta text-fg-2">Shift all</span>
              <Button size="sm" variant="surface" onClick={() => nudgeAll(-100)} aria-label="Shift all lines 100 milliseconds earlier">-100 ms</Button>
              <Button size="sm" variant="surface" onClick={() => nudgeAll(100)} aria-label="Shift all lines 100 milliseconds later">+100 ms</Button>
            </div>
          )}
          {preview && (
            <ol className="surface-2 mt-4 max-h-64 space-y-0.5 overflow-y-auto rounded-xl p-1.5" aria-label="Timed lyric lines">
              {preview.map((l, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => player.seek(Math.max(0, l.t - 0.2))}
                    aria-current={i === cur ? 'true' : undefined}
                    className={cn('interactive flex min-h-10 w-full items-baseline gap-3 rounded-lg px-3 py-2 text-left text-meta', i === cur ? 'bg-accent-soft font-semibold text-fg' : 'text-fg-2')}
                  >
                    <span className="w-14 shrink-0 font-mono text-micro tabular-nums text-fg-3">{fmtStamp(l.t).slice(0, 5)}</span>
                    <span className="min-w-0 flex-1 truncate">{l.text}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      {syncing && (
        <div className="mt-3">
          <p className="text-meta text-fg-2">The song is playing. Tap the big button, or press Space, the moment each line begins. Taps are adjusted for reaction time.</p>
          <div className="surface-2 mt-3 rounded-xl p-4 text-center" aria-live="polite">
            <p className="text-micro text-fg-3 tabular-nums">Line {Math.min(taps.length + 1, lines.length)} of {lines.length}</p>
            <p className="mt-1 text-section font-semibold text-balance">{lines[Math.min(taps.length, lines.length - 1)]}</p>
            {lines[taps.length + 1] && <p className="mt-1 text-meta text-fg-3 text-balance">Next: {lines[taps.length + 1]}</p>}
          </div>
          <button
            type="button"
            onPointerDown={(e) => { if (e.pointerType !== 'mouse' || e.button === 0) { e.preventDefault(); tap() } }}
            onClick={(e) => { if (e.detail === 0 && (e.nativeEvent as PointerEvent).pointerType !== 'mouse') tap() }}
            className="bg-accent interactive-accent mt-3 flex h-28 w-full touch-manipulation items-center justify-center gap-2 rounded-2xl text-section font-semibold shadow-glow active:scale-[0.98] sm:h-32"
          >
            <Timer className="size-6" aria-hidden /> Tap at the start of this line
          </button>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="surface" icon={state.playing ? <Pause /> : <Play className="fill-current" />} onClick={() => void player.toggle()}>{state.playing ? 'Pause' : 'Play'}</Button>
            <Button size="sm" variant="surface" icon={<Undo2 />} onClick={() => setTaps((t) => t.slice(0, -1))} disabled={!taps.length}>Undo last tap</Button>
            <Button size="sm" variant="surface" icon={<Redo2 />} onClick={() => player.seek(Math.max(0, player.getPosition() - 5))}>Back 5 s</Button>
            <Button size="sm" variant="surface" icon={<Check />} onClick={() => finishSync(taps, lines)} disabled={!taps.length}>Finish</Button>
            <Button size="sm" variant="ghost" icon={<X />} onClick={cancelSync}>Cancel</Button>
          </div>
        </div>
      )}
    </Card>
  )
}
