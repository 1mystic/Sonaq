import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Mic2, Music2, Pause, Play } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Reveal, Screen, Select, TopBar } from '@/ui'
import { useSettings } from '@/store'
import { contourToNotes, notesToPhrases } from '@/songs/dsp'
import type { Song } from '@/songs/types'
import { CoverList } from './CoverList'
import { LearnPath } from './LearnPath'
import { LyricsEditor } from './LyricsEditor'
import { usePlayerState } from './Transport'
import { fmtTime } from './format'
import { usePosition, useRun, useSongPlayer } from './useStudio'

export function SongMeta({ song }: { song: Song }) {
  return (
    <>
      {song.artist && <span className="text-meta text-fg-2">{song.artist}</span>}
      <Badge>{Math.round(song.bpm)} BPM</Badge>
      <Badge>{song.keyGuess}</Badge>
      <Badge>{fmtTime(song.durationSec)}</Badge>
    </>
  )
}

export function learnSummary(song: Song): { steps: number; best: number; lyrics: 'none' | 'plain' | 'synced' } {
  const steps = new Set<string>()
  let best = 0
  for (const p of Object.values(song.practice ?? {})) {
    best = Math.max(best, p.bestScore)
    for (const t of p.takes) steps.add(t.step)
  }
  const lyrics = song.lyricsTimed?.length ? 'synced' : song.lyrics?.trim() ? 'plain' : 'none'
  return { steps: steps.size, best, lyrics }
}

export default function SongLearn() {
  const { id } = useParams()
  const nav = useNavigate()
  const { song, update, player, buffer, loading, error } = useSongPlayer(id)
  if (loading || !song || !player) {
    return (
      <Screen>
        <TopBar title="Learn this song" backTo={id ? `/songs/${id}` : '/songs'} />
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
  return <Learn song={song} update={update} player={player} buffer={buffer} />
}

interface LearnProps {
  song: Song
  update: (p: Partial<Song> | ((s: Song) => Partial<Song>)) => void
  player: NonNullable<ReturnType<typeof useSongPlayer>['player']>
  buffer: AudioBuffer | null
}

function Learn({ song, update, player, buffer }: LearnProps) {
  const [params] = useSearchParams()
  const [coverKey, setCoverKey] = useState(0)
  const latency = useSettings((s) => s.latencyOffsetMs)
  const pState = usePlayerState(player)
  const pos = usePosition(player)
  const run = useRun(player, latency)
  const sections = song.sections
  const [selectedId, setSelectedId] = useState(sections[0].id)
  const coverRequest = params.get('step') === 'cover' ? 1 : 0

  const contour = song.referenceContour
  const phrases = useMemo(() => (contour ? notesToPhrases(contourToNotes(contour.track, contour.hz)) : []), [contour])

  return (
    <Screen>
      <TopBar title={song.title} backTo={`/songs/${song.id}`} meta={<SongMeta song={song} />} className="mb-4" />

      <div className="sticky top-0 z-20 -mx-5 mb-5 border-b border-line bg-bg/85 px-5 py-2 backdrop-blur md:-mx-8 md:px-8 lg:-mx-10 lg:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void player.toggle()}
            disabled={run.running}
            aria-label={pState.playing ? 'Pause' : 'Play'}
            className="interactive-accent bg-accent inline-flex size-11 shrink-0 items-center justify-center rounded-full text-on-accent shadow-glow active:scale-[0.97] disabled:opacity-50"
          >
            {pState.playing ? <Pause className="size-5 fill-current" aria-hidden /> : <Play className="size-5 translate-x-0.5 fill-current" aria-hidden />}
          </button>
          <div className="font-mono text-meta tabular-nums" aria-live="off">
            {fmtTime(pos)} <span className="text-fg-3">/ {fmtTime(song.durationSec)}</span>
          </div>
          <div className="ml-auto w-[160px] sm:w-[220px]">
            <Select
              aria-label="Section"
              size="sm"
              value={selectedId}
              onChange={(v) => { setSelectedId(v); const s = sections.find((x) => x.id === v); if (s) player.seek(s.start) }}
              options={sections.map((s) => ({ value: s.id, label: s.name }))}
            />
          </div>
        </div>
      </div>

      <Reveal>
        <LearnPath song={song} update={update} player={player} state={pState} position={pos} run={run} sections={sections} selectedId={selectedId} onSelect={setSelectedId} songBuffer={buffer} onCoverSaved={() => setCoverKey((k) => k + 1)} coverRequest={coverRequest} />
      </Reveal>

      <Reveal className="mt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-section font-semibold">Lyrics</h2>
          <Link to={`/songs/${song.id}/lyrics`}><Button variant="surface" icon={<Mic2 />}>Open Lyrics Studio</Button></Link>
        </div>
        <LyricsEditor song={song} update={update} player={player} state={pState} position={pos} phrases={phrases} />
      </Reveal>

      <div className="mt-5">
        <CoverList songId={song.id} refreshKey={coverKey} />
      </div>
    </Screen>
  )
}
