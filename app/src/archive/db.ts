/** Voice Archive storage: IndexedDB, device-local only (never synced to the cloud). */
import { analyzeBlob } from './analyze'
import { buildFeedback } from './feedback'
import type { Take, TakeFilter, TakeMeta } from './types'

const DB_NAME = 'sonaq-archive'
const DB_VERSION = 1
let dbp: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('Storage is not available in this browser.'))
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('takes')) db.createObjectStore('takes', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { dbp = null; reject(req.error ?? new Error('Could not open storage.')) }
  })
  return dbp
}

const done = <T,>(r: IDBRequest<T>): Promise<T> =>
  new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
const txDone = (t: IDBTransaction): Promise<void> =>
  new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error) })

const listeners = new Set<() => void>()
/** Subscribe to any change in the archive. Returns an unsubscribe function. */
export function subscribeArchive(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
const emit = () => listeners.forEach((f) => f())

const defaultTitle = (kind: Take['kind'], at: number) =>
  `${kind === 'speaking' ? 'Speaking' : kind === 'exercise' ? 'Exercise' : 'Singing'} take, ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`

export async function listTakes(filter: TakeFilter = {}): Promise<Take[]> {
  const db = await open()
  let all = await done(db.transaction('takes').objectStore('takes').getAll() as IDBRequest<Take[]>)
  if (filter.kind && filter.kind !== 'all') all = all.filter((t) => t.kind === filter.kind)
  if (filter.favoritesOnly) all = all.filter((t) => t.favorite)
  const q = filter.search?.trim().toLowerCase()
  if (q) all = all.filter((t) => `${t.title} ${t.tags.join(' ')} ${t.notes ?? ''}`.toLowerCase().includes(q))
  const sort = filter.sort ?? 'newest'
  all.sort((a, b) => (sort === 'oldest' ? a.createdAt - b.createdAt : sort === 'longest' ? b.durationSec - a.durationSec : b.createdAt - a.createdAt))
  return all
}

export async function getTake(id: string): Promise<Take | undefined> {
  const db = await open()
  return done(db.transaction('takes').objectStore('takes').get(id) as IDBRequest<Take | undefined>)
}

export async function getBlob(id: string): Promise<Blob | undefined> {
  const db = await open()
  return done(db.transaction('blobs').objectStore('blobs').get(id) as IDBRequest<Blob | undefined>)
}

/** Save a recording, run the offline analysis and feedback, and return the stored take. */
export async function saveTake(blob: Blob, meta: TakeMeta, onProgress?: (frac: number) => void): Promise<Take> {
  const createdAt = Date.now()
  const take: Take = {
    id: crypto.randomUUID(),
    createdAt,
    title: meta.title?.trim() || defaultTitle(meta.kind, createdAt),
    kind: meta.kind,
    tags: meta.tags ?? [],
    durationSec: meta.durationSec ?? 0,
    mimeType: blob.type || 'audio/webm',
    exerciseId: meta.exerciseId,
    notes: meta.notes,
    favorite: meta.favorite,
    targetNote: meta.targetNote,
  }
  try {
    take.analysis = await analyzeBlob(blob, { kind: meta.kind, targetNote: meta.targetNote, onProgress })
    take.durationSec = take.analysis.durationSec || take.durationSec
    const previous = (await listTakes({ kind: meta.kind })).filter((t) => t.analysis)
    take.feedback = buildFeedback(take, previous)
  } catch {
    /* keep the recording even if analysis fails */
  }
  const db = await open()
  const t = db.transaction(['takes', 'blobs'], 'readwrite')
  t.objectStore('takes').put(take)
  t.objectStore('blobs').put(blob, take.id)
  await txDone(t)
  emit()
  return take
}

export async function updateTake(id: string, patch: Partial<Omit<Take, 'id'>>): Promise<Take | undefined> {
  const cur = await getTake(id)
  if (!cur) return undefined
  const next = { ...cur, ...patch, id }
  const db = await open()
  const t = db.transaction('takes', 'readwrite')
  t.objectStore('takes').put(next)
  await txDone(t)
  emit()
  return next
}

export async function deleteTake(id: string): Promise<void> {
  const db = await open()
  const t = db.transaction(['takes', 'blobs'], 'readwrite')
  t.objectStore('takes').delete(id)
  t.objectStore('blobs').delete(id)
  await txDone(t)
  emit()
}

const EXT: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mpeg': 'mp3' }

/** Download a take's audio as a file. */
export async function exportTake(id: string): Promise<void> {
  const [take, blob] = await Promise.all([getTake(id), getBlob(id)])
  if (!take || !blob) throw new Error('Recording not found.')
  const ext = EXT[take.mimeType.split(';')[0]] ?? 'webm'
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${take.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'take'}.${ext}`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export async function storageEstimate(): Promise<{ usage: number; quota: number; persisted: boolean }> {
  const est = (await navigator.storage?.estimate?.()) ?? {}
  const persisted = (await navigator.storage?.persisted?.()) ?? false
  return { usage: est.usage ?? 0, quota: est.quota ?? 0, persisted }
}

export async function requestPersist(): Promise<boolean> {
  return (await navigator.storage?.persist?.()) ?? false
}
