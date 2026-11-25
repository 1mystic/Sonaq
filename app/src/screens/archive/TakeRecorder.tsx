import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { resumeAudio, startRecording, usePitch } from '@/audio'
import { saveTake } from '@/archive'
import type { Take, TakeKind } from '@/archive'
import { Button, Chip, MicButton, PitchTrace, SegmentedControl, Sheet, cn, useRecordTips, useToast } from '@/ui'
import { fmtDur } from './bits'

export interface TakeRecorderProps {
  /** Initial kind (default 'singing'). */
  defaultKind?: TakeKind
  /** Show the Singing/Speaking switch (default true). */
  showKindSwitch?: boolean
  /** Prompt chip text; when omitted a rotating prompt for the kind is shown. Pass null to hide. */
  prompt?: string | null
  exerciseId?: string
  targetNote?: string
  /** Extra tags preselected in the save sheet. */
  tags?: string[]
  /** Called after the take is saved and analysed. */
  onSaved?: (take: Take) => void
  /** Called when the Singing/Speaking switch changes. */
  onKindChange?: (k: TakeKind) => void
  className?: string
}

const SPEAKING_PROMPTS = [
  'Read this sentence: "The harbour lights came on one by one, and the whole town seemed to exhale."',
  'Read this sentence: "I would rather take the slow road home than miss the way the evening smells of rain."',
  'Read this sentence: "Every great idea starts as a quiet question that someone decides to say out loud."',
  'Read this sentence: "On Saturday we planted three olive trees, argued about the fence, and ate far too much bread."',
  'Read this sentence: "Could you walk me through it once more, slowly, from the very beginning?"',
  'Tell a thirty second story about your favourite meal.',
]
const SINGING_PROMPTS = ['Hold a comfortable note', 'Sing a phrase you love', 'Sing a slow siren from low to high', 'Hum a tune you know']
const TAGS = ['warm-up', 'practice', 'song', 'speech', 'favourite']

export function TakeRecorder({ defaultKind = 'singing', showKindSwitch = true, prompt, exerciseId, targetNote, tags: tagsProp, onSaved, onKindChange, className }: TakeRecorderProps) {
  const { toast } = useToast()
  const { confirmRecording } = useRecordTips()
  const [kind, setKind] = useState<TakeKind>(defaultKind)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<{ blob: Blob; sec: number } | null>(null)
  const [title, setTitle] = useState('')
  const [tags, setTags] = useState<string[]>(tagsProp ?? [])
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState(0)
  const [promptIdx, setPromptIdx] = useState(() => Math.floor(Math.random() * 4))
  const rec = useRef<{ stop(): Promise<Blob> } | null>(null)
  const startedAt = useRef(0)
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
  useEffect(() => () => { void rec.current?.stop() }, [])

  const list = kind === 'speaking' ? SPEAKING_PROMPTS : SINGING_PROMPTS
  const shownPrompt = prompt === undefined ? list[promptIdx % list.length] : prompt

  const start = async () => {
    setError(null)
    void resumeAudio() // keep the audio unlock inside the tap
    if (!(await confirmRecording({ kind: kind === 'speaking' ? 'speak' : 'sing' }))) return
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
    if (sec < 1) { toast('That was very short. Try a longer take.', 'warn'); return }
    setTitle('')
    setNotes('')
    setTags(tagsProp ?? [])
    setPending({ blob, sec })
  }
  const save = async () => {
    if (!pending) return
    setSaving(true)
    setProgress(0)
    try {
      const take = await saveTake(pending.blob, { kind, title, tags, notes: notes.trim() || undefined, durationSec: pending.sec, exerciseId, targetNote }, setProgress)
      setPending(null)
      toast('Saved to your archive', 'ok')
      onSaved?.(take)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save the recording.', 'warn')
    } finally {
      setSaving(false)
    }
  }

  const level = recording && frame ? Math.min(1, Math.sqrt(frame.rms) * 2.2) : 0
  const SEGS = 20
  const lit = Math.round(level * SEGS)

  return (
    <div className={cn('flex flex-col items-center gap-4 text-center', className)}>
      {showKindSwitch && (
        <SegmentedControl
          aria-label="Recording type"
          className="w-full max-w-[280px]"
          value={kind === 'exercise' ? 'singing' : kind}
          onChange={(k) => { if (!recording) { setKind(k as TakeKind); onKindChange?.(k as TakeKind) } }}
          options={[{ value: 'singing', label: 'Singing' }, { value: 'speaking', label: 'Speaking' }]}
        />
      )}
      {shownPrompt && (
        <button type="button" onClick={() => setPromptIdx((i) => i + 1)} disabled={recording || prompt !== undefined} className="interactive surface-2 max-w-[560px] rounded-xl px-4 py-2 text-meta text-fg-2 disabled:pointer-events-none" aria-label="Show another prompt">
          {shownPrompt}
        </button>
      )}
      <MicButton active={recording} onClick={() => void (recording ? stop() : start())} label={recording ? 'Stop recording' : 'Start recording'} />
      <p className="font-mono text-title tabular-nums" aria-live="off">{fmtDur(elapsed)}</p>
      <div className="flex h-6 w-full max-w-[420px] items-end gap-1" role="meter" aria-label="Input level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
        {Array.from({ length: SEGS }, (_, i) => (
          <span key={i} className={cn('h-full flex-1 rounded-[2px]', i < lit ? (i > SEGS * 0.8 ? 'bg-off' : i > SEGS * 0.6 ? 'bg-near' : 'bg-ok') : 'bg-line')} />
        ))}
      </div>
      {recording && (
        <PitchTrace frames={history} now={frame?.t ?? performance.now()} minMidi={Math.max(24, center - 12)} maxMidi={Math.min(96, center + 12)} height={180} className="w-full rounded-xl" />
      )}
      {error && <p className="text-meta text-off" role="alert">{error}</p>}
      <p className="text-micro text-fg-3">Recordings stay on this device and are not part of cloud sync.</p>

      <Sheet open={!!pending} onClose={() => !saving && setPending(null)} title="Save this take">
        <div className="space-y-4 text-left">
          <label className="block">
            <span className="text-meta text-fg-2">Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Optional, we will name it for you" maxLength={80} className="field mt-1 h-12 w-full rounded-md px-3 text-body" />
          </label>
          <div>
            <span className="text-meta text-fg-2">Tags</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {[...new Set([...TAGS, ...tags])].map((t) => (
                <Chip key={t} selected={tags.includes(t)} onClick={() => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))}>{t}</Chip>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="text-meta text-fg-2">Notes</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={500} className="field mt-1 w-full rounded-md p-3 text-body" />
          </label>
          {saving && (
            <p className="flex items-center gap-2 text-meta text-fg-2" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Analysing your voice, {Math.round(progress * 100)}%
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="surface" full disabled={saving} onClick={() => setPending(null)}>Discard</Button>
            <Button full loading={saving} onClick={() => void save()}>Save and analyse</Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

export default TakeRecorder
