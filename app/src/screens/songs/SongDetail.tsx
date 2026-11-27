import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Flag, GraduationCap, Music2, Mic2, Pencil, Scissors, Trash2, Wand2 } from 'lucide-react'
import { Button, Card, Chip, EmptyState, Reveal, Screen, SegmentedControl, TopBar, TwoPane } from '@/ui'
import { useSettings } from '@/store'
import type { Song, SongSection } from '@/songs/types'
import { CoverList } from './CoverList'
import { ReferencePanel } from './ReferencePanel'
import { Transport, usePlayerState } from './Transport'
import { Waveform, type WaveMode } from './Waveform'
import { SECTION_NAMES, fmtTime } from './format'
import { usePosition, useRun, useSongPlayer } from './useStudio'
import { SongMeta, learnSummary } from './SongLearn'

export default function SongDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { song, update, player, mono, buffer, loading, error } = useSongPlayer(id)

  if (loading || !song || !player) {
    return (
      <Screen>
        <TopBar title="Song Studio" backTo="/songs" />
        {error ? (
          <Card className="mx-auto mt-8 max-w-[520px]">
            <EmptyState icon={<Music2 />} title="Could not open this song" body={error} action={<Button onClick={() => nav('/songs')}>Back to library</Button>} />
          </Card>
        ) : (
          <p className="mt-10 text-center text-meta text-fg-2" aria-live="polite">Opening song...</p>
        )}
      </Screen>
    )
  }
  return <Studio song={song} update={update} player={player} mono={mono} buffer={buffer} />
}

interface StudioProps {
  song: Song
  update: (p: Partial<Song> | ((s: Song) => Partial<Song>)) => void
  player: NonNullable<ReturnType<typeof useSongPlayer>['player']>
  mono: ReturnType<typeof useSongPlayer>['mono']
  buffer: AudioBuffer | null
}

