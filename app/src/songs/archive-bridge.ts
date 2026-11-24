/**
 * Guarded bridge to the Voice Archive (built by another module). Resolves at runtime so Song Studio
 * compiles and works even when the archive module is absent.
 */
const mods = import.meta.glob('/src/archive/index.ts')

export interface SongTakeMeta {
  title: string
  tags: string[]
  durationSec: number
  notes?: string
}

export async function saveTakeToArchive(blob: Blob, meta: SongTakeMeta): Promise<string | undefined> {
  const load = mods['/src/archive/index.ts']
  if (!load) return undefined
  try {
    const m = (await load()) as { saveRecordingToArchive?: (b: Blob, meta: unknown) => Promise<unknown> }
    if (typeof m.saveRecordingToArchive !== 'function') return undefined
    const r = await m.saveRecordingToArchive(blob, { kind: 'singing', ...meta })
    if (typeof r === 'string') return r
    if (r && typeof r === 'object' && 'id' in r) return String((r as { id: unknown }).id)
    return undefined
  } catch {
    return undefined
  }
}

export const archiveAvailable = () => !!mods['/src/archive/index.ts']
