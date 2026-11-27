import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, Check, ChevronRight, Ear, Headphones, Maximize2, Mic, Music, Play, Repeat2, Share2, Square, Turtle, Wand2, Waves } from 'lucide-react'
import { getAudioContext, midiToNote, playNote } from '@/audio'
import { ShareSheet, takeCardData } from '@/share'
import { getExercise } from '@/content'
import { Badge, Button, Card, Chip, PitchTrace, ProgressRing, Select, StatTile, cn, useToast } from '@/ui'
import type { PitchTarget } from '@/ui'
import { useSettings } from '@/store'
import { resolveLyrics } from '@/songs/lyrics'
import { beatTimes, contourToNotes, notesToPhrases } from '@/songs/analysis'
import { archiveAvailable, saveTakeToArchive } from '@/songs/archive-bridge'
import { scoreTake, type TakeReport } from '@/songs/feedback'
import type { PlayerState, SongPlayer } from '@/songs/player'
import type { LearnStep, Phrase, Song, SongSection } from '@/songs/types'
import type { CoverTake } from '@/cover'
import { CoverStudio } from './CoverStudio'
import { KaraokeLines } from './KaraokeLines'
import { Stage } from './Stage'
import type { RunResult, useRun } from './useStudio'
import { fmtTime } from './format'

type Run = ReturnType<typeof useRun>

interface StepDef {
  id: LearnStep
  label: string
  icon: typeof Ear
  title: string
  how: string
}

const STEPS: StepDef[] = [
  { id: 'listen', label: 'Listen', icon: Ear, title: 'Listen to the section', how: 'Loop this part and follow the guide line against the piano keys. Notice where the melody rises, falls and rests. No singing yet.' },
  { id: 'slow', label: 'Slow', icon: Turtle, title: 'Sing it slowly', how: 'Pick a gentle speed. The pitch stays the same. Sing along and aim your line at the bars.' },
  { id: 'echo', label: 'Echo', icon: Repeat2, title: 'Listen, then sing it back', how: 'The song plays one phrase, then it is your turn. Sing it back from memory against the guide.' },
  { id: 'along', label: 'Sing', icon: Music, title: 'Sing along with the track', how: 'The song plays with you. You get a short lead-in, then sing the whole section at full speed.' },
  { id: 'full', label: 'Full', icon: Waves, title: 'Sing the whole song', how: 'One pass from start to finish, no stopping. Afterwards you get a report for every phrase.' },
  { id: 'cover', label: 'Cover', icon: Wand2, title: 'Record a cover', how: 'Sing over the track at full speed. Sonaq then tunes it in your own voice, can add harmonies, and saves it as MP3. Headphones keep the backing out of your take.' },
]

const STAGE_KEY = 'sonaq-stage-auto'
function loadStageAuto(): boolean {
  try { return localStorage.getItem(STAGE_KEY) !== '0' } catch { return true }
}

export interface LearnPathProps {
  song: Song
  update: (p: Partial<Song> | ((s: Song) => Partial<Song>)) => void
  player: SongPlayer
  state: PlayerState
  position: number
  run: Run
  sections: SongSection[]
  selectedId: string
  onSelect: (id: string) => void
  songBuffer?: AudioBuffer | null
  onCoverSaved?: () => void
  /** Bump to jump straight to the Cover step (from the song page call to action). */
  coverRequest?: number
}

interface ReportState {
  r: TakeReport
  step: LearnStep
  label: string
  saved?: boolean
  cover?: CoverTake | null
  slow?: boolean
}

