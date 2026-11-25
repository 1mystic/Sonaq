import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Check, ChevronRight, Flame, Play, RefreshCw, Sparkles, Timer, Trophy } from 'lucide-react'
import { Badge, Button, Card, EmptyState, ListRow, ProgressRing, Reveal, Screen, SectionHeader, Stagger, StatTile, TopBar, useToast } from '@/ui'
import { useProgress } from '@/store'
import { getExercise } from '@/content'
import { PHASE_ORDER, SKILL_LABEL } from '@/engine'
import type { Exercise, ExerciseResult, SessionBlock, SessionPhase, SkillState } from '@/types'
import ExercisePlayer from './player/ExercisePlayer'
import { Confetti } from './core/Confetti'
import { cap } from './core/format'

const PHASE_TITLE: Record<SessionPhase, string> = {
  warmup: 'Warm-up', technique: 'Technique', musicianship: 'Musicianship', track: 'Your track', language: 'Languages', cooldown: 'Cool-down',
}
type Mode = 'overview' | 'running' | 'done'

export default function Session() {
  const nav = useNavigate()
  const { toast } = useToast()
  const session = useProgress((s) => s.todaySession)
  const regenerate = useProgress((s) => s.regenerateToday)
  const streak = useProgress((s) => s.streak().current)
  const [mode, setMode] = useState<Mode>('overview')
  const [results, setResults] = useState<ExerciseResult[]>([])
  const [busy, setBusy] = useState(false)
  /** Exercise the user tapped in the list (overrides the default "next" order for one run). */
  const [pickId, setPickId] = useState<string | null>(null)
  const before = useRef<SkillState[]>([])

  const items = useMemo(
    () => (session?.blocks ?? []).map((b) => ({ block: b, ex: getExercise(b.exerciseId) })),
    [session],
  )
  const playable = items.filter((i): i is { block: SessionBlock; ex: Exercise } => !!i.ex)
  const completed = session?.completed ?? []
  const remaining = playable.filter((i) => !completed.includes(i.block.exerciseId))
  const next = remaining[0]
  const picked = pickId ? playable.find((i) => i.block.exerciseId === pickId) : undefined
  const active = picked ?? next
  const position = active ? playable.indexOf(active) + 1 : playable.length

  const start = () => {
    before.current = useProgress.getState().skills
    setResults([])
    setPickId(null)
    setMode(next ? 'running' : 'overview')
  }
  /** Tap a row: play that exercise now, then continue with the remaining ones in order. */
  const playItem = (id: string) => {
    if (mode !== 'running' && !results.length) before.current = useProgress.getState().skills
    setPickId(id)
    setMode('running')
  }

  const onDone = (r: ExerciseResult, ex: Exercise) => {
    useProgress.getState().addResult(r, ex)
    const all = [...results, r]
    setResults(all)
    setPickId(null) // after a picked exercise, continue with the next unfinished one
    const left = playable.filter((i) => !useProgress.getState().todaySession?.completed.includes(i.block.exerciseId))
    if (!left.length) setMode('done')
  }

  const regen = async () => {
    setBusy(true)
    await regenerate()
    setBusy(false)
    toast('New plan ready', 'ok')
  }

  if (mode === 'running' && active) {
    return (
      <ExercisePlayer
        key={active.ex.id + (picked ? ':pick' : '')}
        exercise={active.ex}
        positionLabel={`${position} of ${playable.length}`}
        onDone={(r: ExerciseResult) => onDone(r, active.ex)}
        onExit={() => { setPickId(null); setMode('overview') }}
      />
    )
  }

  if (mode === 'done' || (mode === 'running' && !active)) {
    return <Completion results={results} before={before.current} streak={streak} onHome={() => nav('/')} />
  }

  if (!session || !items.length) {
    return (
      <Screen width="focus">
        <TopBar title="Today's session" backTo={'/'} />
        <EmptyState
          icon={<Sparkles />}
          title={session ? 'No plan yet' : 'Preparing your plan'}
          body="Your coach builds a session from your voice, track and recent practice."
          action={<Button loading={busy} onClick={regen}>Build my plan</Button>}
        />
      </Screen>
    )
  }

  const groups = PHASE_ORDER.map((p) => ({ phase: p, rows: items.filter((i) => i.block.phase === p) })).filter((g) => g.rows.length)
  const doneCount = playable.filter((i) => completed.includes(i.block.exerciseId)).length

  return (
    <Screen width="focus">
      <TopBar title="Today's session" backTo={'/'} />

      {/* Summary + primary actions first, so it is obvious how to begin */}
      <Reveal className="mt-4">
        <Card variant="glow" className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
          {/* Desktop: ring on the left */}
          <div className="hidden shrink-0 sm:block">
            <ProgressRing value={playable.length ? doneCount / playable.length : 0} size={84} stroke={7} label="Session progress">
              <span className="font-mono text-body font-semibold tabular-nums">{doneCount}/{playable.length}</span>
            </ProgressRing>
          </div>
          <div className="min-w-0 flex-1">
            {/* Phone: title + focus on the left, ring on the right */}
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-body font-semibold text-fg">{next ? (doneCount ? 'Pick up where you left off' : 'Ready when you are') : 'All done for today'}</p>
                <p className="text-meta text-fg-2 mt-1">{session.focusMessage}</p>
              </div>
              <div className="shrink-0 sm:hidden">
                <ProgressRing value={playable.length ? doneCount / playable.length : 0} size={64} stroke={6} label="Session progress">
                  <span className="font-mono text-meta font-semibold tabular-nums">{doneCount}/{playable.length}</span>
                </ProgressRing>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge><Timer className="mr-1 size-3" aria-hidden />{session.estimatedMin} min</Badge>
              <Badge>{doneCount} of {playable.length} done</Badge>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:w-56">
            {next ? (
              <Button size="lg" full icon={<Play />} onClick={start}>{doneCount ? 'Continue session' : 'Start session'}</Button>
            ) : (
              <Button size="lg" full variant="white" onClick={() => nav('/')}>Back home</Button>
            )}
            <Button size="sm" variant="ghost" full loading={busy} icon={<RefreshCw />} onClick={regen}>Regenerate plan</Button>
          </div>
        </Card>
        <p className="text-micro text-fg-3 mt-3">Your plan for today. Start the session to go through it in order, or tap any exercise to do it now.</p>
      </Reveal>

      {groups.map((g) => (
        <Reveal key={g.phase} className="mt-8">
          <SectionHeader title={PHASE_TITLE[g.phase] ?? cap(g.phase)} />
          <Stagger className="flex flex-col gap-2">
            {g.rows.map(({ block, ex }) => {
              const isDone = completed.includes(block.exerciseId)
              const isNext = !!next && next.block.exerciseId === block.exerciseId
              const n = playable.findIndex((i) => i.block.exerciseId === block.exerciseId) + 1
              return ex ? (
                <ListRow
                  key={block.exerciseId}
                  className={isNext ? 'border-line-strong' : undefined}
                  thumb={isDone
                    ? { kind: 'gradient', icon: <Check /> }
                    : { kind: 'icon', icon: <span className="font-mono text-section font-semibold tabular-nums text-fg">{n}</span> }}
                  title={ex.title}
                  subtitle={block.reason}
                  meta={`${Math.max(1, Math.round(ex.durationSec / 60))}m`}
                  onPress={() => playItem(block.exerciseId)}
                  trailing={
                    <span className="flex items-center gap-2">
                      {isNext && <Badge tone="accent">Up next</Badge>}
                      {isDone && <span className="text-meta text-ok">Done</span>}
                      <ChevronRight className="size-5 text-fg-3" aria-hidden />
                    </span>
                  }
                />
              ) : (
                <ListRow
                  key={block.exerciseId}
                  thumb={{ kind: 'icon', icon: <RefreshCw /> }}
                  title="Exercise unavailable"
                  subtitle="This one will be skipped"
                  trailing={<span className="size-1" aria-hidden />}
                />
              )
            })}
          </Stagger>
        </Reveal>
      ))}
    </Screen>
  )
}

