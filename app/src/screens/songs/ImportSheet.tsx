import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Check, ChevronDown, Music2 } from 'lucide-react'
import { Button, ProgressBar, Sheet, StatTile } from '@/ui'
import { useUser } from '@/store'
import { analyzeSong, checkRange, decodeSongFile, type AnalysisResult, type DecodedSong } from '@/songs/analysis'
import { newSongId, requestPersistence, saveNewSong } from '@/songs/db'
import { midiName } from '@/songs/dsp'
import type { RangeFit, Song } from '@/songs/types'
import { titleFromFile } from './format'

export interface ImportSheetProps {
  file: File | null
  onClose: () => void
  onAdded: (song: Song) => void
}

export function ImportSheet({ file, onClose, onAdded }: ImportSheetProps) {
  const profile = useUser((s) => s.profile)
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [stage, setStage] = useState('Decoding')
  const [progress, setProgress] = useState(0)
  const [res, setRes] = useState<AnalysisResult | null>(null)
  const [fit, setFit] = useState<RangeFit | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const decoded = useRef<DecodedSong | null>(null)

  useEffect(() => {
    if (!file) return
    let dead = false
    setTitle(titleFromFile(file.name))
    setArtist('')
    setRes(null)
    setFit(null)
    setError(null)
    setProgress(0.02)
    setStage('Decoding')
    ;(async () => {
      try {
        const d = await decodeSongFile(file)
        if (dead) return
        decoded.current = d
        setStage('Tempo')
        const r = await analyzeSong(d, { onProgress: (f, st) => { if (!dead) { setProgress(0.05 + f * 0.95); if (st) setStage(st) } } })
        if (dead) return
        setRes(r)
        setFit(checkRange(r.contour, profile))
        setProgress(1)
      } catch (e) {
        if (!dead) setError(e instanceof Error ? e.message : 'Could not analyse this file.')
      }
    })()
    return () => { dead = true }
    // profile intentionally read once per import
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file])

  const add = async () => {
    if (!file || !res || !decoded.current) return
    setSaving(true)
    try {
      const dur = decoded.current.buffer.duration
      const song: Song = {
        id: newSongId(),
        title: title.trim() || 'Untitled song',
        artist: artist.trim() || undefined,
        addedAt: Date.now(),
        durationSec: dur,
        bpm: res.bpm,
        beatOffsetSec: res.beatOffsetSec,
        keyGuess: res.keyGuess,
        sections: [{ id: 's1', name: 'Whole song', start: 0, end: dur }],
        referenceContour: res.contour,
        transposeSemis: fit?.suggestedTranspose ?? 0,
        practice: {},
        peaks: res.peaks,
        mime: file.type || 'audio/mpeg',
        sizeBytes: file.size,
      }
      await saveNewSong(song, file)
      void requestPersistence()
      onAdded(song)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this song. Your device may be out of space.')
      setSaving(false)
    }
  }

  const done = !!res
  return (
    <Sheet open={!!file} onClose={onClose} title="Import song">
      <div className="space-y-5">
        <details className="surface-2 group rounded-xl p-4 text-meta">
          <summary className="interactive flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-fg">
            Where to get tracks
            <ChevronDown className="size-4 shrink-0 text-fg-2 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-fg-2">
            <li>Songs you bought: iTunes, Amazon or Bandcamp downloads.</li>
            <li>Free and Creative Commons music: Free Music Archive, ccMixter, Internet Archive audio.</li>
            <li>Karaoke and backing track stores that sell files.</li>
            <li>Your own recordings.</li>
          </ul>
          <p className="mt-3 text-fg-3">Only import audio you own or have rights to use. You can also share a file to Sonaq from Files, WhatsApp or Drive.</p>
        </details>

        <div className="grid gap-3">
          <label className="block text-meta text-fg-2">
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="field mt-1 h-12 w-full rounded-md px-4 text-body text-fg" maxLength={80} />
          </label>
          <label className="block text-meta text-fg-2">
            Artist (optional)
            <input value={artist} onChange={(e) => setArtist(e.target.value)} className="field mt-1 h-12 w-full rounded-md px-4 text-body text-fg" maxLength={80} />
          </label>
        </div>

        {error ? (
          <div role="alert" className="surface-2 flex items-start gap-3 rounded-xl p-4 text-meta">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-off" aria-hidden />
            <span>{error}</span>
          </div>
        ) : !done ? (
          <div aria-live="polite">
            <p className="mb-2 flex items-center justify-between text-meta text-fg-2">
              <span>{stage === 'Melody' ? 'Looking for the melody (approximate)' : stage === 'Decoding' ? 'Decoding audio' : `Analysing ${stage.toLowerCase()}`}</span>
              <span className="font-mono tabular-nums">{Math.round(progress * 100)}%</span>
            </p>
            <ProgressBar value={progress} label="Analysis progress" />
            <p className="mt-2 text-meta text-fg-3">This happens on your device. Nothing is uploaded.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <StatTile value={Math.round(res.bpm)} label="BPM" />
              <StatTile value={res.keyGuess} label="Key (estimate)" />
              <StatTile value={fit ? `${midiName(fit.songLow)} to ${midiName(fit.songHigh)}` : 'Not found'} label="Melody range" />
              <StatTile value={fit ? `${fit.suggestedTranspose > 0 ? '+' : ''}${fit.suggestedTranspose} st` : '0 st'} label="Suggested transpose" />
            </div>
            <div className="surface-2 flex items-start gap-3 rounded-xl p-4 text-meta">
              {fit ? <Check className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden /> : <Music2 className="mt-0.5 size-5 shrink-0 text-fg-2" aria-hidden />}
              <span>
                {fit
                  ? `${fit.message} The melody was pulled from the full mix, so it is approximate. You can improve it with a vocal stem or by humming it.`
                  : 'No clear melody could be extracted from the mix. After import you can hum the melody or add a vocal stem to build a reference.'}
              </span>
            </div>
            {res.tempoConfidence < 0.25 && <p className="text-meta text-fg-3">The tempo was hard to pin down, so the beat grid may be off.</p>}
          </div>
        )}

        <div className="flex gap-3">
          <Button variant="surface" className="min-w-0 flex-1" onClick={onClose}>Cancel</Button>
          <Button className="min-w-0 flex-1" disabled={!done || saving} loading={saving} onClick={() => void add()}>Add to library</Button>
        </div>
      </div>
    </Sheet>
  )
}
