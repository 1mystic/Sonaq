import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, ExternalLink, ListMusic, Mic, Music2, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { Badge, Button, Card, IconButton, cn } from '@/ui'
import { thumbUrl, watchUrl } from './link'
import { LinkPaste } from './LinkPaste'
import { sourceKey, useConnectors } from './store'
import { useYtPlayer } from './useYtPlayer'

export function Thumb({ id, className }: { id?: string; className?: string }) {
  const [bad, setBad] = useState(false)
  if (!id || bad) return <span className={cn('surface-2 inline-flex items-center justify-center text-fg-2', className)} aria-hidden><Music2 className="size-6" strokeWidth={1.75} /></span>
  return <img src={thumbUrl(id)} alt="" loading="lazy" onError={() => setBad(true)} className={cn('object-cover', className)} />
}

const ERR: Record<string, string> = {
  embed: 'The owner of this video does not allow playing it outside YouTube. Use Watch on YouTube.',
  missing: 'This video or playlist is private or was removed. Playlists must be public or unlisted.',
  load: 'Could not reach YouTube. Check your connection.',
  other: 'YouTube could not play this. Try Watch on YouTube.',
}

/** The shared Now Playing card: link box, visible official player, controls. */
export function NowPlayer({ variant = 'home' }: { variant?: 'home' | 'page' }) {
  const current = useConnectors((s) => s.current)
  const request = useConnectors((s) => s.playRequest)
  const meta = useConnectors((s) => s.meta)
  const pos = useConnectors((s) => s.positionSec)
  const noteTrack = useConnectors((s) => s.noteTrack)
  const setPosition = useConnectors((s) => s.setPosition)
  const [started, setStarted] = useState(false)
  const autoplay = useRef(false)
  const box = useRef<HTMLDivElement>(null)
  const firstReq = useRef(request)

  useEffect(() => { if (request !== firstReq.current) { autoplay.current = true; setStarted(true) } }, [request])

  const p = useYtPlayer({
    container: box, source: current, enabled: started && !!current, autoplay: autoplay.current,
    startAt: current && !current.listId ? pos : 0, onTrack: noteTrack,
  })
  useEffect(() => {
    if (!started || !current || current.listId) return
    const iv = window.setInterval(() => { if (p.playing) setPosition(p.getTime()) }, 5000)
    return () => window.clearInterval(iv)
  }, [started, current, p.playing]) // eslint-disable-line react-hooks/exhaustive-deps

  const vid = p.track?.id ?? current?.videoId ?? p.playlist[0]
  const m = (vid && meta[vid]) || null
  const title = p.track?.title ?? m?.title ?? (current ? (current.listId ? 'Playlist' : 'YouTube video') : '')
  const author = p.track?.author ?? m?.author ?? ''
  const isList = !!current?.listId

  if (!current && variant === 'page') return null
  if (!current) {
    return (
      <Card variant="glow" className="rounded-2xl p-5">
        {variant === 'home' && (
          <div className="-mt-1 mb-2 flex justify-end">
            <Link to="/connectors" className="interactive inline-flex items-center gap-1 rounded-full px-2 py-1 text-micro font-semibold text-fg-2">Manage connectors<ChevronRight className="size-3.5" aria-hidden /></Link>
          </div>
        )}
        <div className="flex items-center gap-3">
          <span className="bg-accent text-on-accent inline-flex size-11 shrink-0 items-center justify-center rounded-full shadow-glow"><Music2 className="size-5" strokeWidth={1.75} /></span>
          <div className="min-w-0">
            <p className="text-micro uppercase text-fg-2">Now playing</p>
            <h2 className="text-section font-semibold">Sing along to any song</h2>
          </div>
        </div>
        <p className="mt-3 text-meta text-fg-2">Paste a YouTube or YouTube Music link. No sign-in needed. Playlists must be public or unlisted.</p>
        <LinkPaste className="mt-4" />
      </Card>
    )
  }

  return (
    <Card variant="glow" className="rounded-2xl p-4 md:p-5">
      {variant === 'home' && (
          <div className="-mt-1 mb-2 flex justify-end">
            <Link to="/connectors" className="interactive inline-flex items-center gap-1 rounded-full px-2 py-1 text-micro font-semibold text-fg-2">Manage connectors<ChevronRight className="size-3.5" aria-hidden /></Link>
          </div>
        )}
      <div className="flex items-center gap-3">
        <Thumb id={vid} className="size-14 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <p className="text-micro uppercase text-fg-2">Now playing{isList ? ' · playlist' : ''}</p>
          <p className="truncate text-body font-semibold">{title}</p>
          <p className="truncate text-meta text-fg-2">{author || 'YouTube'}</p>
        </div>
      </div>

      {started ? (
        <div ref={box} className="relative mt-4 aspect-video min-h-[200px] w-full min-w-[200px] overflow-hidden rounded-lg bg-black" />
      ) : (
        <Button className="mt-4" full size="lg" icon={<Play />} onClick={() => { autoplay.current = true; setStarted(true) }}>Play</Button>
      )}
      {p.error && <p className="mt-3 text-meta text-near" role="alert">{ERR[p.error] ?? ERR.other}</p>}

      {started && (
        <div className="mt-4 flex items-center gap-2">
          <IconButton icon={<SkipBack />} aria-label="Previous track" size={44} disabled={!isList} onClick={p.prev} />
          <IconButton icon={p.playing ? <Pause /> : <Play />} aria-label={p.playing ? 'Pause' : 'Play'} variant="accent" onClick={p.toggle} />
          <IconButton icon={<SkipForward />} aria-label="Next track" size={44} disabled={!isList} onClick={p.next} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {vid && (
          <Link to={`/connectors/youtube/sing/${vid}`} className="interactive-accent bg-accent text-on-accent inline-flex h-9 items-center gap-2 rounded-full px-4 text-meta font-semibold shadow-glow">
            <Mic className="size-4" aria-hidden /> Sing along
          </Link>
        )}
        <a href={watchUrl({ videoId: vid, listId: current.listId })} target="_blank" rel="noreferrer" className="interactive surface-2 inline-flex h-9 items-center gap-2 rounded-full px-4 text-meta font-semibold">
          <ExternalLink className="size-4" aria-hidden /> Watch on YouTube
        </a>
        <span className="text-micro text-fg-3">Playback by YouTube</span>
      </div>

      {variant === 'page' && isList && p.playlist.length > 0 && (
        <ul className="mt-5 flex max-h-[360px] flex-col gap-1 overflow-y-auto" aria-label="Playlist tracks">
          {p.playlist.map((id, i) => (
            <li key={id + i}>
              <button type="button" onClick={() => p.playAt(i)} className={cn('interactive flex w-full items-center gap-3 rounded-md p-2 text-left', i === p.index && 'surface-2')}>
                <Thumb id={id} className="size-10 shrink-0 rounded-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-meta font-semibold">{meta[id]?.title ?? `Track ${i + 1}`}</span>
                  {meta[id]?.author && <span className="block truncate text-micro text-fg-2">{meta[id].author}</span>}
                </span>
                {i === p.index && <Badge tone="neutral">Playing</Badge>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {isList && variant === 'home' && <p className="mt-3 inline-flex items-center gap-1.5 text-micro text-fg-3"><ListMusic className="size-3.5" aria-hidden /> Titles fill in as tracks play.</p>}
    </Card>
  )
}

export { sourceKey }
