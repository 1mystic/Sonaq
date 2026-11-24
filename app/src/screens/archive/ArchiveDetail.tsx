import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Download, Pause, Play, Star, Trash2 } from 'lucide-react'
import { deleteTake, exportTake, getTake, subscribeArchive, updateTake, useTakes } from '@/archive'
import type { Take } from '@/archive'
import { Button, Card, Chip, EmptyState, Reveal, Screen, SectionHeader, SegmentedControl, Sheet, StatTile, Tag, TopBar, TwoPane, useToast } from '@/ui'
import { PitchChart, Waveform, fmtDate, fmtDur, useTakeAudio } from './bits'

const RATES = ['0.75', '1', '1.25'] as const

export default function ArchiveDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { toast } = useToast()
  const [take, setTake] = useState<Take | null | undefined>(undefined)
  const [compare, setCompare] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [tagInput, setTagInput] = useState('')
  const audio = useTakeAudio(take ?? null)
  const { takes } = useTakes({ kind: take?.kind, sort: 'newest' })

  useEffect(() => {
    let live = true
    const load = () => void getTake(id).then((t) => { if (live) setTake(t ?? null) }).catch(() => live && setTake(null))
    load()
    const off = subscribeArchive(load)
    return () => { live = false; off() }
  }, [id])
  useEffect(() => { if (take) { setTitle(take.title); setNotes(take.notes ?? '') } }, [take?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (take === undefined) return <Screen><TopBar title="Take" onBack={() => nav('/archive')} /></Screen>
  if (take === null) {
    return (
      <Screen>
        <TopBar title="Take" onBack={() => nav('/archive')} />
        <EmptyState title="Recording not found" body="It may have been deleted, or it was recorded on another device." action={<Button onClick={() => nav('/archive')}>Back to archive</Button>} />
      </Screen>
    )
  }

  const a = take.analysis
  const prev = takes.filter((t) => t.id !== take.id && t.createdAt < take.createdAt && t.analysis?.pitch)[0] ?? null
  const patch = (p: Partial<Take>) => void updateTake(take.id, p)
  const addTag = () => {
    const t = tagInput.trim().toLowerCase()
    if (t && !take.tags.includes(t)) patch({ tags: [...take.tags, t] })
    setTagInput('')
  }
  const stat = (v: string | number | null | undefined, label: string) => <StatTile key={label} value={v ?? 'n/a'} label={label} />

  const stats = !a ? [] : take.kind === 'speaking'
    ? [
        stat(a.speech?.syllablesPerMin ?? null, 'Syllables/min (est.)'),
        stat(a.speech?.pauseCount, 'Pauses'),
        stat(a.speech ? `${a.speech.pitchSdSemitones} st` : null, 'Pitch variety'),
        stat(`${a.voicedPct}%`, 'Voiced'),
      ]
    : [
        stat(a.pitch ? `${a.pitch.medianNote}` : null, 'Median note'),
        stat(a.pitch ? `${Math.round(a.pitch.spanSemitones)} st` : null, 'Range span'),
        stat(a.stabilityCents != null ? `${Math.round(a.stabilityCents)}c` : null, 'Stability'),
        stat(a.inTunePct != null ? `${a.inTunePct}%` : null, 'In tune'),
        stat(a.vibrato ? `${a.vibrato.rateHz} Hz` : 'None', 'Vibrato'),
        stat(`${a.loudness.dynamicRangeDb} dB`, 'Dynamic range'),
      ]

  const main = (
    <div className="space-y-6">
      <Reveal>
        <Card className="space-y-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => void audio.toggle()} aria-label={audio.playing ? 'Pause' : 'Play'} className="bg-accent inline-flex size-14 shrink-0 items-center justify-center rounded-full text-on-accent shadow-glow active:scale-[0.97]">
              {audio.playing ? <Pause className="size-6 fill-current" /> : <Play className="size-6 fill-current" />}
            </button>
            <div className="min-w-0 flex-1">
              <input
                type="range" min={0} max={Math.max(1, take.durationSec)} step={0.05} value={Math.min(audio.time, take.durationSec)}
                onChange={(e) => void audio.seek(parseFloat(e.target.value))} aria-label="Seek" className="w-full accent-[var(--color-flare)]"
              />
              <p className="font-mono text-meta tabular-nums text-fg-2">{fmtDur(audio.time)} / {fmtDur(take.durationSec)}</p>
            </div>
            <SegmentedControl aria-label="Playback speed" className="hidden sm:flex" value={String(audio.rate) as (typeof RATES)[number]} onChange={(v) => audio.setRate(parseFloat(v))} options={RATES.map((r) => ({ value: r, label: `${r}x` }))} />
          </div>
          <SegmentedControl aria-label="Playback speed" className="sm:hidden" value={String(audio.rate) as (typeof RATES)[number]} onChange={(v) => audio.setRate(parseFloat(v))} options={RATES.map((r) => ({ value: r, label: `${r}x` }))} />
          {a && <Waveform take={take} time={audio.time} onSeek={(s) => void audio.seek(s)} />}
        </Card>
      </Reveal>

      {a && take.kind !== 'speaking' || a?.pitch ? (
        <Reveal>
          <SectionHeader title="Pitch" />
          <PitchChart take={take} compare={compare ? prev : null} time={audio.time} onSeek={(s) => void audio.seek(s)} />
          {prev && (
            <label className="mt-3 flex items-center gap-2 text-meta text-fg-2">
              <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="size-4 accent-[var(--color-flare)]" />
              Compare with previous take ({fmtDate(prev.createdAt)}), shown dashed
            </label>
          )}
        </Reveal>
      ) : null}

      <Reveal>
        <SectionHeader title="Feedback" />
        {take.feedback?.length ? (
          <ul className="space-y-3">
            {take.feedback.map((f, i) => (
              <li key={i} className="surface-1 rounded-lg p-4">
                <div className="flex items-center gap-2">
                  <span className={f.tone === 'strength' ? 'text-ok' : 'text-near'} aria-hidden>●</span>
                  <p className="text-body font-semibold">{f.title}</p>
                  <span className="ml-auto text-micro uppercase text-fg-3">{f.tone === 'strength' ? 'Strength' : 'Tip'}</span>
                </div>
                <p className="mt-1 text-meta text-fg-2">{f.detail}</p>
                {f.suggestedExerciseIds?.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {f.suggestedExerciseIds.map((eid) => <Button key={eid} size="sm" variant="surface" onClick={() => nav(`/exercise/${eid}`)}>Practice this</Button>)}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="surface-1 rounded-lg p-4 text-meta text-fg-2">{a ? 'No feedback for this take.' : 'This recording could not be analysed, but you can still listen to it.'}</p>
        )}
      </Reveal>
    </div>
  )

  const aside = (
    <>
      <Reveal>
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Tag zone={take.kind === 'singing' ? 'chest' : take.kind === 'speaking' ? 'mix' : 'head'}>{take.kind[0].toUpperCase() + take.kind.slice(1)}</Tag>
            <span className="text-meta text-fg-2">{fmtDate(take.createdAt)}</span>
            <button type="button" aria-pressed={!!take.favorite} aria-label={take.favorite ? 'Remove from favourites' : 'Add to favourites'} onClick={() => patch({ favorite: !take.favorite })} className="interactive ml-auto inline-flex size-10 items-center justify-center rounded-full">
              <Star className={take.favorite ? 'size-5 fill-current text-flare' : 'size-5'} />
            </button>
          </div>
          <label className="block">
            <span className="text-meta text-fg-2">Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && title !== take.title && patch({ title: title.trim() })} maxLength={80} className="field mt-1 h-12 w-full rounded-md px-3 text-body" />
          </label>
          <div>
            <span className="text-meta text-fg-2">Tags</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {take.tags.map((t) => <Chip key={t} selected onClick={() => patch({ tags: take.tags.filter((x) => x !== t) })} aria-label={`Remove tag ${t}`}>{t}</Chip>)}
              <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTag()} onBlur={addTag} placeholder="Add tag" maxLength={24} className="field h-8 w-28 rounded-full px-3 text-meta" aria-label="Add tag" />
            </div>
          </div>
          <label className="block">
            <span className="text-meta text-fg-2">Notes</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (take.notes ?? '') && patch({ notes })} rows={3} maxLength={500} className="field mt-1 w-full rounded-md p-3 text-body" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="surface" full icon={<Download />} onClick={() => void exportTake(take.id).catch(() => toast('Could not download the recording.', 'warn'))}>Download</Button>
            <Button variant="surface" full icon={<Trash2 />} onClick={() => setConfirm(true)}>Delete</Button>
          </div>
          <p className="text-micro text-fg-3">Recordings stay on this device and are not included in cloud sync.</p>
        </Card>
      </Reveal>
      {stats.length > 0 && (
        <Reveal>
          <div className="grid grid-cols-2 gap-3">{stats}</div>
        </Reveal>
      )}
    </>
  )

  return (
    <Screen>
      <TopBar title={take.title} onBack={() => nav('/archive')} />
      <TwoPane main={main} aside={aside} className="mt-2" />
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Delete this recording?">
        <p className="text-meta text-fg-2">The audio and its analysis will be removed from this device. This cannot be undone.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="surface" full onClick={() => setConfirm(false)}>Keep it</Button>
          <Button full onClick={() => void deleteTake(take.id).then(() => { toast('Recording deleted', 'ok'); nav('/archive', { replace: true }) })}>Delete</Button>
        </div>
      </Sheet>
    </Screen>
  )
}
