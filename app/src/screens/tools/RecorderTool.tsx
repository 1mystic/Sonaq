import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mic, Pause, Play, Square, Trash2 } from 'lucide-react'
import { ConsoleButton, ConsolePanel, IconButton, Led, LedReadout, PitchTrace, Reveal, Screen, TopBar, cn } from '@/ui'
import { resumeAudio, startRecording, usePitch } from '@/audio'

interface Take { id: number; url: string; sec: number; at: number }
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export default function RecorderTool() {
  const nav = useNavigate()
  const [recording, setRecording] = useState(false)
  const [takes, setTakes] = useState<Take[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [playingId, setPlayingId] = useState<number | null>(null)
  const rec = useRef<{ stop(): Promise<Blob> } | null>(null)
  const startedAt = useRef(0)
  const audio = useRef<HTMLAudioElement | null>(null)
  const urls = useRef<string[]>([])
  const idc = useRef(1)
  const { frame, history } = usePitch(recording)
  const [center, setCenter] = useState(60)

  useEffect(() => {
    if (frame?.midi != null) setCenter((c) => (Math.abs(frame.midi! - c) > 8 ? Math.round(frame.midi!) : c))
  }, [frame])

  useEffect(() => {
    if (!recording) return
    const t = setInterval(() => setElapsed((performance.now() - startedAt.current) / 1000), 200)
    return () => clearInterval(t)
  }, [recording])

  useEffect(() => () => {
    void rec.current?.stop()
    audio.current?.pause()
    urls.current.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  const start = async () => {
    setError(null)
    audio.current?.pause(); setPlayingId(null)
    try {
      await resumeAudio()
      rec.current = await startRecording()
      startedAt.current = performance.now()
      setElapsed(0)
      setRecording(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start recording.')
    }
  }
  const stop = async () => {
    const r = rec.current
    rec.current = null
    setRecording(false)
    if (!r) return
    const sec = (performance.now() - startedAt.current) / 1000
    const blob = await r.stop()
    const url = URL.createObjectURL(blob)
    urls.current.push(url)
    setTakes((t) => [{ id: idc.current++, url, sec, at: Date.now() }, ...t])
  }
  const play = (t: Take) => {
    if (playingId === t.id) { audio.current?.pause(); setPlayingId(null); return }
    audio.current?.pause()
    const a = new Audio(t.url)
    a.onended = () => setPlayingId((id) => (id === t.id ? null : id))
    audio.current = a
    setPlayingId(t.id)
    void a.play().catch(() => setPlayingId(null))
  }
  const del = (t: Take) => {
    if (playingId === t.id) { audio.current?.pause(); setPlayingId(null) }
    URL.revokeObjectURL(t.url)
    urls.current = urls.current.filter((u) => u !== t.url)
    setTakes((l) => l.filter((x) => x.id !== t.id))
  }

  const level = recording && frame ? Math.min(1, Math.sqrt(frame.rms) * 2.2) : 0
  const SEGS = 16
  const lit = Math.round(level * SEGS)

  return (
    <Screen>
      <TopBar title="Recorder" onBack={() => nav('/tools')} />
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <Reveal><ConsolePanel className="mt-4">
        <div className="flex items-center justify-between">
          <LedReadout value={fmt(elapsed)} />
          <span className="flex items-center gap-2 text-micro uppercase text-fg-2"><Led color="amber" on={recording} label="Recording" />{recording ? 'Rec' : 'Ready'}</span>
        </div>
        <div className="mt-5 flex h-8 items-end gap-1 rounded-md bg-black/40 p-2 shadow-inset" role="meter" aria-label="Input level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
          {Array.from({ length: SEGS }, (_, i) => (
            <span key={i} className={cn('h-full flex-1 rounded-[2px]', i < lit ? (i > SEGS * 0.8 ? 'bg-off' : i > SEGS * 0.6 ? 'bg-near' : 'bg-led-green') : 'bg-white/10')} />
          ))}
        </div>
        <div className="mt-6 flex justify-center">
          <ConsoleButton icon={recording ? <Square className="fill-current" /> : <Mic />} label={recording ? 'Stop' : 'Record'} active={recording} onClick={() => void (recording ? stop() : start())} />
        </div>
        {error && <p className="mt-4 text-center text-meta text-off" role="alert">{error}</p>}
      </ConsolePanel></Reveal>

      <div>
      {recording && (
        <Reveal className="mt-8 lg:mt-4">
          <h2 className="mb-4 text-section font-semibold">Pitch</h2>
          <PitchTrace frames={history} now={frame?.t ?? performance.now()} minMidi={Math.max(24, center - 12)} maxMidi={Math.min(96, center + 12)} height={200} className="rounded-xl" />
        </Reveal>
      )}

      <Reveal className="mt-8 lg:mt-4">
        <h2 className="mb-4 text-section font-semibold">Takes</h2>
        {takes.length === 0 ? (
          <p className="surface-1 rounded-lg p-4 text-meta text-fg-2">Your takes stay in this session only. Leave the screen and they are gone, so nothing is stored.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {takes.map((t, i) => (
              <li key={t.id} className="surface-1 flex items-center gap-3 rounded-lg p-3">
                <IconButton variant={playingId === t.id ? 'accent' : 'surface'} icon={playingId === t.id ? <Pause className="fill-current" /> : <Play className="fill-current" />} aria-label={playingId === t.id ? 'Pause take' : `Play take ${takes.length - i}`} onClick={() => play(t)} />
                <div className="min-w-0 flex-1">
                  <p className="text-body font-semibold">Take {takes.length - i}</p>
                  <p className="font-mono text-meta tabular-nums text-fg-2">{fmt(t.sec)} · {new Date(t.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <IconButton variant="ghost" icon={<Trash2 />} aria-label={`Delete take ${takes.length - i}`} onClick={() => del(t)} />
              </li>
            ))}
          </ul>
        )}
      </Reveal>
      </div>
      </div>
    </Screen>
  )
}
