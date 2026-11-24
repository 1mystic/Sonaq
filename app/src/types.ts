/* =====================================================================
   SHARED CONTRACTS: every module codes against these. Do not change a
   type without updating PLAN.md §Contracts. Additive optional fields OK.
   ===================================================================== */

/** Scientific pitch notation, e.g. "C4" (middle C), "F#3", "Bb2". Sharps "#", flats "b". */
export type NoteName = string

export type LangCode = 'en' | 'ja' | 'hi' | 'zh' | 'ko' | 'es' | 'it' | 'fr' | 'de' | 'ar' | 'la' | 'ta' | 'pt'

export type Skill =
  | 'pitch'       // pitch accuracy / intonation
  | 'range'       // range extension
  | 'breath'      // breath support & control
  | 'chest'       // chest voice
  | 'head'        // head voice
  | 'mix'         // mixed voice / passaggio
  | 'falsetto'
  | 'belt'
  | 'resonance'   // placement, forward/mask resonance, twang
  | 'tone'        // timbre colour: bright/dark/warm/sharp, depth
  | 'agility'     // runs, riffs, melisma
  | 'vibrato'
  | 'dynamics'    // volume control, messa di voce
  | 'rhythm'      // timing, groove, pulse
  | 'ear'         // intervals, chords, relative pitch
  | 'diction'     // articulation, consonants, vowels
  | 'pace'        // speaking rate, phrasing, pauses
  | 'expression'  // emotion, character, acting
  | 'health'      // vocal hygiene, warm-up/cool-down

export type Category =
  | 'warmup' | 'breath' | 'register' | 'pitch' | 'rhythm' | 'ear' | 'tone'
  | 'agility' | 'diction' | 'speech' | 'multilingual' | 'cooldown' | 'acting'

export type Level = 1 | 2 | 3 | 4 | 5 // 1 = absolute beginner … 5 = pro

export type VoiceType = 'bass' | 'baritone' | 'tenor' | 'alto' | 'mezzo' | 'soprano' | 'unknown'

export type TrackId =
  | 'hobbyist' | 'pop-singer' | 'rock-metal' | 'jazz-soul' | 'classical' | 'musical-theatre'
  | 'choir' | 'indian-classical' | 'kpop-jpop' | 'rapper' | 'voice-actor' | 'dubbing'
  | 'podcast-presenter' | 'tone-deaf-starter' | 'executive-presence'

/* ------------------------------------------------------------------ */
/* Exercise mechanics: what the Exercise Player renders & scores      */
/* ------------------------------------------------------------------ */

/** Semitone offsets relative to a root, e.g. 5-note scale [0,2,4,5,7,5,4,2,0]. */
export type Semitones = number[]

export type Mechanic =
  /** Hold one pitch steadily. Scored on cents accuracy + stability. root = from user's comfortable range. */
  | { kind: 'sustain'; offset: number; seconds: number; reps: number }
  /** Sing a pattern, transposed by `step` semitones each rep across the user's comfortable range (up then down). */
  | {
      kind: 'pattern'
      pattern: Semitones
      noteMs: number            // duration of each note
      syllables?: string[]      // one per note (e.g. sargam "Sa Re Ga…") else use exercise.syllable
      step: number              // transpose per rep (usually 1)
      reps: number              // number of transpositions
      startAt: 'low' | 'mid' | 'high' // where in comfortable range the root begins
    }
  /** Continuous slide (siren / Mandarin tone contour). points[].t is NORMALISED 0..1 of `seconds`; semis relative to root. */
  | { kind: 'glide'; points: { t: number; semis: number }[]; seconds: number; reps: number }
  /** Hear a note → sing it back. Random targets within range; the core tone-deaf trainer. */
  | { kind: 'match'; count: number; maxInterval: number; showTarget: boolean }
  /** Tap (or clap via mic onset) in time. pattern = onset times in beats within one bar. */
  | { kind: 'rhythm'; bpm: number; beatsPerBar: number; pattern: number[]; bars: number; input: 'tap' | 'voice' | 'either' }
  /** Ear training multiple choice. */
  | { kind: 'ear'; mode: 'interval' | 'chord' | 'higher-lower' | 'scale' | 'beat-count'; options: string[]; questions: number }
  /** Timed breath phases with animated guide. */
  | { kind: 'breath'; phases: { label: 'inhale' | 'hold' | 'exhale' | 'hiss' | 'sss' | 'rest'; seconds: number }[]; rounds: number }
  /** Read/speak/sing lines; record & play back; optional pitch trace. Multilingual, diction, voice acting. */
  | { kind: 'read'; lines: ReadLine[]; record: boolean; showPitch: boolean }
  /** Unscored step-by-step guided practice with timers (posture, straw phonation, massage). */
  | { kind: 'guided'; steps: { text: string; seconds: number }[] }

