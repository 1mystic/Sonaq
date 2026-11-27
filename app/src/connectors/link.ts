import type { YtSource } from './types'

const HOSTS = /^(www\.|m\.|music\.)?(youtube\.com|youtube-nocookie\.com)$/i
const VID = /^[\w-]{11}$/
const LIST = /^(PL|OLAK5uy_|RD|UU|FL|OL)[\w-]{8,}$/

/** Parse any YouTube / YouTube Music link (or a bare id) into a playable source. Returns null when it is not one. */
export function parseYouTubeLink(input: string): YtSource | null {
  const raw = input.trim()
  if (!raw) return null
  if (VID.test(raw)) return { videoId: raw }
  if (LIST.test(raw)) return { listId: raw }
  let u: URL
  try { u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : 'https://' + raw) } catch { return null }
  const host = u.hostname.toLowerCase()
  const out: YtSource = {}
  const list = u.searchParams.get('list')
  if (list && /^[\w-]{10,}$/.test(list) && list !== 'LL' && list !== 'WL') out.listId = list
  if (host === 'youtu.be') {
    const id = u.pathname.split('/')[1] ?? ''
    if (VID.test(id)) out.videoId = id
  } else if (HOSTS.test(host)) {
    const v = u.searchParams.get('v')
    if (v && VID.test(v)) out.videoId = v
    else {
      const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})(?:[/?]|$)/)
      if (m) out.videoId = m[1]
    }
    if (u.pathname.startsWith('/embed/videoseries') && !out.listId) return null
  } else return null
  return out.videoId || out.listId ? out : null
}

export const thumbUrl = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
export const watchUrl = (s: YtSource & { videoId?: string }) =>
  s.videoId ? `https://www.youtube.com/watch?v=${s.videoId}${s.listId ? `&list=${s.listId}` : ''}` : `https://www.youtube.com/playlist?list=${s.listId}`
