import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { loadYtApi, type YTPlayer } from './player'
import type { YtSource, YtTrack } from './types'

export interface UseYtPlayerOpts {
  container: RefObject<HTMLDivElement | null>
  source: YtSource | null
  enabled: boolean
  startAt?: number
  autoplay?: boolean
  onTrack?: (t: YtTrack) => void
}

const keyOf = (s: YtSource | null) => (s ? `${s.listId ?? ''}|${s.videoId ?? ''}` : '')

export function useYtPlayer(o: UseYtPlayerOpts) {
  const ref = useRef<YTPlayer | null>(null)
  const optsRef = useRef(o)
  optsRef.current = o
  const loadedKey = useRef('')
  const pendingVideo = useRef<string | null>(null)
  const [ready, setReady] = useState(false)
  const [state, setState] = useState(-1)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [track, setTrack] = useState<YtTrack | null>(null)
  const [playlist, setPlaylist] = useState<string[]>([])
  const [index, setIndex] = useState(-1)

  useEffect(() => {
    const box = o.container.current
    if (!o.enabled || !box) return
    let cancelled = false
    let player: YTPlayer | null = null
    const host = document.createElement('div')
    host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
    box.appendChild(host)
    setError(null)
    loadYtApi().then((YT) => {
      if (cancelled) return
      const s = optsRef.current.source
      const vars: Record<string, unknown> = { playsinline: 1, rel: 0 }
      if (s?.listId) { vars.listType = 'playlist'; vars.list = s.listId; pendingVideo.current = s.videoId ?? null }
      else if (optsRef.current.startAt) vars.start = Math.floor(optsRef.current.startAt)
      loadedKey.current = keyOf(s)
      player = new YT.Player(host, {
        width: '100%', height: '100%', videoId: s?.listId ? undefined : s?.videoId, playerVars: vars,
        events: {
          onReady: () => { if (cancelled) return; ref.current = player; setReady(true); if (optsRef.current.autoplay) player?.playVideo() },
          onStateChange: (e: { data: number }) => setState(e.data),
          onError: (e: { data: number }) => setError(e.data === 101 || e.data === 150 ? 'embed' : e.data === 100 ? 'missing' : 'other'),
        },
      })
    }).catch(() => { if (!cancelled) setError('load') })

    const iv = window.setInterval(() => {
      const p = ref.current
      if (!p) return
      try {
        setTime(p.getCurrentTime() || 0)
        setDuration(p.getDuration() || 0)
        const vd = p.getVideoData()
        if (vd?.video_id && vd.title) {
          const t = { id: vd.video_id, title: vd.title, author: (vd.author ?? '').replace(/ - Topic$/, '') }
          setTrack((prev) => (prev && prev.id === t.id && prev.title === t.title ? prev : t))
          optsRef.current.onTrack?.(t)
        }
        const pl = p.getPlaylist() ?? []
        setPlaylist((prev) => (prev.length === pl.length && prev[0] === pl[0] && prev[pl.length - 1] === pl[pl.length - 1] ? prev : pl))
        setIndex(pl.length ? p.getPlaylistIndex() : -1)
        if (pendingVideo.current && pl.length) {
          const i = pl.indexOf(pendingVideo.current)
          pendingVideo.current = null
          if (i > 0) p.playVideoAt(i)
        }
      } catch { /* player not ready yet */ }
    }, 250)

    return () => {
      cancelled = true
      window.clearInterval(iv)
      try { player?.destroy() } catch { /* ignore */ }
      host.remove()
      ref.current = null
      setReady(false); setState(-1); setTrack(null); setPlaylist([]); setIndex(-1)
    }
  }, [o.enabled]) // eslint-disable-line react-hooks/exhaustive-deps

  const key = keyOf(o.source)
  useEffect(() => {
    const p = ref.current
    if (!ready || !p || !o.source || loadedKey.current === key) return
    loadedKey.current = key
    setError(null)
    if (o.source.listId) { pendingVideo.current = o.source.videoId ?? null; p.loadPlaylist({ list: o.source.listId, listType: 'playlist' }) }
    else if (o.source.videoId) p.loadVideoById(o.source.videoId)
  }, [key, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  const call = useCallback((f: (p: YTPlayer) => void) => { const p = ref.current; if (p) try { f(p) } catch { /* ignore */ } }, [])
  const playing = state === 1 || state === 3
  return {
    ready, playing, time, duration, error, track, playlist, index, ended: state === 0,
    play: () => call((p) => p.playVideo()),
    pause: () => call((p) => p.pauseVideo()),
    toggle: () => call((p) => (p.getPlayerState() === 1 ? p.pauseVideo() : p.playVideo())),
    seek: (s: number) => call((p) => p.seekTo(s, true)),
    next: () => call((p) => p.nextVideo()),
    prev: () => call((p) => p.previousVideo()),
    playAt: (i: number) => call((p) => p.playVideoAt(i)),
    getTime: () => { try { return ref.current?.getCurrentTime() ?? 0 } catch { return 0 } },
  }
}
