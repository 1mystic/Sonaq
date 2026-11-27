/* Official YouTube IFrame Player API loader. The player stays visible; nothing is extracted. */
export interface YTPlayer {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, allowSeekAhead: boolean): void
  getCurrentTime(): number; getDuration(): number; getPlayerState(): number
  loadVideoById(id: string): void
  loadPlaylist(o: { list: string; listType: 'playlist'; index?: number }): void
  getPlaylist(): string[] | null; getPlaylistIndex(): number; playVideoAt(i: number): void
  nextVideo(): void; previousVideo(): void
  getVideoData(): { video_id?: string; title?: string; author?: string }
  destroy(): void
}
interface YTNamespace { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer }
type W = Window & { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void }

let loading: Promise<YTNamespace> | null = null
export function loadYtApi(): Promise<YTNamespace> {
  const w = window as W
  if (w.YT?.Player) return Promise.resolve(w.YT)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const prev = w.onYouTubeIframeAPIReady
    w.onYouTubeIframeAPIReady = () => { prev?.(); resolve(w.YT!) }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => { loading = null; reject(new Error('Could not load the YouTube player')) }
    document.head.appendChild(s)
  })
  return loading
}
