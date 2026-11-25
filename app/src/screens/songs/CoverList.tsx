import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Pause, Play, Share2, Trash2, Wand2 } from 'lucide-react'
import { getAudioContext } from '@/audio'
import { ShareSheet, coverCardData } from '@/share'
import { deleteCover, getCoverBlob, listCovers, shareOrDownload, type SavedCover } from '@/cover'
import { Button, Card, IconButton, Reveal, Sheet, useToast } from '@/ui'
import { fmtTime } from './format'

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'cover'
}

export function CoverList({ songId, refreshKey }: { songId: string; refreshKey: number }) {
  const { toast } = useToast()
  const [covers, setCovers] = useState<SavedCover[]>([])
  const [playing, setPlaying] = useState<string | null>(null)
  const [del, setDel] = useState<SavedCover | null>(null)
  const [sharing, setSharing] = useState<SavedCover | null>(null)
  const audio = useRef<{ el: HTMLAudioElement; url: string } | null>(null)

  const stop = useCallback(() => {
    if (audio.current) {
      audio.current.el.pause()
      URL.revokeObjectURL(audio.current.url)
      audio.current = null
    }
    setPlaying(null)
  }, [])

  const refresh = useCallback(async () => {
    try { setCovers(await listCovers(songId)) } catch { setCovers([]) }
  }, [songId])
  useEffect(() => { void refresh() }, [refresh, refreshKey])
  useEffect(() => stop, [stop])

  const play = async (c: SavedCover) => {
    if (playing === c.id) { stop(); return }
    stop()
    try {
      const blob = await getCoverBlob(c.id)
      if (!blob) throw new Error('missing')
      const url = URL.createObjectURL(blob)
      const el = new Audio(url)
      el.onended = stop
      audio.current = { el, url }
      setPlaying(c.id)
      await el.play()
    } catch {
      stop()
      toast('Could not play this cover.', 'warn')
    }
  }

  const exportIt = async (c: SavedCover) => {
    try {
      const blob = await getCoverBlob(c.id)
      if (!blob) throw new Error('missing')
      await shareOrDownload(blob, `${slugify(c.title)}.${c.format}`)
    } catch {
      toast('Could not export this cover.', 'warn')
    }
  }

  if (!covers.length) return null
  return (
    <Reveal>
      <Card>
        <h2 className="flex items-center gap-2 text-section font-semibold"><Wand2 className="size-5 text-flare" aria-hidden />My covers</h2>
        <p className="mt-1 text-meta text-fg-3">Tuned in your own voice, saved on this device.</p>
        <ul className="mt-3 space-y-2">
          {covers.map((c) => (
            <li key={c.id} className="surface-2 flex items-center gap-2 rounded-xl p-2 pl-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-semibold">{c.title}</p>
                <p className="font-mono text-micro text-fg-3 tabular-nums">
                  {fmtTime(c.durationSec)} · in tune {Math.round(c.inTuneBefore)}% to {Math.round(c.inTuneAfter)}% · {new Date(c.createdAt).toLocaleDateString()}
                </p>
              </div>
              <IconButton icon={playing === c.id ? <Pause /> : <Play />} variant="surface" size={44} aria-label={`${playing === c.id ? 'Pause' : 'Play'} ${c.title}`} onClick={() => void play(c)} />
              <IconButton icon={<Share2 />} variant="ghost" size={44} aria-label={`Share card for ${c.title}`} onClick={() => { stop(); setSharing(c) }} />
              <IconButton icon={<Download />} variant="ghost" size={44} aria-label={`Export ${c.title}`} onClick={() => void exportIt(c)} />
              <IconButton icon={<Trash2 />} variant="ghost" size={44} aria-label={`Delete ${c.title}`} onClick={() => setDel(c)} />
            </li>
          ))}
        </ul>
      </Card>
      <ShareSheet
        open={!!sharing}
        onClose={() => setSharing(null)}
        data={sharing ? coverCardData({ title: sharing.title.replace(/ cover$/i, ''), inTuneBefore: sharing.inTuneBefore, inTuneAfter: sharing.inTuneAfter }) : null}
        getAudio={sharing ? async () => {
          const blob = await getCoverBlob(sharing.id)
          if (!blob) return null
          return getAudioContext().decodeAudioData(await blob.arrayBuffer())
        } : undefined}
      />
      <Sheet open={!!del} onClose={() => setDel(null)} title="Delete this cover?">
        <p className="text-body text-fg-2">{del?.title} will be removed from this device. This cannot be undone.</p>
        <div className="mt-5 flex gap-3">
          <Button variant="surface" className="min-w-0 flex-1" onClick={() => setDel(null)}>Keep it</Button>
          <Button
            className="min-w-0 flex-1"
            icon={<Trash2 />}
            onClick={async () => {
              if (del) { if (playing === del.id) stop(); await deleteCover(del.id).catch(() => undefined) }
              setDel(null)
              void refresh()
            }}
          >
            Delete
          </Button>
        </div>
      </Sheet>
    </Reveal>
  )
}
