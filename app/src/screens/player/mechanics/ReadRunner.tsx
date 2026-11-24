import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Mic, Play, Square, Volume2 } from 'lucide-react'
import { hasVoice, speak, stopSpeaking, usePitch, useRecorder } from '@/audio'
import { comfortableOf } from '@/engine'
import { useUser } from '@/store'
import { Button, Chip, cn } from '@/ui'
import { BCP47, LiveTrace, MicProblem, RepDots, traceRange, type RunnerProps } from '../shared'

export default function ReadRunner({ exercise, mech, onFinish, onProgress }: RunnerProps<'read'>) {
  const profile = useUser((s) => s.profile)
  const lines = mech.lines
  const lang = BCP47[exercise.language ?? 'en'] ?? 'en-US'
  const canSpeak = typeof window !== 'undefined' && hasVoice(lang)
  const [i, setI] = useState(0)
  const [attempted, setAttempted] = useState<Set<number>>(new Set())
  const [listening, setListening] = useState(false)
  const rec = useRecorder()
  const pitch = usePitch(listening && mech.showPitch)
  const [clips, setClips] = useState<Record<number, string>>({})
  const clipsRef = useRef(clips)
  clipsRef.current = clips
  const audio = useRef<HTMLAudioElement | null>(null)
  const range = useMemo(() => traceRange(comfortableOf(profile)), [profile])
  const line = lines[i]

  useEffect(() => () => {
    stopSpeaking()
    audio.current?.pause()
    Object.values(clipsRef.current).forEach((u) => URL.revokeObjectURL(u))
  }, [])

  const mark = (k: number) => setAttempted((s) => new Set(s).add(k))
  const toggleMic = async () => {
    if (listening) {
      setListening(false)
      if (mech.record) {
        const b = await rec.stop()
        if (b) setClips((c) => ({ ...c, [i]: URL.createObjectURL(b) }))
      }
      mark(i)
    } else {
      setListening(true)
      if (mech.record) await rec.start()
    }
  }
  const play = () => {
    const u = clips[i]
    if (!u) return
    audio.current?.pause()
    audio.current = new Audio(u)
    void audio.current.play()
  }
  const go = (k: number) => {
    if (listening) return
    stopSpeaking()
    setI(k)
  }
  const next = () => {
    const a = new Set(attempted).add(i)
    setAttempted(a)
    onProgress(a.size / lines.length)
    if (i + 1 >= lines.length) {
      const pct = Math.round((a.size / lines.length) * 100)
      onFinish({ score: pct, metrics: { completedPct: pct } })
    } else go(i + 1)
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <p className="text-meta text-fg-2 text-center font-mono">Line {i + 1} of {lines.length}</p>
      <div className="surface-1 border-line rounded-2xl border p-5 text-center">
        <p lang={exercise.language} className="text-title leading-snug font-semibold">{line.text}</p>
        {line.romanization && <p className="text-body text-fg mt-2">{line.romanization}</p>}
        {line.ipa && <p className="text-meta text-fg-2 mt-1 font-mono">/{line.ipa.replace(/^\/|\/$/g, '')}/</p>}
        {line.translation && <p className="text-meta text-fg-2 mt-3">{line.translation}</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {line.focus && <Chip>Focus: {line.focus}</Chip>}
          {line.direction && <Chip className="italic">{line.direction}</Chip>}
        </div>
      </div>

      {mech.showPitch && listening && <LiveTrace getFrames={pitch.getHistory} height={160} {...range} />}
      {pitch.error && <MicProblem error={pitch.error} onRetry={() => void pitch.start()} />}
      {rec.error && <MicProblem error={rec.error} onRetry={() => void rec.start()} />}

      <div className="flex flex-wrap items-center justify-center gap-3">
        {canSpeak && <Button variant="surface" icon={<Volume2 />} onClick={() => speak(line.text, lang, 0.9)} aria-label="Hear this line spoken">Hear it</Button>}
        {(mech.record || mech.showPitch) && (
          <Button variant={listening ? 'white' : 'accent'} icon={listening ? <Square /> : <Mic />} onClick={() => void toggleMic()}>
            {listening ? 'Stop' : mech.record ? 'Record' : 'Try it'}
          </Button>
        )}
        {clips[i] && !listening && <Button variant="surface" icon={<Play />} onClick={play}>Play back</Button>}
      </div>
      {!canSpeak && <p className="text-meta text-fg-2 text-center">No voice for this language on your device, so read from the text and romanization.</p>}

      <div className="mt-auto flex items-center gap-3 pt-2">
        <Button variant="surface" icon={<ChevronLeft />} onClick={() => go(i - 1)} disabled={i === 0 || listening} aria-label="Previous line" />
        <Button variant="accent" full className={cn(listening && 'opacity-60')} onClick={next} disabled={listening} icon={i + 1 >= lines.length ? undefined : <ChevronRight />}>
          {i + 1 >= lines.length ? 'Finish' : 'Next line'}
        </Button>
      </div>
      <RepDots total={lines.length} current={i} />
    </div>
  )
}
