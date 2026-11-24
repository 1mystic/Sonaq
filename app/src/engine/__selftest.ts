import type { CareerTrack, Exercise, ExerciseResult, Skill, UserProfile } from '../types'
import {
  buildDailySession, comfortableFromRange, currentMilestone, defaultProfile, estimateVoiceType, glideCurve,
  initialSkills, matchTargets, patternTargets, rootForExercise, seededRng, streak, updateMastery, updateMasteryDetailed,
  noteToMidi, midiToNote, personalBests,
} from './index'


function fail(msg?: string): never { throw new Error(msg ?? 'assertion failed') }
const assert = {
  ok: (v: unknown, msg?: string) => { if (!v) fail(msg) },
  equal: (a: unknown, b: unknown, msg?: string) => { if (a !== b) fail(msg ?? `${String(a)} !== ${String(b)}`) },
  deepEqual: (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${JSON.stringify(a)} != ${JSON.stringify(b)}`) },
}

const mk = (id: string, category: Exercise['category'], skills: Skill[], level: Exercise['level'], durationSec: number, tags: string[] = [], extra: Partial<Exercise> = {}): Exercise => ({
  id, title: id, summary: '', category, skills, level, durationSec, instructions: [], why: '', tags,
  mechanic: { kind: 'guided', steps: [{ text: 'x', seconds: 10 }] }, ...extra,
})
const ex: Exercise[] = [
  mk('w-straw', 'warmup', ['health', 'breath'], 1, 120, ['sovt']),
  mk('w-trill', 'warmup', ['breath', 'pitch'], 1, 90, ['sovt']),
  mk('w-hum', 'warmup', ['resonance'], 1, 100, ['sovt']),
  mk('b-1', 'breath', ['breath'], 1, 120), mk('b-2', 'breath', ['breath'], 2, 150),
  mk('r-chest', 'register', ['chest'], 2, 150), mk('r-head', 'register', ['head'], 2, 150),
  mk('r-mix', 'register', ['mix', 'head'], 3, 180), mk('r-fal', 'register', ['falsetto'], 3, 150),
  mk('r-belt', 'register', ['belt', 'range'], 4, 150),
  mk('t-bright', 'tone', ['tone'], 2, 120), mk('a-run', 'agility', ['agility'], 3, 150),
  mk('p-1', 'pitch', ['pitch'], 1, 120, ['tone-deaf-friendly']), mk('p-2', 'pitch', ['pitch'], 2, 150, ['tone-deaf-friendly']),
  mk('p-3', 'pitch', ['pitch', 'ear'], 3, 150), mk('p-4', 'pitch', ['pitch'], 4, 180),
  mk('e-1', 'ear', ['ear'], 1, 120, ['tone-deaf-friendly']), mk('e-2', 'ear', ['ear'], 2, 120),
  mk('rh-1', 'rhythm', ['rhythm'], 1, 120), mk('rh-2', 'rhythm', ['rhythm'], 3, 150),
  mk('s-pace', 'speech', ['pace'], 2, 150), mk('s-dict', 'diction', ['diction'], 2, 150), mk('s-act', 'acting', ['expression'], 3, 180),
  mk('l-ja1', 'multilingual', ['diction'], 1, 150, [], { language: 'ja' }), mk('l-ja2', 'multilingual', ['diction'], 2, 150, [], { language: 'ja' }),
  mk('l-es1', 'multilingual', ['diction'], 1, 150, [], { language: 'es' }),
  mk('c-1', 'cooldown', ['health'], 1, 90, ['cooldown']), mk('c-2', 'cooldown', ['health', 'breath'], 1, 120, ['cooldown']),
  mk('x-1', 'tone', ['resonance'], 3, 150), mk('x-2', 'register', ['chest', 'range'], 3, 150),
]
const track: CareerTrack = {
  id: 'pop-singer', title: 'Pop', tagline: '', description: '', icon: 'mic', focusSkills: ['mix', 'pitch', 'tone'],
  weights: { mix: 1, pitch: 0.9, tone: 0.7, head: 0.8 }, realWorldTips: [],
  milestones: [
    { id: 'm1', title: 'Smooth the break', description: '', weeks: 2, focus: ['mix', 'head'], tags: ['bridge'], goals: [] },
    { id: 'm2', title: 'Power', description: '', weeks: 3, focus: ['belt'], goals: [] },
  ],
}
const base: UserProfile = { ...defaultProfile(), trackId: 'pop-singer', experience: 'some', voiceType: 'tenor', comfortable: { low: 'C3', high: 'G4' }, onboarded: true }
const date = '2026-03-10'
const now = new Date(2026, 2, 10, 12).getTime()

// assessment
assert.equal(estimateVoiceType('E2', 'E4'), 'bass')
assert.equal(estimateVoiceType('C4', 'C6'), 'soprano')
assert.equal(estimateVoiceType('C3', 'C5'), 'tenor')
assert.equal(estimateVoiceType('C4', 'E4'), 'unknown')
assert.deepEqual(comfortableFromRange({ low: 'C3', high: 'C5' }), { low: 'D3', high: 'A#4' })
const cf = comfortableFromRange({ low: 'C3', high: 'F3' })
assert.ok(noteToMidi(cf.high) - noteToMidi(cf.low) >= 5)
assert.equal(midiToNote(noteToMidi('Bb2')), 'A#2')
const sk = initialSkills({ ...base, baseline: { pitchCents: 10, rhythmMs: 150, earScore: 0.9 } })
assert.equal(sk.length, 19)
assert.ok(sk.find((s) => s.skill === 'pitch')!.mastery > sk.find((s) => s.skill === 'rhythm')!.mastery)

// planner
for (const mins of [10, 20, 30, 45] as const) {
  const p = { ...base, dailyMinutes: mins, languages: ['en', 'ja'] as UserProfile['languages'] }
  const s = buildDailySession({ profile: p, skills: initialSkills(p), history: [], exercises: ex, track, date, now, trackStartedAt: now })
  assert.ok(Math.abs(s.estimatedMin - mins) <= 3.5, `budget ${mins}: ${s.estimatedMin}`)
  const ids = s.blocks.map((b) => b.exerciseId)
  assert.equal(new Set(ids).size, ids.length, 'no repeats')
  assert.equal(s.blocks[0].phase, 'warmup')
  assert.ok(ex.find((e) => e.id === ids[0])!.tags!.includes('sovt'))
  assert.equal(s.blocks[s.blocks.length - 1].phase, 'cooldown')
  assert.ok(s.blocks.every((b) => b.reason.length > 0))
  if (mins >= 20) assert.ok(s.blocks.some((b) => b.phase === 'language'), 'language block')
}
const noLang = buildDailySession({ profile: base, skills: initialSkills(base), history: [], exercises: ex, track, date, now })
assert.ok(!noLang.blocks.some((b) => b.phase === 'language'))
const musicSec = (s: ReturnType<typeof buildDailySession>) =>
  s.blocks.filter((b) => b.phase === 'musicianship').reduce((a, b) => a + ex.find((e) => e.id === b.exerciseId)!.durationSec, 0)
const td = { ...base, toneDeafConcern: true, dailyMinutes: 30 as const }
const sTd = buildDailySession({ profile: td, skills: initialSkills(td), history: [], exercises: ex, track, date, now })
const sNorm = buildDailySession({ profile: { ...base, dailyMinutes: 30 }, skills: initialSkills(base), history: [], exercises: ex, track, date, now })
assert.ok(musicSec(sTd) > musicSec(sNorm), `tone-deaf musicianship ${musicSec(sTd)} > ${musicSec(sNorm)}`)
// spaced review + freshness
const hist: ExerciseResult[] = [{ exerciseId: 'p-1', at: now - 3 * 86400_000, score: 60, metrics: {}, durationSec: 100 }, { exerciseId: 'e-1', at: now - 3600_000, score: 60, metrics: {}, durationSec: 100 }]
const sH = buildDailySession({ profile: td, skills: initialSkills(td), history: hist, exercises: ex, track, date, now })
assert.ok(sH.blocks.find((b) => b.exerciseId === 'p-1')?.reason.startsWith('Spaced review: last practised 3 days ago'))
// rest
const sR = buildDailySession({ profile: { ...base, dailyMinutes: 45 }, skills: initialSkills(base), history: [], exercises: ex, track, date, now, restUntil: { belt: now + 3600_000 } })
assert.ok(!sR.blocks.some((b) => b.exerciseId === 'r-belt'))
// determinism + degenerate
const a = buildDailySession({ profile: base, skills: initialSkills(base), history: [], exercises: ex, track, date, now, rng: seededRng(1) })
assert.deepEqual(a, buildDailySession({ profile: base, skills: initialSkills(base), history: [], exercises: ex, track, date, now, rng: seededRng(1) }))
assert.equal(buildDailySession({ profile: base, skills: [], history: [], exercises: [], date }).blocks.length, 0)
const few = buildDailySession({ profile: base, skills: [], history: [], exercises: ex.slice(0, 2), date })
assert.ok(few.blocks.length >= 1)
assert.ok(buildDailySession({ profile: base, skills: initialSkills(base), history: [], exercises: ex, date }).blocks.length > 3)

// mastery
const skills = initialSkills(base)
const mastery = (s: typeof skills, k: Skill) => s.find((x) => x.skill === k)!.mastery
const pe = ex.find((e) => e.id === 'r-mix')!
const r = (score: number, extra: Partial<ExerciseResult> = {}): ExerciseResult => ({ exerciseId: pe.id, at: now, score, metrics: {}, durationSec: 100, ...extra })
const up = updateMastery(skills, r(90), pe)
const down = updateMastery(skills, r(10), pe)
assert.ok(mastery(up, 'mix') > mastery(skills, 'mix'))
assert.ok(mastery(down, 'mix') < mastery(skills, 'mix'))
assert.ok(mastery(up, 'mix') - mastery(skills, 'mix') > mastery(up, 'head') - mastery(skills, 'head'), 'primary moves more')
assert.ok(mastery(updateMastery(skills, r(70, { feel: 'easy' }), pe), 'mix') > mastery(updateMastery(skills, r(70), pe), 'mix'))
assert.ok(mastery(updateMastery(skills, r(70, { feel: 'hard' }), pe), 'mix') < mastery(updateMastery(skills, r(70), pe), 'mix'))
const belt = ex.find((e) => e.id === 'r-belt')!
const st = updateMasteryDetailed(skills, { ...r(95), exerciseId: belt.id, strain: true }, belt)
assert.ok(mastery(st.skills, 'belt') <= mastery(skills, 'belt'))
assert.equal(st.restUntil.belt, now + 24 * 3600_000)
const maxed = updateMastery(skills.map((s) => ({ ...s, mastery: 100 })), r(100, { feel: 'easy' }), pe)
assert.ok(maxed.every((s) => s.mastery <= 100))

// transpose
const pat = { kind: 'pattern' as const, pattern: [0, 2, 4, 5, 7, 5, 4, 2, 0], noteMs: 400, step: 1, reps: 8, startAt: 'low' as const }
const pex = mk('pat', 'register', ['chest'], 2, 100, [], { mechanic: pat })
const root = rootForExercise(pex, base)
assert.equal(root, 'C3')
const t = patternTargets(pat, root, base.comfortable!, 2)
assert.equal(t.length, 8)
assert.ok(t.every((rep) => Math.max(...rep.map(noteToMidi)) <= noteToMidi('G4')))
assert.equal(t[0][0], 'C3'); assert.equal(t[7][0], t[1][0] === 'C#3' ? t[7][0] : 'C#3')
const wide = { ...pat, reps: 14 }
assert.ok(Math.max(...patternTargets(wide, root, base.comfortable!, 3).flat().map(noteToMidi)) <= noteToMidi('G4') + 2)
const g = glideCurve({ kind: 'glide', points: [{ t: 0, semis: 0 }, { t: 0.5, semis: 7 }], seconds: 4, reps: 1 }, 'C4')
assert.deepEqual(g, [{ t: 0, midi: 60 }, { t: 2, midi: 67 }, { t: 4, midi: 67 }])
const mt = matchTargets({ kind: 'match', count: 6, maxInterval: 3, showTarget: true }, base.comfortable!, seededRng(5))
assert.equal(mt.length, 6)
mt.forEach((n, i) => { const m = noteToMidi(n); assert.ok(m >= 48 && m <= 67); if (i) assert.ok(Math.abs(m - noteToMidi(mt[i - 1])) <= 3) })

// milestones / stats
const early = currentMilestone(track, skills, now, now)!
assert.equal(early.index, 0)
const strong = skills.map((s) => ({ ...s, mastery: 90 }))
assert.equal(currentMilestone(track, strong, now - 3 * 7 * 86400_000, now)!.index, 1)
assert.equal(currentMilestone(track, strong, now, now)!.index, 0)
const h3: ExerciseResult[] = [0, 1, 2].map((d) => ({ exerciseId: 'x', at: now - d * 86400_000, score: 1, metrics: { highest: 'A4' }, durationSec: 60 }))
assert.equal(streak(h3, now).current, 3)
assert.equal(streak(h3.slice(1), now).current, 2)
assert.equal(personalBests(h3).highest, 'A4')

console.log('engine selftest OK')