export interface ReadLine {
  text: string            // as displayed (native script allowed, e.g. "ありがとう")
  romanization?: string   // romaji / pinyin with tone marks / IAST-lite
  ipa?: string
  translation?: string
  focus?: string          // what to listen for, e.g. "flapped r", "rising tone 2"
  direction?: string      // acting/dubbing note, e.g. "whisper, scared"
}

export interface Exercise {
  id: string                   // kebab-case, globally unique, prefixed by pack: "tech-", "mus-", "lang-ja-", …
  title: string
  summary: string              // one line
  category: Category
  skills: Skill[]              // first = primary
  level: Level
  durationSec: number          // realistic estimate
  syllable?: string            // default sung sound: "lip trill", "ng", "mum", "nay", "ooh", "ah"
  instructions: string[]       // 2–6 short imperative steps
  why: string                  // the pedagogy, 1–2 sentences
  tips?: string[]
  cautions?: string[]          // vocal-health warnings
  mechanic: Mechanic
  tags?: string[]              // e.g. "sovt", "tone-deaf-friendly", "no-mic", "quiet", "speech"
  language?: LangCode
  voiceTypes?: VoiceType[]     // omit = all
}

/* ------------------------------------------------------------------ */
/* Lessons (concepts / theory): rendered by Learn screen             */
/* ------------------------------------------------------------------ */

export type VisualSpec =
  | { kind: 'keyboard'; from: NoteName; to: NoteName; highlight?: NoteName[]; labels?: 'note' | 'sargam' | 'solfege' | 'none' }
  | { kind: 'staff'; notes: NoteName[]; clef?: 'treble' | 'bass' }
  | { kind: 'beat-grid'; beatsPerBar: number; subdivision: 1 | 2 | 3 | 4; accents?: number[]; hits?: number[]; bpm?: number }
  | { kind: 'pitch-ladder'; notes: NoteName[]; highlight?: NoteName }
  | { kind: 'waveform'; compare: ('sine' | 'bright' | 'dark' | 'breathy' | 'pressed' | 'vibrato')[] }
  | { kind: 'anatomy'; focus: 'diaphragm' | 'larynx' | 'folds' | 'resonators' | 'posture' }
  | { kind: 'register-map'; voiceType?: VoiceType }
  | { kind: 'chord'; root: NoteName; quality: 'maj' | 'min' | 'dim' | 'aug' | '7' | 'maj7' | 'min7' | 'sus2' | 'sus4' }
  | { kind: 'interval'; from: NoteName; semitones: number }
  | { kind: 'tone-contour'; tones: { label: string; points: number[] }[] } // Mandarin tones etc.

export type LessonSection =
  | { type: 'text'; md: string }                                                   // simple markdown: **bold**, *italic*, lists
  | { type: 'visual'; visual: VisualSpec; caption?: string }
  | { type: 'listen'; label: string; notes: (NoteName | NoteName[])[]; bpm: number } // NoteName[] = chord
  | { type: 'callout'; tone: 'tip' | 'warning' | 'fun-fact'; md: string }
  | { type: 'try'; exerciseId: string; label?: string }

export interface QuizQuestion { q: string; options: string[]; answer: number; explain: string; audio?: (NoteName | NoteName[])[] }

export interface Lesson {
  id: string                 // "les-…"
  module: LessonModuleId
  order: number
  title: string
  summary: string
  level: Level
  minutes: number
  sections: LessonSection[]
  quiz?: QuizQuestion[]
}

export type LessonModuleId =
  | 'voice-basics'    // anatomy, breath, registers, health
  | 'pitch-ear'       // pitch, intervals, tone-deaf foundations
  | 'rhythm'          // pulse, beat, tempo, time signatures, subdivision, syncopation
  | 'harmony'         // scales, keys, chords, progressions
  | 'tone-style'      // timbre, genres, techniques per industry
  | 'speech-acting'   // pace, variation, character voices, mic technique, dubbing/lip-sync

