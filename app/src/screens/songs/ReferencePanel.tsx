import { useRef, useState } from 'react'
import { AlertCircle, AudioLines, FileAudio, Mic, Wand2 } from 'lucide-react'
import { Badge, Button, Card, SegmentedControl } from '@/ui'
import { useUser } from '@/store'
import { checkRange, contourFromHum, contourFromMix, contourFromStem } from '@/songs/analysis'
import { midiName } from '@/songs/dsp'
import type { SongPlayer } from '@/songs/player'
import type { ContourSource, ReferenceContour, Song } from '@/songs/types'
import type { useRun } from './useStudio'
import { fmtTime } from './format'

type Run = ReturnType<typeof useRun>

const LABEL: Record<ContourSource, string> = { stem: 'Vocal stem', hum: 'Hummed by you', mix: 'From the mix (approximate)' }

export interface ReferencePanelProps {
  song: Song
  update: (p: Partial<Song>) => void
  player: SongPlayer
  mono: { data: Float32Array; sr: number } | null
  run: Run
  range: { from: number; to: number; label: string }
  onTranspose: (v: number) => void
}

export function ReferencePanel({ song, update, player, mono, run, range, onTranspose }: ReferencePanelProps) {
  const profile = useUser((s) => s.profile)
  const [tab, setTab] = useState<ContourSource>(song.referenceContour?.source ?? 'mix')
  const [busy, setBusy] = useState<string | null>(null)
  const [pct, setPct] = useState(0)
  const [err, setErr] = useState<string | null>(null)
  const stemInput = useRef<HTMLInputElement>(null)
  const c = song.referenceContour
  const fit = checkRange(c, profile)
  const voicedPct = c ? Math.round((c.track.filter((v) => v !== null).length / Math.max(1, c.track.length)) * 100) : 0

  const setContour = (next: ReferenceContour) => update({ referenceContour: next })

  const onStem = async (f: File) => {
    setErr(null)
    setBusy('Reading the stem')
    setPct(0)
    try {
      const next = await contourFromStem(f, setPct)
      if (next.track.filter((v) => v !== null).length < 20) throw new Error('No clear singing was found in that file. Try an acapella or isolated vocal.')
      setContour(next)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not read that file.')
    } finally {
      setBusy(null)
    }
  }

  const onMix = async () => {
    if (!mono) return
    setErr(null)
    setBusy('Looking for the melody')
    setPct(0)
    try {
      const next = await contourFromMix(mono.data, mono.sr, setPct)
      if (next.track.filter((v) => v !== null).length < 20) throw new Error('No clear melody was found in the mix. Try humming it instead.')
      setContour(next)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Extraction failed.')
    } finally {
      setBusy(null)
    }
  }

  const onHum = () => {
    if (run.running) return run.stop()
    setErr(null)
    void run.start({
      from: range.from,
      to: range.to,
      rate: Math.min(1, player.state.rate),
      mode: 'along',
      preroll: 2,
      onDone: (r) => {
        const voiced = r.frames.filter((f) => f.midi !== null).length
        if (voiced < 15) { setErr('We did not hear enough humming. Try again a little louder.'); return }
        setContour(contourFromHum(r.frames, song.durationSec, song.referenceContour))
      },
    })
  }

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-section font-semibold">Reference melody</h2>
        {c && <Badge tone={c.approximate ? 'near' : 'ok'}>{c.approximate ? 'Approximate' : LABEL[c.source]}</Badge>}
      </div>
      <p className="mt-1 text-meta text-fg-2">
        {c ? `${LABEL[c.source]}. ${voicedPct}% of the song has a melody line.` : 'No melody yet. Pick a source below.'}
      </p>

      <SegmentedControl
        className="mt-4"
        aria-label="Melody source"
        value={tab}
        onChange={setTab}
        options={[{ value: 'stem', label: 'Stem' }, { value: 'hum', label: 'Hum it' }, { value: 'mix', label: 'From mix' }]}
      />

      <div className="mt-4 text-meta text-fg-2">
        {tab === 'stem' && (
          <>
            <p>Best quality. Import a vocal stem or acapella of this song. We read the melody from the clean voice.</p>
            <input ref={stemInput} type="file" accept="audio/*" className="sr-only" aria-label="Choose a vocal stem file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onStem(f); e.target.value = '' }} />
            <Button className="mt-3" variant="surface" icon={<FileAudio />} disabled={!!busy} onClick={() => stemInput.current?.click()}>Choose stem file</Button>
          </>
        )}
        {tab === 'hum' && (
          <>
            <p>Good quality. Wear headphones, then hum or sing the melody once while the song plays. Your pitch becomes the reference for <span className="text-fg">{range.label}</span> ({fmtTime(range.from)} to {fmtTime(range.to)}).</p>
            <Button className="mt-3" variant={run.running ? 'surface' : 'accent'} icon={<Mic />} disabled={!!busy} onClick={onHum}>
              {run.running ? 'Stop humming' : `Hum ${range.label}`}
            </Button>
          </>
        )}
        {tab === 'mix' && (
          <>
            <p>Best effort. We look for the strongest pitch line in the full mix. Busy mixes confuse it, so expect gaps and the odd wrong note.</p>
            <Button className="mt-3" variant="surface" icon={<Wand2 />} disabled={!!busy || !mono} onClick={() => void onMix()}>Extract again</Button>
          </>
        )}
      </div>

      {busy && (
        <p className="mt-3 flex items-center gap-2 text-meta text-fg-2" aria-live="polite">
          <AudioLines className="size-4 animate-pulse" aria-hidden /> {busy} {Math.round(pct * 100)}%
        </p>
      )}
      {(err || run.error) && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-meta text-off">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {err ?? run.error}
        </p>
      )}

      {fit && (
        <div className="surface-2 mt-4 rounded-xl p-3 text-meta">
          <p className="font-mono text-micro text-fg-3 tabular-nums">
            Song {midiName(fit.songLow)} to {midiName(fit.songHigh)} · You {midiName(fit.comfLow)} to {midiName(fit.comfHigh)}
          </p>
          <p className="mt-1 text-fg-2">{fit.message}</p>
          {fit.suggestedTranspose !== song.transposeSemis && (
            <Button className="mt-2" size="sm" variant="surface" onClick={() => onTranspose(fit.suggestedTranspose)}>
              Use {fit.suggestedTranspose > 0 ? '+' : ''}{fit.suggestedTranspose} semitones
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}