export function LearnPath({ song, update, player, state, position, run, sections, selectedId, onSelect, songBuffer = null, onCoverSaved, coverRequest = 0 }: LearnPathProps) {
  const { toast } = useToast()
  const latency = useSettings((s) => s.latencyOffsetMs)
  const timbre = useSettings((s) => s.referenceTimbre)
  const [step, setStep] = useState<LearnStep>('listen')
  const [phraseIdx, setPhraseIdx] = useState(0)
  const [saveToArchive, setSaveToArchive] = useState(true)
  const [report, setReport] = useState<ReportState | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [coverOpen, setCoverOpen] = useState(false)
  const [stageOpen, setStageOpen] = useState(false)
  const [stageAuto, setStageAuto] = useState(loadStageAuto)
  const setAuto = (v: boolean) => { setStageAuto(v); try { localStorage.setItem(STAGE_KEY, v ? '1' : '0') } catch { /* ignore */ } }
  const coverTakeRef = useRef<CoverTake | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!coverRequest) return
    setStep('cover')
    rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [coverRequest])
  const songRef = useRef(song)
  songRef.current = song

  const section = sections.find((s) => s.id === selectedId) ?? sections[0]
  const whole = step === 'full'
  const range = whole ? { start: 0, end: song.durationSec } : { start: section.start, end: section.end }
  const transpose = song.transposeSemis
  const contour = song.referenceContour

  const notes = useMemo(() => (contour ? contourToNotes(contour.track, contour.hz) : []), [contour])
  const phrases = useMemo(() => notesToPhrases(notes), [notes])
  const secPhrases = useMemo(
    () => phrases.filter((p) => (p.start + p.end) / 2 >= range.start && (p.start + p.end) / 2 <= range.end),
    [phrases, range.start, range.end],
  )
  const beats = useMemo(() => beatTimes(song.bpm, song.beatOffsetSec, song.durationSec), [song.bpm, song.beatOffsetSec, song.durationSec])
  const phraseI = Math.min(phraseIdx, Math.max(0, secPhrases.length - 1))
  const phrase: Phrase | undefined = secPhrases[phraseI]

  useEffect(() => { setPhraseIdx(0) }, [selectedId, step])

  // apply a sensible speed when a step or section is chosen
  useEffect(() => {
    if (run.running) return
    if (player.state.playing) player.pause()
    player.setLoop(null)
    if (step === 'slow') { if (player.state.rate > 0.9) player.setRate(0.7) }
    else if (step !== 'echo') player.setRate(1)
    setReport(null)
    setMsg(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, selectedId])

  /* ---- trace data ---- */
  const trace = useMemo(() => {
    const vals = notes.filter((n) => n.end > range.start - 1 && n.start < range.end + 1).map((n) => n.midi + transpose)
    const lo = vals.length ? Math.min(...vals) : 55
    const hi = vals.length ? Math.max(...vals) : 69
    const pad = Math.max(2, Math.ceil((14 - (hi - lo)) / 2))
    return { min: Math.max(28, lo - pad), max: Math.min(96, hi + pad) }
  }, [notes, range.start, range.end, transpose])

  const nowMs = run.running ? run.nowMs : position * 1000
  const lyr = useMemo(() => resolveLyrics(song, phrases), [song.lyrics, song.lyricsTimed, phrases]) // eslint-disable-line react-hooks/exhaustive-deps
  const bucket = Math.floor(nowMs / 400)
  const targets: PitchTarget[] = useMemo(
    () => notes.filter((n) => n.end * 1000 > nowMs - 4500 && n.start * 1000 < nowMs + 10000).map((n) => ({ midi: n.midi + transpose, start: n.start * 1000, end: n.end * 1000 })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notes, transpose, bucket],
  )
  const curve = useMemo(() => {
    if (!contour) return undefined
    const a = Math.max(0, Math.floor((nowMs / 1000 - 4.5) * contour.hz))
    const b = Math.min(contour.track.length, Math.ceil((nowMs / 1000 + 10) * contour.hz))
    const pts: { t: number; midi: number }[] = []
    for (let i = a; i < b; i++) {
      const v = contour.track[i]
      if (v !== null) pts.push({ t: (i / contour.hz) * 1000, midi: v + transpose })
    }
    return pts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contour, transpose, bucket])

  /* ---- actions ---- */
  const playLoop = async () => {
    if (state.playing) { player.pause(); return }
    player.setLoop(range.start, range.end)
    if (position < range.start || position >= range.end) player.seek(range.start)
    await player.play()
  }

  const guideTone = () => {
    const list = (step === 'echo' && phrase ? phrase.notes : secPhrases.flatMap((p) => p.notes)).slice(0, 48)
    if (!list.length) return
    const base = list[0].start
    const rate = Math.max(0.5, state.rate)
    list.forEach((n) => {
      window.setTimeout(
        () => playNote(midiToNote(n.midi + transpose), Math.min(1.2, (n.end - n.start) / rate), { timbre, gain: 0.45 }),
        ((n.start - base) / rate) * 1000,
      )
    })
  }

  const finishRun = async (res: RunResult, ph: Phrase[], runStep: LearnStep, label: string, sectionId: string, rate: number) => {
    if (!res.completed && res.durationSec < 2) { setMsg('That take was too short to score. Try a full pass.'); return }
    if (runStep === 'cover') {
      const cur0 = songRef.current
      if (!res.blob || !res.blob.size || res.recStartSec === undefined) { setMsg('No audio was recorded. Check the microphone permission and try again.'); return }
      const take: CoverTake = { songId: cur0.id, blob: res.blob, recStartSec: res.recStartSec, from: res.from, to: res.to }
      if (ph.length) {
        const r0 = scoreTake(res.frames, ph, { beats, transpose: cur0.transposeSemis })
        setReport({ r: r0, step: 'cover', label: whole ? 'Cover take' : `${section.name} cover take`, cover: take })
      } else setReport(null)
      coverTakeRef.current = take
      setStageOpen(false)
      setCoverOpen(true)
      return
    }
    if (!ph.length) { setMsg('There is no reference melody in this range to compare with.'); return }
    const cur = songRef.current
    const r = scoreTake(res.frames, ph, { beats, transpose: cur.transposeSemis })
    let archiveId: string | undefined
    if (saveToArchive && res.blob && res.blob.size > 0) {
      archiveId = await saveTakeToArchive(res.blob, {
        title: `${cur.title}: ${label}`,
        tags: ['song', cur.id],
        durationSec: Math.round(res.durationSec),
        notes: `Song Studio, ${STEPS.find((s) => s.id === runStep)?.label}, score ${r.score}`,
      })
    }
    const prevBest = cur.practice[sectionId]?.bestScore ?? 0
    const coverable = (runStep === 'along' || runStep === 'full') && rate >= 0.999 && !!res.blob && res.blob.size > 0 && res.recStartSec !== undefined
    const cover: CoverTake | null = coverable ? { songId: cur.id, blob: res.blob as Blob, recStartSec: res.recStartSec as number, from: res.from, to: res.to } : null
    setReport({ r, step: runStep, label, saved: !!archiveId, cover, slow: (runStep === 'along' || runStep === 'full') && rate < 0.999 })
    update((s) => {
      const prev = s.practice[sectionId] ?? { bestScore: 0, takes: [] }
      return {
        practice: {
          ...s.practice,
          [sectionId]: {
            bestScore: Math.max(prev.bestScore, r.score),
            takes: [...prev.takes, { at: Date.now(), score: r.score, inTunePct: r.inTunePct, timingMs: r.timingMs, archiveId, step: runStep }].slice(-30),
          },
        },
      }
    })
    if (r.score > prevBest && prevBest > 0) toast('New best for this section', 'ok')
  }

  const startRun = () => {
    setMsg(null)
    setReport(null)
    if (run.running) return run.stop()
    if (!contour && step !== 'cover') { setMsg('Add a reference melody first.'); return }
    const secId = whole ? 'full' : section.id
    if (stageAuto) setStageOpen(true)
    const kind = step === 'cover' ? 'cover' : 'sing'
    if (step === 'echo') {
      if (!phrase) { setMsg('No phrases were found in this section. Try another section or rebuild the melody.'); return }
      void run.start({
        from: Math.max(0, phrase.start - 0.1),
        to: phrase.end + 0.1,
        rate: Math.min(1, player.state.rate),
        mode: 'echo',
        kind,
        onDone: (res) => void finishRun(res, [phrase], 'echo', `${section.name}, phrase ${phraseI + 1}`, secId, 1),
      })
      return
    }
    if (step === 'cover') player.setRate(1)
    const runRate = step === 'cover' ? 1 : Math.min(1, player.state.rate)
    void run.start({
      from: range.start,
      to: range.end,
      rate: runRate,
      mode: 'along',
      kind,
      preroll: Math.min(range.start, (60 / song.bpm) * 4),
      onDone: (res) => void finishRun(res, secPhrases, step, whole ? 'Full run' : section.name, secId, runRate),
    })
  }

  const def = STEPS.find((s) => s.id === step) as StepDef
  const practice = song.practice[whole ? 'full' : section.id]
  const recent = practice?.takes.slice(-5).map((t) => t.score) ?? []
  const canSing = step !== 'listen'
  const idx = STEPS.findIndex((s) => s.id === step)
  const doneSteps = new Set((practice?.takes ?? []).map((t) => t.step))

  const extraChips = (
    <>
      {step === 'slow' && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Speed">
          {[0.5, 0.6, 0.7, 0.8, 0.9].map((r) => (
            <Chip key={r} selected={Math.abs(state.rate - r) < 0.01} onClick={() => player.setRate(r)} disabled={run.running}>{Math.round(r * 100)}%</Chip>
          ))}
        </div>
      )}
      {step === 'echo' && secPhrases.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Phrase">
          {secPhrases.slice(0, 24).map((p, i) => (
            <Chip key={i} selected={i === phraseI} onClick={() => setPhraseIdx(i)} disabled={run.running}>
              {i + 1}
              <span className="sr-only"> starts at {fmtTime(p.start)}</span>
            </Chip>
          ))}
        </div>
      )}
    </>
  )
  const stepsMeta = STEPS.map((x) => ({ id: x.id, label: x.label, icon: x.icon }))
  const primaryActive = step === 'listen' ? state.playing : run.running
  const primaryLabel =
    step === 'listen' ? (state.playing ? 'Stop' : 'Play section')
      : run.running ? 'Stop'
        : step === 'echo' ? 'Play, then sing back' : step === 'full' ? 'Sing the whole song' : step === 'cover' ? 'Record my cover' : 'Start singing'
  const stageSummary = report && !coverOpen && report.step !== 'cover'
    ? { label: report.label, score: report.r.score, inTunePct: report.r.inTunePct, hasCover: !!report.cover }
    : null

  return (
    <>
    <div ref={rootRef} className="scroll-mt-20" />
    <Card className="lg:p-7">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-section font-semibold">Learn this song</h2>
        {practice && <Badge tone="accent">Best {practice.bestScore}</Badge>}
      </div>

      <Select
        className="mt-3"
        label="Section"
        value={whole ? '__all' : selectedId}
        onChange={(v) => {
          if (run.running) run.stop()
          if (v === '__all') setStep('full')
          else { onSelect(v); if (step === 'full') setStep('along') }
        }}
        options={[
          ...sections.map((s) => ({ value: s.id, label: `${s.name} (${fmtTime(s.start)} to ${fmtTime(s.end)})` })),
          { value: '__all', label: 'Whole song' },
        ]}
      />

      <ol className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-6" aria-label="Learning steps">
        {STEPS.map((s, i) => {
          const Icon = s.icon
          const active = s.id === step
          return (
            <li key={s.id}>
              <button
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => { if (run.running) run.stop(); setStep(s.id) }}
                className={cn(
                  'interactive flex h-16 w-full flex-col items-center justify-center gap-1 rounded-lg text-center text-micro font-semibold transition-colors active:scale-[0.97]',
                  active ? 'bg-accent text-on-accent shadow-glow' : 'surface-2 text-fg-2',
                )}
              >
                {doneSteps.has(s.id) && !active ? <Check className="size-[18px] text-ok" aria-hidden /> : <Icon className="size-[18px]" aria-hidden />}
                <span className="max-w-full truncate px-0.5">{s.label}</span>
                <span className="sr-only">Step {i + 1} of {STEPS.length}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-stretch lg:gap-x-6">
      <div className="min-w-0">
      <div className="mt-4">
        <h3 className="text-body font-semibold">{idx + 1}. {def.title}</h3>
        <p className="mt-1 text-meta text-fg-2">{def.how}</p>
      </div>

      {lyr.lines.length > 0 && (
        <div className="surface-2 mt-4 rounded-xl px-3 py-3">
          <KaraokeLines lines={lyr.lines} nowSec={nowMs / 1000} variant="inline" />
        </div>
      )}

      {!contour ? (
        <p className="surface-2 mt-4 rounded-xl p-4 text-meta text-fg-2">Choose a reference melody above (vocal stem, hum it, or from the mix) to see the guide line.</p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-xl">
          <PitchTrace frames={run.live} targets={targets} curve={curve} now={nowMs} windowMs={8000} minMidi={trace.min} maxMidi={trace.max} height={300} />
        </div>
      )}
      {contour && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="surface" size="sm" icon={<Maximize2 />} onClick={() => setStageOpen(true)}>Enter focus view</Button>
          <label className="flex items-center gap-2 text-micro text-fg-2">
            <input type="checkbox" checked={stageAuto} onChange={(e) => setAuto(e.target.checked)} className="size-4 accent-[var(--color-violet)]" />
            Open focus view when singing
          </label>
        </div>
      )}
      {contour?.approximate && <p className="mt-2 text-micro text-fg-3">The guide line is approximate. Trust your ear where it looks odd.</p>}

      </div>
      <div className="mt-4 flex min-w-0 lg:mt-4">
      <aside className="surface-2 flex w-full flex-col rounded-xl p-4" aria-label="Practice controls">
        <h3 className="text-micro font-semibold uppercase tracking-wider text-fg-3">Practice controls</h3>
        <div className="mt-3 flex flex-col gap-3">
          {canSing ? (
            <div>
              <Button className="w-full" size="lg" icon={run.running ? <Square className="fill-current" /> : <Mic />} onClick={startRun} disabled={!contour}>
                {run.running ? 'Stop' : step === 'echo' ? 'Play, then sing back' : step === 'full' ? 'Sing the whole song' : step === 'cover' ? 'Record my cover' : 'Start singing'}
              </Button>
              <p className="mt-1.5 text-micro text-fg-3">
                {run.phase === 'listen' ? 'Listen...' : run.phase === 'sing' && step === 'echo' ? 'Your turn. Sing it back now.' : 'You get a short lead-in, then the guide plays.'}
              </p>
            </div>
          ) : (
            <div>
              <Button className="w-full" size="lg" icon={state.playing ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={() => void playLoop()} disabled={run.running}>
                {state.playing ? 'Stop' : 'Loop section'}
              </Button>
              <p className="mt-1.5 text-micro text-fg-3">{run.phase === 'listen' ? 'Listen...' : 'Plays this section on repeat. No singing yet.'}</p>
            </div>
          )}

                    {step === 'slow' && (
            <Button className="w-full" variant="surface" icon={state.playing ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={() => void playLoop()} disabled={run.running}>
              {state.playing ? 'Stop' : 'Loop at this speed'}
            </Button>
          )}
          {step === 'listen' && contour && (
            <Button className="w-full" variant="surface" icon={<Music />} onClick={guideTone} disabled={run.running}>Hear guide notes</Button>
          )}
          {extraChips && (step === 'slow' || (step === 'echo' && secPhrases.length > 0)) && (
            <div>
              <p className="mb-1.5 text-micro font-semibold text-fg-2">{step === 'slow' ? 'Speed' : 'Phrase'}</p>
              {extraChips}
            </div>
          )}
          {canSing && archiveAvailable() && (
            <label className="interactive flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl bg-ink-900/5 px-3 text-meta text-fg-2">
              Save takes to my Voice Archive
              <input type="checkbox" checked={saveToArchive} onChange={(e) => setSaveToArchive(e.target.checked)} className="size-4 shrink-0 accent-[var(--color-violet)]" />
            </label>
          )}
          {canSing && (
            <p className="flex items-start gap-2 text-micro text-fg-3">
              <Headphones className="mt-0.5 size-4 shrink-0" aria-hidden />
              Wear headphones so the song does not leak into the mic. Only your voice is recorded{latency ? `, shifted by ${latency} ms to match your device` : ''}.
            </p>
          )}
          {(run.error || msg) && (
            <p role="alert" className="flex items-start gap-2 text-meta text-off"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{run.error ?? msg}</p>
          )}
          {recent.length > 0 && <p className="font-mono text-micro text-fg-3 tabular-nums">Recent scores: {recent.join(' · ')}</p>}
        </div>

        {report && <ReportView report={report} song={song} onCover={() => setCoverOpen(true)} />}

        {idx < STEPS.length - 1 && !run.running && (() => {
          const nx = STEPS[idx + 1]
          const NIcon = nx.icon
          return (
            <div className="mt-auto pt-4">
              <div className="mb-3 border-t border-line" />
              <button type="button" onClick={() => setStep(nx.id)} className="interactive flex min-h-12 w-full items-center gap-3 rounded-xl bg-ink-900/5 px-3 text-left active:scale-[0.99]">
                <NIcon className="size-5 shrink-0 text-flare" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-meta font-semibold">Next: {nx.title}</span>
                <ChevronRight className="size-4 shrink-0 text-fg-3" aria-hidden />
              </button>
            </div>
          )
        })()}
      </aside>
      </div>
      </div>
    </Card>
    <Stage
      open={stageOpen}
      onClose={() => setStageOpen(false)}
      title={song.title}
      artist={song.artist}
      step={step}
      steps={stepsMeta}
      onStep={(id) => { if (run.running) run.stop(); setStep(id) }}
      sectionName={whole ? 'Whole song' : section.name}
      lines={lyr.lines}
      nowSec={nowMs / 1000}
      phase={run.phase}
      running={run.running}
      active={primaryActive}
      primaryLabel={primaryLabel}
      onPrimary={() => { if (step === 'listen') void playLoop(); else startRun() }}
      primaryDisabled={step !== 'listen' && !contour && step !== 'cover'}
      frames={run.live}
      targets={targets}
      curve={curve}
      minMidi={trace.min}
      maxMidi={trace.max}
      range={range}
      sections={sections}
      rate={state.rate}
      extra={extraChips}
      message={run.error ?? msg}
      summary={stageSummary}
      onFullReport={() => { setStageOpen(false); rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
      onAgain={startRun}
      auto={stageAuto}
      onAuto={setAuto}
    />
    <CoverStudio open={coverOpen} onClose={() => setCoverOpen(false)} take={report?.cover ?? coverTakeRef.current} song={song} songBuffer={songBuffer} onSaved={onCoverSaved} onRetake={() => { setReport(null); setMsg('Ready for another take. Press Record my cover when you are set.'); setStep('cover'); rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} />
    </>
  )
}

/* ---------------- report ---------------- */
function ReportView({ report, song, onCover }: { report: ReportState; song: Song; onCover: () => void }) {
  const [allPhrases, setAllPhrases] = useState(false)
  const { r } = report
  const [shareOpen, setShareOpen] = useState(false)
  const sectionBest = Math.max(0, ...Object.values(song.practice).map((p) => p.bestScore))
  const timing = r.gridMs ?? r.timingMs
  return (
    <div className="mt-4 border-t border-line pt-4" aria-live="polite">
      <div className="flex items-center gap-4">
        <ProgressRing value={r.score / 100} size={72} label="Take score">
          <span className="font-mono text-body font-semibold tabular-nums">{r.score}</span>
        </ProgressRing>
        <div className="min-w-0">
          <h3 className="text-body font-semibold">{report.label}</h3>
          <p className="text-meta text-fg-2">
            {r.score >= 85 ? 'Very close to the line.' : r.score >= 60 ? 'Good, the shape is there.' : 'Keep going. Each pass gets closer.'}
            {report.saved && ' Saved to your Voice Archive.'}
          </p>
          {sectionBest > 0 && <p className="text-micro text-fg-3">Best take so far {sectionBest}</p>}
        </div>
      </div>

      {report.cover && (
        <div className="bg-accent mt-4 flex flex-wrap items-center gap-3 rounded-xl p-4 shadow-glow">
          <Wand2 className="size-6 shrink-0" aria-hidden />
          <div className="min-w-[180px] flex-1">
            <p className="text-body font-semibold">Make it a cover</p>
            <p className="text-meta opacity-80">Tuned in your own voice, on your device. Add harmonies and export.</p>
          </div>
          <Button variant="white" size="sm" icon={<Wand2 />} onClick={onCover}>Open Cover Studio</Button>
        </div>
      )}
      <div className="mt-4">
        <Button variant="surface" size="sm" icon={<Share2 />} onClick={() => setShareOpen(true)}>Share score card</Button>
      </div>
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        data={takeCardData({ title: song.title, artist: song.artist, label: report.label, report: r })}
        getAudio={report.cover ? async () => getAudioContext().decodeAudioData(await report.cover!.blob.arrayBuffer()) : undefined}
      />
      {report.slow && <p className="mt-4 text-micro text-fg-3">Sing at full speed to make a cover.</p>}

      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatTile value={`${r.inTunePct}%`} label="In tune" />
        <StatTile value={timing === null ? 'n/a' : `${timing > 0 ? '+' : ''}${timing} ms`} label={r.gridMs !== null ? 'Vs beat grid' : 'Timing'} />
        <StatTile value={r.driftCentsPerSec === null ? 'n/a' : `${r.driftCentsPerSec > 0 ? '+' : ''}${r.driftCentsPerSec}`} label="Drift c/s" />
      </div>

      {r.phrases.length > 1 && (
        <ul className="mt-4 space-y-1.5" aria-label="Per phrase results">
          {(allPhrases ? r.phrases : r.phrases.slice(0, 8)).map((p) => (
            <li key={p.index} className="flex items-center gap-3 text-meta">
              <span className="w-12 shrink-0 font-mono text-micro text-fg-3 tabular-nums">{fmtTime(p.start)}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink-700" aria-hidden>
                <span className={cn('block h-full rounded-full', p.score >= 75 ? 'bg-ok' : p.score >= 45 ? 'bg-near' : 'bg-off')} style={{ width: `${Math.max(3, p.score)}%` }} />
              </span>
              <span className="w-24 shrink-0 text-right font-mono text-micro tabular-nums text-fg-2">
                {p.score}{p.biasCents !== null && Math.abs(p.biasCents) >= 20 ? (p.biasCents < 0 ? ' flat' : ' sharp') : ''}
              </span>
            </li>
          ))}
          {r.phrases.length > 8 && (
            <li>
              <button type="button" onClick={() => setAllPhrases((v) => !v)} className="interactive mt-1 rounded-full px-3 py-1.5 text-micro font-semibold text-fg-2">
                {allPhrases ? 'Show fewer phrases' : `Show all ${r.phrases.length} phrases`}
              </button>
            </li>
          )}
        </ul>
      )}

      {r.items.length > 0 && (
        <ul className="mt-4 space-y-3">
          {r.items.map((it, i) => (
            <li key={i} className="surface-2 rounded-xl p-3">
              <p className="flex items-center gap-2 text-body font-semibold">
                {it.tone === 'strength' ? <Check className="size-4 text-ok" aria-hidden /> : <AlertCircle className="size-4 text-near" aria-hidden />}
                {it.title}
              </p>
              <p className="mt-1 text-meta text-fg-2">{it.detail}</p>
              {it.suggestedExerciseIds && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {it.suggestedExerciseIds.map((id) => {
                    const ex = getExercise(id)
                    if (!ex) return null
                    return (
                      <Link key={id} to={`/exercise/${id}`} className="interactive surface-2 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-micro font-semibold">
                        {ex.title} <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    )
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