export interface LessonModule { id: LessonModuleId; title: string; blurb: string; icon: string /* lucide name */ }

/* ------------------------------------------------------------------ */
/* Multilingual packs                                                  */
/* ------------------------------------------------------------------ */

export interface Phoneme { sound: string; romanization: string; ipa: string; englishHint: string; tip: string }

export interface LanguagePack {
  code: LangCode
  name: string
  nativeName: string
  flag: string                // emoji
  whyItHelps: string          // what this language trains in the voice
  skills: Skill[]
  phonemes: Phoneme[]
  exercises: Exercise[]       // ids "lang-<code>-…", category 'multilingual', language set
}

/* ------------------------------------------------------------------ */
/* Career tracks                                                       */
/* ------------------------------------------------------------------ */

export interface Milestone {
  id: string
  title: string
  description: string
  weeks: number
  focus: Skill[]                  // engine picks exercises matching these skills
  categories?: Category[]
  tags?: string[]                 // engine boosts exercises with these tags
  lessonIds?: string[]
  goals: string[]                 // human-readable, checkable outcomes
}

export interface CareerTrack {
  id: TrackId
  title: string
  tagline: string
  description: string
  icon: string                    // lucide icon name
  focusSkills: Skill[]
  weights: Partial<Record<Skill, number>> // 0–1 importance for engine
  milestones: Milestone[]
  realWorldTips: string[]
  recommendedLanguages?: LangCode[]
}

/* ------------------------------------------------------------------ */
/* User, progress & plan                                               */
/* ------------------------------------------------------------------ */

export type Goal = 'sing-better' | 'fix-pitch' | 'extend-range' | 'speak-better' | 'career' | 'fun' | 'choir' | 'rhythm' | 'professional-voice'

export interface UserProfile {
  name: string
  goals: Goal[]
  trackId: TrackId
  experience: 'new' | 'some' | 'trained'
  voiceType: VoiceType
  range?: { low: NoteName; high: NoteName }        // full detected range
  comfortable?: { low: NoteName; high: NoteName }  // used to transpose exercises
  baseline?: { pitchCents?: number; rhythmMs?: number; earScore?: number }
  dailyMinutes: 10 | 20 | 30 | 45
  languages: LangCode[]
  toneDeafConcern: boolean
  createdAt: number
  onboarded: boolean
}

export interface ExerciseMetrics {
  centsMeanAbs?: number   // mean absolute cents error while voiced
  inTunePct?: number      // % of voiced frames within ±25 cents
  stability?: number      // 0–1, low jitter
  lowest?: NoteName
  highest?: NoteName
  timingMeanAbsMs?: number
  correct?: number
  total?: number
  completedPct?: number   // for guided/breath/read
}

export interface ExerciseResult {
  exerciseId: string
  at: number              // epoch ms
  score: number           // 0–100
  metrics: ExerciseMetrics
  durationSec: number
  feel?: 'easy' | 'right' | 'hard'
  strain?: boolean        // user reported discomfort → engine backs off
}

export interface SkillState { skill: Skill; mastery: number /* 0–100 */; lastPracticed?: number; sessions: number }

export type SessionPhase = 'warmup' | 'technique' | 'musicianship' | 'track' | 'language' | 'cooldown'

export interface SessionBlock { phase: SessionPhase; exerciseId: string; reason: string }

export interface DailySession {
  date: string            // YYYY-MM-DD local
  blocks: SessionBlock[]
  estimatedMin: number
  focusMessage: string    // "Today: smoothing your break around E4"
  completed: string[]     // exerciseIds finished today
}

/* ------------------------------------------------------------------ */
/* Audio engine                                                        */
/* ------------------------------------------------------------------ */

export interface PitchFrame {
  t: number               // performance.now() ms
  hz: number | null       // null = unvoiced / silent
  clarity: number         // 0–1
  midi: number | null     // fractional midi (e.g. 60.23)
  note: NoteName | null   // nearest note name
  cents: number           // −50..+50 from nearest note
  rms: number             // 0–1 loudness
}
