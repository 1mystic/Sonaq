import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

/** Picks up an audio file shared to Sonaq (PWA share target or Android share intent). */

const SHARE_CACHE = 'sonaq-share-v1'
const SHARE_KEY = '/__shared_audio__'
const MAX_BYTES = 60 * 1024 * 1024
const CHUNK = 3 * 256 * 1024 // multiple of 3 so base64 chunks concatenate cleanly
export const SHARED_EVENT = 'sonaq:shared'

interface ShareTargetNative {
  getPending(): Promise<{ pending: boolean; name?: string; mime?: string; size?: number; error?: string }>
  readChunk(o: { offset: number; length: number }): Promise<{ data: string }>
  clear(): Promise<void>
  addListener(ev: 'shared', cb: () => void): Promise<PluginListenerHandle>
}
const Native = registerPlugin<ShareTargetNative>('ShareTarget')

let pending: File | null = null

/** Returns the pending shared file once, then forgets it. */
export function takeSharedFile(): File | null {
  const f = pending
  pending = null
  return f
}

function announce(file: File) {
  pending = file
  if (!/[#&?]shared=1/.test(location.hash) || !location.hash.startsWith('#/songs')) location.hash = '#/songs?shared=1'
  window.dispatchEvent(new Event(SHARED_EVENT))
}

async function fromCache(): Promise<File | null> {
  if (typeof caches === 'undefined') return null
  const cache = await caches.open(SHARE_CACHE)
  const res = await cache.match(SHARE_KEY)
  if (!res) return null
  await cache.delete(SHARE_KEY)
  const blob = await res.blob()
  if (blob.size > MAX_BYTES) return null
  const name = decodeURIComponent(res.headers.get('x-filename') ?? 'shared-audio')
  return new File([blob], name, { type: blob.type || 'audio/mpeg' })
}

async function fromNative(): Promise<File | null> {
  const info = await Native.getPending()
  if (!info.pending || !info.size) return null
  const parts: BlobPart[] = []
  for (let off = 0; off < info.size; off += CHUNK) {
    const { data } = await Native.readChunk({ offset: off, length: CHUNK })
    const bin = atob(data)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    parts.push(bytes)
  }
  await Native.clear()
  return new File(parts, info.name || 'shared-audio', { type: info.mime || 'audio/mpeg' })
}

async function check() {
  try {
    const f = Capacitor.isNativePlatform() ? await fromNative() : await fromCache()
    if (f) announce(f)
  } catch { /* nothing shared, or the file could not be read */ }
}

export function initShareTarget() {
  void check()
  if (Capacitor.isNativePlatform()) void Native.addListener('shared', () => void check())
}
