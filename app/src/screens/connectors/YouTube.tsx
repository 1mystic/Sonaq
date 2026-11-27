import { useSyncExternalStore } from 'react'
import { ListMusic, Music2, Trash2 } from 'lucide-react'
import { Card, EmptyState, IconButton, Reveal, Screen, SectionHeader, Stagger, TopBar } from '@/ui'
import { LinkPaste } from '@/connectors/LinkPaste'
import { NowPlayer, Thumb } from '@/connectors/NowPlayer'
import { sourceKey, useConnectors } from '@/connectors/store'

const mq = () => window.matchMedia('(min-width: 1024px)')
function useIsLg() {
  return useSyncExternalStore((cb) => { const m = mq(); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) }, () => mq().matches, () => false)
}

export default function YouTube() {
  const lg = useIsLg()
  const lib = useConnectors((s) => s.library)
  const recent = useConnectors((s) => s.recent)
  const current = useConnectors((s) => s.current)
  const play = useConnectors((s) => s.play)
  const remove = useConnectors((s) => s.remove)
  const curKey = current ? sourceKey(current) : ''

  return (
    <Screen>
      <TopBar title="YouTube Music" subtitle="Paste a link and sing along. No sign-in needed." />
      <div className="mt-6 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)] xl:items-start xl:gap-10">
        <div className="min-w-0">
          <Reveal>
            <LinkPaste />
            <p className="mt-3 text-meta text-fg-2">Works with youtube.com, youtu.be, music.youtube.com, Shorts and playlist links. Playlists must be public or unlisted.</p>
          </Reveal>

          {!lg && <Reveal className="mt-8"><NowPlayer variant="page" /></Reveal>}

          <Reveal className="mt-8">
            <SectionHeader title="Saved links" />
            {lib.length === 0 ? (
              <Card><EmptyState icon={<Music2 />} title="Nothing saved yet" body="Songs and playlists you play are kept here on this device." /></Card>
            ) : (
              <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3" itemClassName="min-w-0">
                {lib.map((x) => (
                  <Card key={x.key} interactive padded={false} onClick={() => play(x.kind === 'playlist' ? { listId: x.id } : { videoId: x.id })} aria-label={`Play ${x.title || 'saved link'}`} className={'overflow-hidden ' + (x.key === curKey ? 'ring-1 ring-[var(--color-violet)]' : '')}>
                    {x.kind === 'video' ? <Thumb id={x.id} className="aspect-video w-full" /> : <span className="surface-2 flex aspect-video w-full items-center justify-center text-fg-2"><ListMusic className="size-8" strokeWidth={1.75} aria-hidden /></span>}
                    <div className="flex items-start gap-2 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-meta font-semibold">{x.title || (x.kind === 'playlist' ? 'Playlist' : 'YouTube video')}</p>
                        <p className="truncate text-micro text-fg-2">{x.kind === 'playlist' ? 'Playlist' : x.author || 'Video'}</p>
                      </div>
                      <IconButton icon={<Trash2 />} aria-label="Remove from saved" size={32} variant="ghost" onClick={(e) => { e.stopPropagation(); remove(x.key) }} />
                    </div>
                  </Card>
                ))}
              </Stagger>
            )}
          </Reveal>

          {recent.length > 0 && (
            <Reveal className="mt-8">
              <SectionHeader title="Recently played" />
              <div className="flex flex-col gap-2">
                {recent.slice(0, 8).map((t) => (
                  <button key={t.id} type="button" onClick={() => play({ videoId: t.id })} className="interactive surface-1 flex items-center gap-3 rounded-lg p-2 text-left">
                    <Thumb id={t.id} className="size-12 shrink-0 rounded-sm" />
                    <span className="min-w-0"><span className="block truncate text-meta font-semibold">{t.title}</span><span className="block truncate text-micro text-fg-2">{t.author}</span></span>
                  </button>
                ))}
              </div>
            </Reveal>
          )}
        </div>

        {lg && <aside className="min-w-0 lg:sticky lg:top-8"><NowPlayer variant="page" /></aside>}
      </div>
    </Screen>
  )
}