function Studio({ song, update, player, mono }: StudioProps) {
  const nav = useNavigate()
  const latency = useSettings((s) => s.latencyOffsetMs)
  const pState = usePlayerState(player)
  const pos = usePosition(player)
  const run = useRun(player, latency)
  const [mode, setMode] = useState<WaveMode>('seek')
  const [renaming, setRenaming] = useState(false)
  const [selectedId, setSelectedId] = useState(song.sections[0].id)
  const [pendingA, setPendingA] = useState<number | null>(null)

  const sections = song.sections
  const selected = sections.find((s) => s.id === selectedId) ?? sections[0]
  const selIdx = sections.findIndex((s) => s.id === selected.id)

  const setSections = useCallback((next: SongSection[]) => update({ sections: next }), [update])

  const mark = (t: number) => {
    const s = sections.find((x) => t >= x.start && t < x.end)
    if (!s || t - s.start < 1 || s.end - t < 1) return
    const used = new Set(sections.map((x) => x.name))
    const name = SECTION_NAMES.find((n) => !used.has(n)) ?? `Section ${sections.length + 1}`
    const fresh: SongSection = { id: `s${Date.now().toString(36)}`, name, start: t, end: s.end }
    const next = sections.flatMap((x) => (x.id === s.id ? [{ ...x, name: x.name === 'Whole song' ? 'Intro' : x.name, end: t }, fresh] : [x]))
    setSections(next)
    setSelectedId(fresh.id)
  }
  const rename = (name: string) => setSections(sections.map((x) => (x.id === selected.id ? { ...x, name } : x)))
  const removeMarker = () => {
    if (selIdx <= 0) return
    const prev = sections[selIdx - 1]
    setSections(sections.filter((x) => x.id !== selected.id).map((x) => (x.id === prev.id ? { ...x, end: selected.end } : x)))
    setSelectedId(prev.id)
  }

  const loopPoint = (t: number) => {
    if (pendingA === null) { setPendingA(t); return }
    const a = Math.min(pendingA, t)
    const b = Math.max(pendingA, t)
    setPendingA(null)
    if (b - a >= 0.5) player.setLoop(a, b)
  }
  const toggleLoop = () => {
    if (pState.loop) player.setLoop(null)
    else player.setLoop(selected.start, selected.end)
  }
  const setTranspose = (v: number) => {
    const t = Math.max(-6, Math.min(6, v))
    player.setTranspose(t)
    update({ transposeSemis: t })
  }

  const wholeOnly = sections.length === 1
  const rangeLabel = wholeOnly ? 'the whole song' : selected.name
  const loopLabel = useMemo(() => (pState.loop ? `${fmtTime(pState.loop.a)} to ${fmtTime(pState.loop.b)}` : undefined), [pState.loop])

  const main = (
    <div className="flex h-full flex-col gap-4">
      <Reveal>
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-section font-semibold">Waveform</h2>
            <SegmentedControl
              aria-label="Tap action"
              className="w-full sm:w-[320px]"
              value={mode}
              onChange={(m) => { setMode(m); setPendingA(null) }}
              options={[{ value: 'seek', label: 'Seek' }, { value: 'mark', label: 'Sections' }, { value: 'loop', label: 'A-B loop' }]}
            />
          </div>
          <p className="mt-2 text-meta text-fg-2" aria-live="polite">
            {mode === 'seek' && 'Tap to jump anywhere. Tapping inside a section selects it.'}
            {mode === 'mark' && 'Tap the waveform to split the song at that point, then name the section below.'}
            {mode === 'loop' && (pendingA === null ? 'Tap the start of the part to loop (A).' : `A set at ${fmtTime(pendingA)}. Tap the end (B).`)}
          </p>
          <div className="mt-3">
            <Waveform
              peaks={song.peaks}
              duration={song.durationSec}
              sections={sections}
              selectedId={selected.id}
              loop={pState.loop}
              pendingA={pendingA}
              position={pos}
              mode={mode}
              onSeek={(t) => player.seek(t)}
              onMark={mark}
              onLoopPoint={loopPoint}
              onSelectSection={setSelectedId}
            />
          </div>

          <div className="mt-4">
            <p className="flex items-center gap-2 text-meta text-fg-2">
              <Flag className="size-4" aria-hidden />
              Section
              <span className="font-mono text-fg tabular-nums">{fmtTime(selected.start)} to {fmtTime(selected.end)}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Choose a section">
              {sections.map((s) => (
                <Chip key={s.id} title={`${fmtTime(s.start)} to ${fmtTime(s.end)}`} selected={s.id === selected.id} onClick={() => { setSelectedId(s.id); player.seek(s.start) }}>{s.name}</Chip>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Chip icon={<Pencil />} selected={renaming} onClick={() => setRenaming((v) => !v)}>Rename</Chip>
              {selIdx > 0 && <Chip icon={<Scissors />} onClick={removeMarker}>Merge with previous</Chip>}
              {pState.loop && <Chip icon={<Trash2 />} onClick={() => { player.setLoop(null); setPendingA(null) }}>Clear loop</Chip>}
            </div>
            {renaming && (
              <div className="surface-2 mt-3 rounded-xl p-3">
                <p className="mb-2 text-micro text-fg-3">Name for this section</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Name this section">
                  {SECTION_NAMES.map((n) => (
                    <Chip key={n} selected={selected.name === n} onClick={() => rename(n)}>{n}</Chip>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      </Reveal>

      <Reveal className="flex-1">
        <Card className="flex h-full flex-col justify-center">
          <Transport
            player={player}
            state={pState}
            position={pos}
            duration={song.durationSec}
            transpose={song.transposeSemis}
            onTranspose={setTranspose}
            onToggleLoop={toggleLoop}
            loopLabel={loopLabel}
            disabled={run.running}
          />
        </Card>
      </Reveal>
    </div>
  )

  const aside = (
    <>
      <Reveal>
        <ReferencePanel
          song={song}
          update={update}
          player={player}
          mono={mono}
          run={run}
          range={{ from: selected.start, to: selected.end, label: rangeLabel }}
          onTranspose={setTranspose}
        />
      </Reveal>
      <CoverList songId={song.id} refreshKey={0} />
      <Reveal className="flex-1">
        <LearnCard song={song} />
      </Reveal>
    </>
  )

  return (
    <Screen>
      <TopBar title={song.title} backTo="/songs" meta={<SongMeta song={song} />} className="mb-4" />
      <Reveal>
        <div className="bg-accent mb-5 flex flex-wrap items-center gap-3 rounded-2xl p-4 shadow-glow sm:p-5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/40" aria-hidden><Wand2 className="size-5" /></span>
          <div className="min-w-[min(100%,240px)] flex-1">
            <p className="text-body font-semibold">Cover Studio</p>
            <p className="text-meta opacity-80">Sing it once. Sonaq auto-tunes it in your own voice, adds harmonies and saves an MP3, all on your device.</p>
          </div>
          <Button variant="white" size="sm" icon={<Wand2 />} onClick={() => nav(`/songs/${song.id}/learn?step=cover`)}>Record a cover</Button>
        </div>
      </Reveal>
      <TwoPane main={main} aside={aside} sticky={false} stretch />
    </Screen>
  )
}

function LearnCard({ song }: { song: Song }) {
  const sum = learnSummary(song)
  return (
    <Card className="flex h-full flex-col">
      <h2 className="flex items-center gap-2 text-section font-semibold"><GraduationCap className="size-5 text-flare" aria-hidden />Learn this song</h2>
      <p className="mt-1 text-meta text-fg-2">Six guided steps from listening to a full take, plus lyrics and covers.</p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="surface-2 rounded-xl px-2 py-2.5"><dt className="text-micro text-fg-3">Steps</dt><dd className="font-mono text-body font-semibold tabular-nums">{sum.steps}/6</dd></div>
        <div className="surface-2 rounded-xl px-2 py-2.5"><dt className="text-micro text-fg-3">Best</dt><dd className="font-mono text-body font-semibold tabular-nums">{sum.best ? Math.round(sum.best) : '--'}</dd></div>
        <div className="surface-2 rounded-xl px-2 py-2.5"><dt className="text-micro text-fg-3">Lyrics</dt><dd className="text-body font-semibold capitalize">{sum.lyrics}</dd></div>
      </dl>
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <Link to={`/songs/${song.id}/learn`} className="min-w-0 flex-1"><Button className="w-full whitespace-nowrap" icon={<GraduationCap />}>Start learning</Button></Link>
        <Link to={`/songs/${song.id}/lyrics`} className="min-w-0 flex-1"><Button variant="surface" className="w-full whitespace-nowrap" icon={<Mic2 />}>Sync lyrics</Button></Link>
      </div>
    </Card>
  )
}
