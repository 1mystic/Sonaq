import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronRight, Library, Mic, Music2 } from 'lucide-react'
import { Card, PageHeader, Reveal, Screen, SectionHeader, Stagger } from '@/ui'
import { useTakes } from '@/archive'
import { listSongs } from '@/songs/db'
import type { Song } from '@/songs/types'
import { CARD_HOVER } from './core/fx'
import { cn } from '@/ui'

const ITEMS = [
  { to: '/archive', icon: <Library />, title: 'Voice Archive', desc: 'Every take you record, with pitch review and progress over time.' },
  { to: '/songs', icon: <Music2 />, title: 'Song Studio', desc: 'Learn the songs you love, phrase by phrase, in your own range.' },
]

/** Hub for creating: record a take, review the archive, learn a song. */
export default function Studio() {
  const nav = useNavigate()
  const { takes } = useTakes({ sort: 'newest' })
  const [songs, setSongs] = useState<Song[]>([])
  useEffect(() => { void listSongs().then(setSongs).catch(() => setSongs([])) }, [])
  const recent = takes.slice(0, 3)
  const recentSongs = songs.slice(0, 3)
  return (
    <Screen>
      <PageHeader title="Studio" subtitle="Record yourself, review your takes and learn songs." />
      <Reveal className="mt-4">
        <button type="button" onClick={() => nav('/archive')} className="block w-full text-left lg:max-w-[920px]">
          <Card variant="glow" className={cn('rounded-2xl border border-transparent p-5', CARD_HOVER)}>
            <div className="flex items-center gap-4">
              <span className="bg-accent text-on-accent inline-flex size-14 shrink-0 items-center justify-center rounded-full shadow-glow [&>svg]:size-6"><Mic aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-title font-bold">Record a take</h2>
                <p className="text-meta text-fg-2 mt-1">Sing, listen back and save it to your archive.</p>
              </div>
              <ArrowRight className="text-fg-2 size-5 shrink-0" aria-hidden />
            </div>
          </Card>
        </button>
      </Reveal>
      <Stagger className="mt-6 grid gap-3 md:grid-cols-2 lg:max-w-[920px] md:gap-4" itemClassName="h-full">
        {ITEMS.map((t) => (
          <div key={t.to} className="h-full">
            <button type="button" onClick={() => nav(t.to)} className={cn('surface-1 flex h-full w-full items-start gap-4 rounded-lg border border-transparent p-4 text-left', CARD_HOVER)}>
              <span className="surface-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{t.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="text-body block font-semibold">{t.title}</span>
                <span className="text-meta text-fg-2 block">{t.desc}</span>
              </span>
            </button>
          </div>
        ))}
      </Stagger>
      {(recent.length > 0 || recentSongs.length > 0) && (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:max-w-[920px] md:gap-4">
          {recent.length > 0 && (
            <Reveal>
              <SectionHeader title="Recent takes" />
              <ul className="space-y-2">
                {recent.map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => nav(`/archive/${t.id}`)} className={cn('surface-1 flex w-full items-center gap-3 rounded-lg border border-transparent p-3 text-left', CARD_HOVER)}>
                      <span className="surface-2 inline-flex size-10 shrink-0 items-center justify-center rounded-md [&>svg]:size-5"><Mic aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="text-body block truncate font-semibold">{t.title}</span>
                        <span className="text-meta text-fg-2 block">{new Date(t.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · {Math.floor(t.durationSec / 60)}:{String(Math.round(t.durationSec % 60)).padStart(2, '0')}</span>
                      </span>
                      <ChevronRight className="text-fg-3 size-4 shrink-0" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
          {recentSongs.length > 0 && (
            <Reveal>
              <SectionHeader title="Your songs" />
              <ul className="space-y-2">
                {recentSongs.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => nav(`/songs/${s.id}`)} className={cn('surface-1 flex w-full items-center gap-3 rounded-lg border border-transparent p-3 text-left', CARD_HOVER)}>
                      <span className="surface-2 inline-flex size-10 shrink-0 items-center justify-center rounded-md [&>svg]:size-5"><Music2 aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="text-body block truncate font-semibold">{s.title}</span>
                        <span className="text-meta text-fg-2 block truncate">{s.artist ?? 'Unknown artist'} · {Math.round(s.bpm)} BPM</span>
                      </span>
                      <ChevronRight className="text-fg-3 size-4 shrink-0" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </div>
      )}
    </Screen>
  )
}
