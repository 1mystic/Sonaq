import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Heart, Mic, Pause, Play, ShieldCheck } from 'lucide-react'
import { requestPersist, storageEstimate, useTakes } from '@/archive'
import type { Take, TakeFilter } from '@/archive'
import { Button, Card, Chip, EmptyState, ResponsiveGrid, Reveal, Screen, SearchBar, SectionHeader, Stagger, Tag, TopBar, useToast } from '@/ui'
import { TakeRecorder } from './TakeRecorder'
import { LineChart, Sparkline, fmtBytes, fmtDate, fmtDur, keyMetric, useTakeAudio } from './bits'

type Filter = 'all' | 'singing' | 'speaking' | 'favorites'
const ZONE = { singing: 'chest', speaking: 'mix', exercise: 'head' } as const

function TakeCard({ take, onOpen }: { take: Take; onOpen: () => void }) {
  const audio = useTakeAudio(take)
  const metric = keyMetric(take)
  return (
    <Card interactive role="button" tabIndex={0} aria-label={`Open ${take.title}`} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()} className="flex h-full flex-col gap-3">
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-label={audio.playing ? 'Pause' : `Play ${take.title}`}
          onClick={(e) => { e.stopPropagation(); void audio.toggle() }}
          className="bg-accent inline-flex size-11 shrink-0 items-center justify-center rounded-full text-on-accent shadow-glow active:scale-[0.97]"
        >
          {audio.playing ? <Pause className="size-5 fill-current" /> : <Play className="size-5 fill-current" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words text-body font-semibold leading-snug">{take.title}</p>
          <p className="mt-0.5 text-meta text-fg-2">{fmtDate(take.createdAt)} · <span className="font-mono tabular-nums">{fmtDur(take.durationSec)}</span></p>
        </div>
        {take.favorite && <Heart className="mt-1 size-4 shrink-0 fill-current text-flare" aria-label="Favourite" />}
      </div>
      <Sparkline take={take} className="h-7 w-full" />
      <div className="mt-auto flex items-center justify-between gap-2">
        <Tag zone={ZONE[take.kind]}>{take.kind[0].toUpperCase() + take.kind.slice(1)}</Tag>
        {metric && <span className="min-w-0 text-right font-mono text-micro text-fg-2">{metric}</span>}
      </div>
    </Card>
  )
}

