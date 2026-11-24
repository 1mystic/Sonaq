/** Local-only IndexedDB for Song Studio. Nothing here is ever uploaded. */
import type { Song } from './types'

const DB_NAME = 'sonaq-songs'
const DB_VERSION = 1
let dbp: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (dbp) return dbp
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('songs')) db.createObjectStore('songs', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('songBlobs')) db.createObjectStore('songBlobs', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbp = null
      reject(req.error ?? new Error('Could not open the song library.'))
    }
  })
  return dbp
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode)
        const req = fn(tx.objectStore(store))
        tx.oncomplete = () => resolve(req.result)
        tx.onerror = () => reject(tx.error ?? new Error('Song library error.'))
        tx.onabort = () => reject(tx.error ?? new Error('Song library write was aborted (storage full?).'))
      }),
  )
}

export const newSongId = () => `song-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export async function listSongs(): Promise<Song[]> {
  const all = await run<Song[]>('songs', 'readonly', (s) => s.getAll())
  return all.sort((a, b) => b.addedAt - a.addedAt)
}
export const getSong = (id: string) => run<Song | undefined>('songs', 'readonly', (s) => s.get(id))
export const putSong = (song: Song) => run('songs', 'readwrite', (s) => s.put(song)).then(() => undefined)

export async function getSongBlob(id: string): Promise<Blob | undefined> {
  const r = await run<{ id: string; audio: Blob } | undefined>('songBlobs', 'readonly', (s) => s.get(id))
  return r?.audio
}
export const putSongBlob = (id: string, audio: Blob) => run('songBlobs', 'readwrite', (s) => s.put({ id, audio })).then(() => undefined)

export async function deleteSong(id: string): Promise<void> {
  await run('songs', 'readwrite', (s) => s.delete(id))
  await run('songBlobs', 'readwrite', (s) => s.delete(id))
}

/** Save metadata and audio together (audio first, so a failed quota write leaves no orphan metadata). */
export async function saveNewSong(song: Song, audio: Blob): Promise<void> {
  await putSongBlob(song.id, audio)
  try {
    await putSong(song)
  } catch (e) {
    await run('songBlobs', 'readwrite', (s) => s.delete(song.id)).catch(() => undefined)
    throw e
  }
}

export interface StorageInfo {
  usedBytes: number
  quotaBytes: number | null
  songsBytes: number
  persisted: boolean | null
}

export async function storageEstimate(): Promise<StorageInfo> {
  const songs = await listSongs().catch(() => [] as Song[])
  const songsBytes = songs.reduce((a, s) => a + (s.sizeBytes || 0), 0)
  let usedBytes = songsBytes
  let quotaBytes: number | null = null
  let persisted: boolean | null = null
  try {
    const e = await navigator.storage?.estimate?.()
    if (e) {
      usedBytes = e.usage ?? songsBytes
      quotaBytes = e.quota ?? null
    }
    persisted = (await navigator.storage?.persisted?.()) ?? null
  } catch {
    /* estimate unavailable */
  }
  return { usedBytes, quotaBytes, songsBytes, persisted }
}

/** Ask the browser not to evict our audio. Safe to call repeatedly. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
}
