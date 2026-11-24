import { allExercises } from '@/content'
import type { FeedbackItem, Take } from './types'

const exists = new Set(allExercises.map((e) => e.id))
/** Keep only ids that really exist; fall back to a skill filter. */
function ex(ids: string[], fallbackSkill?: string): string[] {
  const ok = ids.filter((i) => exists.has(i))
  if (ok.length || !fallbackSkill) return ok
  return allExercises.filter((e) => e.skills.includes(fallbackSkill as never)).slice(0, 2).map((e) => e.id)
}

const dateLabel = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/** Rule-based, warm feedback. `previous` = earlier takes of the same kind (any order). */
export function buildFeedback(take: Pick<Take, 'kind' | 'analysis' | 'targetNote' | 'createdAt'>, previous: Take[]): FeedbackItem[] {
  const a = take.analysis
  if (!a) return []
  const strengths: FeedbackItem[] = []
  const tips: FeedbackItem[] = []
  const prev = previous
    .filter((p) => p.analysis && p.createdAt < take.createdAt)
    .sort((x, y) => y.createdAt - x.createdAt)[0]
  let compare: FeedbackItem | null = null

  if (a.voicedPct < 15 && a.activePct < 30) {
    tips.push({ tone: 'tip', title: 'Not much sound picked up', detail: 'This take was mostly quiet. Try moving a little closer to the mic and recording somewhere calm, then give it another go.' })
  }
  if (a.loudness.clipping) {
    tips.push({ tone: 'tip', title: 'A little too close to the mic', detail: 'The loudest moments distorted. Step back a hand width or sing slightly softer so your tone stays clean.', suggestedExerciseIds: ex(['tech-dynamics-crescendo-sustain'], 'dynamics') })
  }

  if (take.kind !== 'speaking') {
    const p = a.pitch
    if (a.inTunePct !== null) {
      const ref = a.inTuneRef === 'target' ? `your target ${take.targetNote ?? 'note'}` : 'the nearest note'
      if (a.inTunePct >= 80) strengths.push({ tone: 'strength', title: 'Your pitch lands well', detail: `${a.inTunePct}% of your sound sat within 25 cents of ${ref}. That is solid intonation.` })
      else if (a.inTunePct < 55) tips.push({ tone: 'tip', title: 'Pitch is wandering a little', detail: `About ${a.inTunePct}% of your sound was close to ${ref}. That is very normal and trainable. Slow, matching exercises train the ear and voice together.`, suggestedExerciseIds: ex(['mus-siren-to-note', 'mus-sustain-fifth'], 'pitch') })
    }
    if (a.stabilityCents !== null) {
      if (a.stabilityCents <= 15) strengths.push({ tone: 'strength', title: 'Steady held notes', detail: `Your sustained notes drifted only about ${Math.round(a.stabilityCents)} cents. That steadiness comes from good breath support.` })
      else if (a.stabilityCents > 30) tips.push({ tone: 'tip', title: 'Held notes drift', detail: `Your long notes moved about ${Math.round(a.stabilityCents)} cents. A gentle hum with steady airflow is the quickest way to settle them.`, suggestedExerciseIds: ex(['tech-hum-ng-sustain', 'mus-sustain-stability']) })
    }
    if (a.vibrato) {
      const v = a.vibrato
      if (v.rateHz >= 4.5 && v.rateHz <= 7.5 && v.extentCents <= 100) strengths.push({ tone: 'strength', title: 'Natural vibrato', detail: `We heard a ${v.rateHz} Hz vibrato about ${v.extentCents} cents wide. That is right in the pleasing range.` })
      else tips.push({ tone: 'tip', title: 'Vibrato could be smoother', detail: `Your vibrato ran at ${v.rateHz} Hz, ${v.extentCents} cents wide. Aim for around 5 to 7 Hz and a gentler width, with a relaxed throat.`, suggestedExerciseIds: ex(['tech-vibrato-pulse'], 'vibrato') })
    }
    if (p) {
      if (p.spanSemitones >= 12) strengths.push({ tone: 'strength', title: 'Wide range in one take', detail: `You covered ${Math.round(p.spanSemitones)} semitones, from ${p.lowNote} to ${p.highNote}.` })
      else if (p.spanSemitones < 7 && a.voicedPct >= 25 && take.kind === 'singing') tips.push({ tone: 'tip', title: 'Room to explore your range', detail: `This take stayed within ${Math.round(p.spanSemitones)} semitones. Gentle sirens help you stretch higher and lower without strain.`, suggestedExerciseIds: ex(['tech-straw-siren', 'tech-ng-siren-glide'], 'range') })
    }
    if (a.loudness.dynamicRangeDb > 0 && a.loudness.dynamicRangeDb < 6 && a.voicedPct >= 25) {
      tips.push({ tone: 'tip', title: 'Try more light and shade', detail: 'Your volume stayed very even. Playing with soft and strong moments adds feeling to a phrase.', suggestedExerciseIds: ex(['tech-dynamics-crescendo-sustain'], 'dynamics') })
    }
    if (prev?.analysis) {
      const pa = prev.analysis
      const when = dateLabel(prev.createdAt)
      if (p && pa.pitch) {
        const d = Math.round(p.spanSemitones - pa.pitch.spanSemitones)
        if (d >= 1) compare = { tone: 'strength', title: 'Your range is growing', detail: `Your range grew by ${plural(d, 'semitone')} since ${when}.` }
      }
      if (!compare && a.inTunePct !== null && pa.inTunePct !== null && a.inTunePct - pa.inTunePct >= 5)
        compare = { tone: 'strength', title: 'Better intonation', detail: `Your in-tune share rose from ${pa.inTunePct}% to ${a.inTunePct}% since ${when}.` }
      if (!compare && a.stabilityCents !== null && pa.stabilityCents !== null && pa.stabilityCents - a.stabilityCents >= 4)
        compare = { tone: 'strength', title: 'Steadier than before', detail: `Your held notes are about ${Math.round(pa.stabilityCents - a.stabilityCents)} cents steadier than on ${when}.` }
    }
  } else if (a.speech) {
    const s = a.speech
    if (s.syllablesPerMin !== null) {
      if (s.syllablesPerMin > 330) tips.push({ tone: 'tip', title: 'A touch quick', detail: `Your pace came out around ${s.syllablesPerMin} syllables a minute (an estimate). Slowing slightly gives listeners time to absorb each idea.`, suggestedExerciseIds: ex(['sp-pace-control', 'sp-exec-status-update-pace']) })
      else if (s.syllablesPerMin < 170) tips.push({ tone: 'tip', title: 'Unhurried pace', detail: `Around ${s.syllablesPerMin} syllables a minute (an estimate). A little more momentum can keep energy up, while keeping your clear pauses.`, suggestedExerciseIds: ex(['sp-pace-control'], 'pace') })
      else strengths.push({ tone: 'strength', title: 'Comfortable pace', detail: `Roughly ${s.syllablesPerMin} syllables a minute (an estimate), an easy speed to follow.` })
    }
    const mins = Math.max(0.25, a.durationSec / 60)
    if (s.pauseCount / mins >= 3) strengths.push({ tone: 'strength', title: 'You use pauses', detail: `${plural(s.pauseCount, 'pause')}, averaging ${s.meanPauseSec} s. Pauses make your points land.` })
    else if (a.durationSec >= 15) tips.push({ tone: 'tip', title: 'Add a few pauses', detail: 'You spoke with very few pauses. A short silence before a key idea gives it weight and gives you a breath.', suggestedExerciseIds: ex(['sp-exec-pauses-emphasis'], 'pace') })
    if (s.variation === 'monotone') tips.push({ tone: 'tip', title: 'Let your pitch move more', detail: `Your pitch varied by about ${s.pitchSdSemitones} semitones. Lifting key words adds colour and keeps people listening.`, suggestedExerciseIds: ex(['sp-inflection-ladder'], 'expression') })
    else if (s.variation === 'expressive' || s.variation === 'very-animated') strengths.push({ tone: 'strength', title: 'Expressive delivery', detail: `Your pitch moved about ${s.pitchSdSemitones} semitones, which sounds engaged and alive.` })
    if (s.phraseCount >= 3 && s.uptalkCount / s.phraseCount >= 0.5) tips.push({ tone: 'tip', title: 'Many sentences end upward', detail: `${s.uptalkCount} of ${s.phraseCount} phrases ended with a rise. That can sound like a question. Landing statements downward sounds more certain.`, suggestedExerciseIds: ex(['sp-exec-downward-inflection']) })
    if (prev?.analysis?.speech) {
      const ps = prev.analysis.speech
      if (ps.variation === 'monotone' && s.variation !== 'monotone')
        compare = { tone: 'strength', title: 'More expression', detail: `Your pitch variety improved from ${ps.pitchSdSemitones} to ${s.pitchSdSemitones} semitones since ${dateLabel(prev.createdAt)}.` }
    }
  }

  const out: FeedbackItem[] = [...strengths.slice(0, 2)]
  if (compare) out.push(compare)
  if (!out.length) out.push({ tone: 'strength', title: 'Every take is progress', detail: `You captured ${Math.round(a.durationSec)} seconds of your voice. Recording regularly is how you will hear your own growth.` })
  for (const t of tips) if (out.length < 5) out.push(t)
  if (out.length < 3) {
    out.push({ tone: 'tip', title: 'Try the same take again', detail: 'Record the same phrase next week. Comparing like with like shows your progress clearly.' })
  }
  return out.slice(0, 5)
}
