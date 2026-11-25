/** Local-only IndexedDB for saved covers. Nothing here is ever uploaded. */
import type { SavedCover } from './types'

const DB_NAME = 'sonaq-covers'
const DB_VERSION = 1
let dbp: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (dbp) return dbp
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('covers')) db.createObjectStore('covers', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('coverBlobs')) db.createObjectStore('coverBlobs', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbp = null
      reject(req.error ?? new Error('Could not open the cover library.'))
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
        tx.onerror = () => reject(tx.error ?? new Error('Cover library error.'))
        tx.onabort = () => reject(tx.error ?? new Error('Cover library write was aborted (storage full?).'))
      }),
  )
}

export const newCoverId = () => `cover-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export async function listCovers(songId?: string): Promise<SavedCover[]> {
  const all = await run<SavedCover[]>('covers', 'readonly', (s) => s.getAll())
  return all.filter((c) => !songId || c.songId === songId).sort((a, b) => b.createdAt - a.createdAt)
}

/** Audio first, so a failed quota write leaves no orphan metadata. */
export async function saveCover(meta: SavedCover, blob: Blob): Promise<void> {
  await run('coverBlobs', 'readwrite', (s) => s.put({ id: meta.id, audio: blob }))
  try {
    await run('covers', 'readwrite', (s) => s.put(meta))
  } catch (e) {
    await run('coverBlobs', 'readwrite', (s) => s.delete(meta.id)).catch(() => undefined)
    throw e
  }
}

export async function getCoverBlob(id: string): Promise<Blob | undefined> {
  const r = await run<{ id: string; audio: Blob } | undefined>('coverBlobs', 'readonly', (s) => s.get(id))
  return r?.audio
}

export async function deleteCover(id: string): Promise<void> {
  await run('covers', 'readwrite', (s) => s.delete(id))
  await run('coverBlobs', 'readwrite', (s) => s.delete(id))
}