function Completion({ results, before, streak, onHome }: { results: ExerciseResult[]; before: SkillState[]; streak: number; onHome: () => void }) {
  const skills = useProgress((s) => s.skills)
  const minutes = Math.max(1, Math.round(results.reduce((a, r) => a + r.durationSec, 0) / 60))
  const avg = results.length ? Math.round(results.reduce((a, r) => a + r.score, 0) / results.length) : 0
  const changes = skills
    .map((s) => ({ skill: s.skill, delta: Math.round(s.mastery - (before.find((b) => b.skill === s.skill)?.mastery ?? s.mastery)), now: Math.round(s.mastery) }))
    .filter((c) => c.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 5)
  return (
    <Screen width="focus" className="relative">
      <Confetti />
      <div className="flex flex-col items-center pt-24 text-center">
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.32 }}
          className="bg-accent inline-flex size-24 items-center justify-center rounded-full text-on-accent shadow-glow"
        >
          <Trophy className="size-10" strokeWidth={1.75} aria-hidden />
        </motion.span>
        <h1 className="mt-6 text-title font-bold">Session complete</h1>
        <p className="mt-1 text-meta text-fg-2">Consistency builds a voice. See you tomorrow.</p>
      </div>
      <Stagger className="mt-8 grid grid-cols-3 gap-3">
        <StatTile icon={<Timer />} value={minutes} label="minutes" />
        <StatTile icon={<Sparkles />} value={results.length ? avg : '-'} label="avg score" />
        <StatTile icon={<Flame />} value={streak} label="day streak" />
      </Stagger>
      <Reveal className="mt-8">
        <SectionHeader title="Skill changes" />
        {changes.length ? (
          <div className="flex flex-col gap-2">
            {changes.map((c) => (
              <Card key={c.skill} className="flex items-center justify-between rounded-lg p-4">
                <span className="text-body font-semibold">{cap(SKILL_LABEL[c.skill])}</span>
                <span className="flex items-center gap-3">
                  <span className="font-mono text-meta tabular-nums text-fg-2">{c.now}</span>
                  <Badge tone={c.delta > 0 ? 'ok' : 'near'}>{c.delta > 0 ? `+${c.delta}` : c.delta}</Badge>
                </span>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-meta text-fg-2">Skills move gradually. Keep going and the numbers will follow.</p>
        )}
      </Reveal>
      <Button className="mt-8" size="lg" full variant="white" onClick={onHome}>Back home</Button>
    </Screen>
  )
}
