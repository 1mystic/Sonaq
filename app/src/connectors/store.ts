import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { YtSaved, YtSource, YtTrack } from './types'

interface State {
  library: YtSaved[]
  recent: YtTrack[]
  /** Titles learned from the player once a track has played (no API calls). */
  meta: Record<string, { title: string; author: string }>
  current: YtSource | null
  positionSec: number
  /** Not persisted: bumped to ask the visible player to start. */
  playRequest: number
  play: (s: YtSource) => void
  noteTrack: (t: YtTrack) => void
  setPosition: (s: number) => void
  remove: (key: string) => void
}

export const sourceKey = (s: YtSource) => (s.listId ? `p:${s.listId}` : `v:${s.videoId}`)

export const useConnectors = create<State>()(
  persist(
    (set, get) => ({
      library: [],
      recent: [],
      meta: {},
      current: null,
      positionSec: 0,
      playRequest: 0,
      play: (s) => {
        const key = sourceKey(s)
        const lib = get().library
        const has = lib.some((x) => x.key === key)
        const m = s.videoId ? get().meta[s.videoId] : undefined
        const entry: YtSaved = { key, kind: s.listId ? 'playlist' : 'video', id: (s.listId ?? s.videoId)!, title: m?.title ?? '', author: m?.author ?? '', addedAt: Date.now() }
        const same = get().current && sourceKey(get().current!) === key
        set({ current: s, positionSec: same ? get().positionSec : 0, playRequest: get().playRequest + 1, library: has ? lib : [entry, ...lib].slice(0, 60) })
      },
      noteTrack: (t) => {
        if (!t.id || !t.title) return
        const st = get()
        const prev = st.meta[t.id]
        if (prev && prev.title === t.title && st.recent[0]?.id === t.id) return
        const meta = { ...st.meta, [t.id]: { title: t.title, author: t.author } }
        const keys = Object.keys(meta)
        if (keys.length > 300) delete meta[keys[0]]
        const cur = st.current
        const library = st.library.map((x) => (!x.title && ((x.kind === 'video' && x.id === t.id) || (cur?.listId && x.key === sourceKey(cur))) ? { ...x, title: t.title, author: t.author } : x))
        set({ meta, library, recent: [t, ...st.recent.filter((r) => r.id !== t.id)].slice(0, 20) })
      },
      setPosition: (s) => set({ positionSec: Math.max(0, Math.floor(s)) }),
      remove: (key) => set({ library: get().library.filter((x) => x.key !== key) }),
    }),
    { name: 'sonaq-connectors', partialize: (s) => ({ library: s.library, recent: s.recent, meta: s.meta, current: s.current, positionSec: s.positionSec }) },
  ),
)