export default function Archive() {
  const nav = useNavigate()
  const { toast } = useToast()
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<NonNullable<TakeFilter['sort']>>('newest')
  const [q, setQ] = useState('')
  const { takes, loading, error } = useTakes(useMemo<TakeFilter>(() => ({
    kind: filter === 'singing' || filter === 'speaking' ? filter : 'all',
    favoritesOnly: filter === 'favorites',
    sort,
    search: q,
  }), [filter, sort, q]))
  const all = useTakes()
  const [storage, setStorage] = useState<{ usage: number; quota: number; persisted: boolean } | null>(null)
  useEffect(() => { void storageEstimate().then(setStorage).catch(() => setStorage(null)) }, [all.takes.length])

  const series = useMemo(() => {
    const asc = all.takes.filter((t) => t.analysis && t.kind !== 'speaking').sort((a, b) => a.createdAt - b.createdAt)
    const pts = (f: (t: Take) => number | null | undefined) =>
      asc.flatMap((t) => { const v = f(t); return v == null ? [] : [{ x: t.createdAt, y: Math.round(v * 10) / 10 }] })
    return {
      span: pts((t) => t.analysis!.pitch?.spanSemitones),
      stab: pts((t) => t.analysis!.stabilityCents),
      tune: pts((t) => t.analysis!.inTunePct),
    }
  }, [all.takes])

  const persist = async () => {
    const ok = await requestPersist()
    toast(ok ? 'Storage is now protected from automatic cleanup' : 'Your browser did not grant persistent storage', ok ? 'ok' : 'info')
    setStorage(await storageEstimate())
  }

  return (
    <Screen>
      <TopBar title="Voice Archive" />
      <Reveal>
        <Card variant="hero" className="mt-2 lg:p-8">
          <TakeRecorder onSaved={(t) => nav(`/archive/${t.id}`)} />
        </Card>
      </Reveal>

      <Reveal className="mt-8">
        <SectionHeader title="Your takes" />
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'singing', 'speaking', 'favorites'] as Filter[]).map((f) => (
            <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>{f === 'favorites' ? 'Favourites' : f[0].toUpperCase() + f.slice(1)}</Chip>
          ))}
          <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
          {(['newest', 'oldest', 'longest'] as const).map((s) => (
            <Chip key={s} selected={sort === s} onClick={() => setSort(s)}>{s[0].toUpperCase() + s.slice(1)}</Chip>
          ))}
        </div>
        <SearchBar className="mt-3 lg:max-w-[420px]" value={q} onChange={setQ} pillLabel={null} placeholder="Search titles, tags and notes" />
      </Reveal>

      <div className="mt-4">
        {error ? (
          <p className="surface-1 rounded-lg p-4 text-meta text-off" role="alert">{error}</p>
        ) : loading ? (
          <p className="text-meta text-fg-2">Loading your recordings</p>
        ) : takes.length === 0 ? (
          <Card className="mx-auto max-w-[560px]"><EmptyState icon={<Mic />} title={all.takes.length ? 'No takes match' : 'No recordings yet'} body={all.takes.length ? 'Try another filter or search.' : 'Record your first take above. We will analyse it and show how your voice grows over time.'} /></Card>
        ) : (
          <Stagger step={0.04} className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4" itemClassName="[&>*]:h-full">
            {takes.map((t) => <TakeCard key={t.id} take={t} onOpen={() => nav(`/archive/${t.id}`)} />)}
          </Stagger>
        )}
      </div>

      <Reveal className="mt-10">
        <SectionHeader title="Progress" />
        <ResponsiveGrid base={1} md={3}>
          <LineChart label="Range span" hint="Semitones between your lowest and highest notes" points={series.span} />
          <LineChart label="Stability" hint="Cents of drift on held notes, lower is steadier" points={series.stab} unit="¢" invert />
          <LineChart label="In tune" hint="Share of sung time within 25 cents" points={series.tune} unit="%" />
        </ResponsiveGrid>
        <div className="surface-1 mt-4 grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-4 gap-y-4 rounded-xl p-5 sm:grid-cols-[44px_minmax(0,1fr)_auto]">
          <span className="surface-2 flex size-11 items-center justify-center rounded-md text-violet" aria-hidden>
            <ShieldCheck className="size-5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-body font-semibold text-fg">Recordings stay on this device</p>
            <p className="text-meta text-fg-2 mt-0.5">Not included in cloud sync. Clearing browser data can remove them.</p>
            {storage && (
              <div className="mt-3 max-w-md">
                <div className="bg-ink-700 h-1.5 overflow-hidden rounded-full shadow-inset">
                  <div className="bg-accent h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, storage.quota ? (storage.usage / storage.quota) * 100 : 0))}%` }} />
                </div>
                <p className="text-micro text-fg-3 mt-1.5 font-mono">{fmtBytes(storage.usage)}{storage.quota ? ` of ${fmtBytes(storage.quota)} used` : ' used'}</p>
              </div>
            )}
          </div>
          <div className="col-span-2 sm:col-span-1 sm:justify-self-end">
            {storage && !storage.persisted && <Button size="md" variant="surface" className="w-full sm:w-auto" onClick={() => void persist()}>Protect storage</Button>}
            {storage?.persisted && <span className="text-meta text-ok inline-flex items-center gap-1.5"><ShieldCheck className="size-4" /> Protected</span>}
          </div>
        </div>
      </Reveal>
    </Screen>
  )
}
