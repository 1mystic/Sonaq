import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ExternalLink, Mic, Square, Undo2 } from 'lucide-react'
import { Button, Card, PitchTrace, Reveal, Screen, TopBar, useRecordTips, useToast } from '@/ui'
import { startPitch } from '@/audio/pitch'
import { KaraokeLines } from '@/screens/songs/KaraokeLines'
import { hasStamps, parseLrc, plainLines, type TimedLine } from '@/songs/lyrics'
import type { PitchFrame } from '@/types'
import { midiToNote } from '@/ui/visuals/noteUtils'
import { watchUrl } from '@/connectors/link'
import { singStats } from '@/connectors/stats'
import { useConnectors } from '@/connectors/store'
import { useYtPlayer } from '@/connectors/useYtPlayer'

interface SavedLyrics { text: string; lines: TimedLine[]; synced: boolean }
const lyKey = (id: string) => `sonaq-yt-lyrics-${id}`
function loadLyrics(id: string): SavedLyrics | null {
  try { const v = JSON.parse(localStorage.getItem(lyKey(id)) ?? 'null'); return v && Array.isArray(v.lines) ? v : null } catch { return null }
}

export default function Sing() {
  const { videoId = '' } = useParams()
  const meta = useConnectors((s) => s.meta[videoId])
  const noteTrack = useConnectors((s) => s.noteTrack)
  const { confirmRecording } = useRecordTips()
  const { toast } = useToast()
  const box = useRef<HTMLDivElement>(null)
  const source = useMemo(() => ({ videoId }), [videoId])
  const p = useYtPlayer({ container: box, source, enabled: !!videoId, onTrack: noteTrack })
  const title = p.track?.title ?? meta?.title ?? 'Sing along'

  /* ---- mic + pitch (free singing, no targets) ---- */
  const [micOn, setMicOn] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const framesRef = useRef<PitchFrame[]>([])
  const midisRef = useRef<(number | null)[]>([])
  const [view, setView] = useState<{ frames: PitchFrame[]; now: number }>({ frames: [], now: 0 })
  const [stats, setStats] = useState(() => singStats([]))

  const stopMic = useCallback(() => { stopRef.current?.(); stopRef.current = null; setMicOn(false) }, [])
  useEffect(() => stopMic, [stopMic])
  useEffect(() => {
    if (!micOn) return
    const a = window.setInterval(() => setView({ frames: framesRef.current.slice(), now: performance.now() }), 50)
    const b = window.setInterval(() => setStats(singStats(midisRef.current)), 600)
    return () => { window.clearInterval(a); window.clearInterval(b) }
  }, [micOn])
  const startMic = async () => {
    if (!(await confirmRecording({ kind: 'sing' }))) return
    try {
      framesRef.current = []; midisRef.current = []
      stopRef.current = await startPitch((f) => {
        framesRef.current.push(f); if (framesRef.current.length > 700) framesRef.current.shift()
        midisRef.current.push(f.midi); if (midisRef.current.length > 30000) midisRef.current.shift()
      })
      setMicOn(true)
    } catch { toast('Microphone is not available. Check the permission.', 'warn') }
  }
  const lo = stats.lowMidi ?? 48
  const hi = stats.highMidi ?? 72

  /* ---- lyrics: paste, then tap to sync against the player clock ---- */
  const [ly, setLy] = useState<SavedLyrics | null>(() => loadLyrics(videoId))
  const [draft, setDraft] = useState('')
  const [syncIdx, setSyncIdx] = useState<number | null>(null)
  const [stamps, setStamps] = useState<number[]>([])
  const [editing, setEditing] = useState(false)
  const save = (v: SavedLyrics | null) => { setLy(v); if (v) localStorage.setItem(lyKey(videoId), JSON.stringify(v)); else localStorage.removeItem(lyKey(videoId)) }
  const saveDraft = () => {
    const text = draft.trim()
    if (!text) return
    if (hasStamps(text)) { const lines = parseLrc(text); save({ text, lines, synced: lines.length > 0 }) }
    else save({ text, lines: plainLines(text).map((t) => ({ t: 0, text: t })), synced: false })
    setEditing(false)
  }
  const texts = ly ? ly.lines.map((l) => l.text) : []
  const tap = () => {
    if (syncIdx === null) return
    const next = [...stamps, Math.max(0, p.getTime())]
    if (next.length >= texts.length) {
      save({ text: ly!.text, synced: true, lines: texts.map((t, i) => ({ t: Math.round(next[i] * 1000) / 1000, text: t })) })
      setSyncIdx(null); setStamps([])
    } else { setStamps(next); setSyncIdx(next.length) }
  }
  const undo = () => { if (!stamps.length) return; setStamps(stamps.slice(0, -1)); setSyncIdx(stamps.length - 1) }

  const levels = [
    { k: 'Steadiness', v: stats.steadiness === null ? '--' : `${stats.steadiness}%` },
    { k: 'Range', v: stats.lowMidi === null ? '--' : `${midiToNote(lo)} to ${midiToNote(hi)}` },
    { k: 'Span', v: stats.lowMidi === null ? '--' : `${stats.semitones} st` },
    { k: 'Voiced', v: micOn ? `${stats.voicedPct}%` : '--' },
  ]

  return (
    <Screen>
      <TopBar title={title} subtitle={meta?.author || 'Sing with the track. Your voice stays on this device.'} />
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0">
          <div ref={box} className="relative aspect-video min-h-[200px] w-full min-w-[200px] overflow-hidden rounded-xl bg-black" />
          {p.error && <p className="mt-3 text-meta text-near" role="alert">This video cannot be played here. Open it on YouTube instead.</p>}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <a href={watchUrl({ videoId })} target="_blank" rel="noreferrer" className="interactive surface-2 inline-flex h-9 items-center gap-2 rounded-full px-4 text-meta font-semibold"><ExternalLink className="size-4" aria-hidden /> Watch on YouTube</a>
            <span className="text-micro text-fg-3">Playback by YouTube</span>
          </div>

          <Reveal className="mt-6">
            <Card>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-section font-semibold">Lyrics</h2>
                {ly && !editing && syncIdx === null && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="surface" onClick={() => { setStamps([]); setSyncIdx(0); p.play() }}>{ly.synced ? 'Re-sync' : 'Sync with taps'}</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setDraft(ly.text); setEditing(true) }}>Edit</Button>
                  </div>
                )}
              </div>

              {(!ly || editing) && (
                <div className="mt-3">
                  <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={6} aria-label="Paste lyrics" placeholder="Paste the lyrics here, one line per row. LRC timestamps work too." className="field w-full rounded-md p-3 text-body" />
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" onClick={saveDraft} disabled={!draft.trim()}>Save lyrics</Button>
                    {editing && <Button size="sm" variant="surface" onClick={() => setEditing(false)}>Cancel</Button>}
                    {ly && editing && <Button size="sm" variant="ghost" onClick={() => { save(null); setEditing(false); setDraft('') }}>Remove</Button>}
                  </div>
                </div>
              )}

              {ly && !editing && syncIdx !== null && (
                <div className="mt-4 text-center">
                  <p className="text-meta text-fg-2">Play the song, then tap as each line begins ({syncIdx + 1} of {texts.length}).</p>
                  <p className="my-4 text-title font-bold text-balance">{texts[syncIdx]}</p>
                  <div className="flex justify-center gap-2">
                    <Button size="lg" onClick={tap}>Tap: line starts now</Button>
                    <Button size="lg" variant="surface" icon={<Undo2 />} onClick={undo} disabled={!stamps.length} aria-label="Undo last tap" />
                    <Button size="lg" variant="ghost" onClick={() => { setSyncIdx(null); setStamps([]) }}>Cancel</Button>
                  </div>
                </div>
              )}

              {ly && !editing && syncIdx === null && (ly.synced
                ? <KaraokeLines lines={ly.lines} nowSec={p.time} variant="inline" className="mt-3" />
                : <ul className="mt-3 max-h-60 space-y-1 overflow-y-auto text-body text-fg-2">{texts.map((t, i) => <li key={i}>{t}</li>)}</ul>)}
            </Card>
          </Reveal>
        </div>

        <Reveal className="min-w-0">
          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-section font-semibold">Your voice</h2>
              <Button size="sm" variant={micOn ? 'surface' : 'accent'} icon={micOn ? <Square /> : <Mic />} onClick={micOn ? stopMic : startMic}>{micOn ? 'Stop mic' : 'Start mic'}</Button>
            </div>
            <PitchTrace frames={view.frames} now={view.now} minMidi={Math.min(48, lo - 4)} maxMidi={Math.max(72, hi + 4)} height={220} className="mt-4 rounded-lg" />
            {!micOn && <p className="mt-3 text-meta text-fg-2">Start the mic to see your pitch as you sing along. There are no targets, just your own steadiness and range.</p>}
            <dl className="mt-4 grid grid-cols-2 gap-3">
              {levels.map((l) => (
                <div key={l.k} className="surface-2 rounded-lg p-3">
                  <dt className="text-micro uppercase text-fg-2">{l.k}</dt>
                  <dd className="mt-1 font-mono text-section font-bold tabular-nums">{l.v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-micro text-fg-3">Steadiness is how little your pitch wobbles inside each note. Wear headphones so the song does not leak into the mic.</p>
          </Card>
        </Reveal>
      </div>
    </Screen>
  )
}
