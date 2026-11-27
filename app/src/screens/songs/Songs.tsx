import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Info, Music2, Plus, Trash2 } from 'lucide-react'
import { Button, Card, EmptyState, IconButton, ProgressBar, ResponsiveGrid, Reveal, Screen, Sheet, Stagger, TopBar } from '@/ui'
import { listCovers } from '@/cover'
import { deleteSong, formatBytes, listSongs, storageEstimate, type StorageInfo } from '@/songs/db'
import type { Song } from '@/songs/types'
import { SHARED_EVENT, takeSharedFile } from '@/share-target'
import { ImportSheet } from './ImportSheet'
import { SongArt } from './SongArt'

function bestScore(s: Song): number | null {
  const v = Object.values(s.practice).map((p) => p.bestScore)
  return v.length ? Math.max(...v) : null
}

export default function Songs() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const input = useRef<HTMLInputElement>(null)
  const [songs, setSongs] = useState<Song[] | null>(null)
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [del, setDel] = useState<Song | null>(null)
  const [coverCounts, setCoverCounts] = useState<Record<string, number>>({})
  const [err, setErr] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setSongs(await listSongs())
      setStorage(await storageEstimate())
      try {
        const counts: Record<string, number> = {}
        for (const c of await listCovers()) counts[c.songId] = (counts[c.songId] ?? 0) + 1
        setCoverCounts(counts)
      } catch { /* covers are optional */ }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not read your song library.')
      setSongs([])
    }
  }, [])
  useEffect(() => { void refresh() }, [refresh])

  // A file shared to Sonaq (PWA share target or Android share sheet) opens straight in the import flow.
  useEffect(() => {
    const take = () => {
      const f = takeSharedFile()
      if (f) setFile(f)
    }
    if (params.get('shared') === '1') {
      take()
      setParams({}, { replace: true })
    }
    window.addEventListener(SHARED_EVENT, take)
    return () => window.removeEventListener(SHARED_EVENT, take)
  }, [params, setParams])

  const pick = () => input.current?.click()
  const used = storage && storage.quotaBytes ? (storage.songsBytes / storage.quotaBytes) * 100 : 0

  return (
    <Screen>
      <TopBar
        title="Song Studio"
        subtitle={<>
          <p>Bring a song you love. Slow it down, loop the hard parts, then sing it back and see where your pitch and timing land.</p>
          <p className="mt-2 flex items-start gap-2 text-meta text-fg-3"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />Your songs stay on this device. Only import audio you own or have rights to use.</p>
        </>}
        action={songs && songs.length > 0 ? <Button size="sm" icon={<Plus />} onClick={pick}>Import song</Button> : undefined} />
      <input
        ref={input}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac"
        className="sr-only"
        aria-label="Choose an audio file to import"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) setFile(f)
          e.target.value = ''
        }}
      />


      {err && <p role="alert" className="mt-4 text-meta text-off">{err}</p>}

      {songs && songs.length === 0 && (
        <Reveal className="mt-8">
          <Card className="mx-auto max-w-[560px]">
            <EmptyState
              icon={<Music2 />}
              title="No songs yet"
              body="Import an mp3, m4a, wav or ogg file. Analysis runs on your device and takes a minute or so."
              action={<Button icon={<Plus />} onClick={pick}>Import song</Button>}
            />
          </Card>
        </Reveal>
      )}

      {songs && songs.length > 0 && (
        <Stagger className="mt-6">
          <ResponsiveGrid base={1} md={2} lg={3} xl={3} gap={4}>
            {songs.map((s) => {
              const best = bestScore(s)
              return (
                <Card key={s.id} interactive padded={false} onClick={() => nav(`/songs/${s.id}`)} aria-label={`Open ${s.title}`}>
                  <div className="p-3 pb-0"><SongArt peaks={s.peaks} /></div>
                  <div className="p-4">
                    <h3 className="truncate text-body font-semibold">{s.title}</h3>
                    <p className="truncate text-meta text-fg-2">{s.artist ?? 'Unknown artist'}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5 font-mono text-micro tabular-nums text-fg-2">
                        <span className="surface-2 rounded-full px-2 py-0.5">{Math.round(s.bpm)} BPM</span>
                        <span className="surface-2 rounded-full px-2 py-0.5">{s.keyGuess}</span>
                        {best !== null && <span className="surface-2 rounded-full px-2 py-0.5">Best {best}</span>}
                        {!!coverCounts[s.id] && <span className="surface-2 rounded-full px-2 py-0.5">{coverCounts[s.id]} {coverCounts[s.id] === 1 ? 'cover' : 'covers'}</span>}
                      </div>
                      <IconButton
                        icon={<Trash2 />}
                        variant="ghost"
                        size={44}
                        className="-my-2 -mr-2 shrink-0"
                        aria-label={`Delete ${s.title}`}
                        onClick={(e) => { e.stopPropagation(); setDel(s) }}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                </Card>
              )
            })}
          </ResponsiveGrid>
        </Stagger>
      )}

      {storage && songs && songs.length > 0 && (
        <Reveal className="mt-8 max-w-[480px]">
          <p className="flex justify-between text-meta text-fg-2">
            <span>Songs on this device</span>
            <span className="font-mono tabular-nums">{formatBytes(storage.songsBytes)}{storage.quotaBytes ? ` of ${formatBytes(storage.quotaBytes)}` : ''}</span>
          </p>
          {storage.quotaBytes && <ProgressBar value={Math.max(0.01, used / 100)} className="mt-2" label="Storage used by songs" />}
        </Reveal>
      )}

      <ImportSheet file={file} onClose={() => setFile(null)} onAdded={(s) => { setFile(null); void refresh(); nav(`/songs/${s.id}`) }} />

      <Sheet open={!!del} onClose={() => setDel(null)} title="Delete this song?">
        <p className="text-body text-fg-2">{del?.title} and its practice history will be removed from this device. Takes already saved to your Voice Archive are kept.</p>
        <div className="mt-5 flex gap-3">
          <Button variant="surface" className="min-w-0 flex-1" onClick={() => setDel(null)}>Keep it</Button>
          <Button className="min-w-0 flex-1" icon={<Trash2 />} onClick={async () => { if (del) await deleteSong(del.id); setDel(null); void refresh() }}>Delete</Button>
        </div>
      </Sheet>
    </Screen>
  )
}
