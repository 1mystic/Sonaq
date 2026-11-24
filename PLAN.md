# Sonaq: adaptive vocal coach (master plan)

Mobile-first PWA, which becomes an Android APK through Capacitor. This document is the source of truth for every agent. Visual rules are in [DESIGN.md](DESIGN.md) and data contracts in [app/src/types.ts](app/src/types.ts).

> `Sunleaf Keys.zip` (the user's keyboard-learning prototype) is being ported into Instrument mode at `/instruments/keys`, restyled to this theme. Its original styles are never used.

---

## 1. Research summary (what the product is built on)

| Finding | Product decision |
|---|---|
| True congenital amusia affects only ~1.5% of people, while 10–15% are "poor-pitch singers" with a sensorimotor mapping problem, not a hearing one. Visual-feedback training improved pitch matching significantly more than audio-only training. | A **"Tone-deaf starter" track** with no shame. Every pitch exercise shows a **real-time pitch trace against the target** (visual feedback is the core mechanic). An honest screening uses "higher/lower" listening and is not a diagnosis. |
| Semi-occluded vocal tract (SOVT) exercises (straw, lip trill, hum) lower phonation threshold pressure. Short-term benefits are measurable; long-term and dosage evidence is thin. | Every session starts with SOVT warm-ups tagged `sovt`. Copy stays honest: "helps your voice warm up efficiently", with no miracle claims. |
| Real-time pitch detection works in-browser with the **McLeod Pitch Method** (`pitchy`, MIT, ESM). It returns pitch plus a 0–1 clarity score. | `pitchy` on an AnalyserNode with a 2048 buffer, clarity gate ≥0.9, RMS gate, and median smoothing. No server. |
| Capacitor WebView needs `RECORD_AUDIO` in the manifest **and** the WebView permission grant for getUserMedia. Device quirks exist. | Phase 3: Capacitor Android with the manifest permission and a runtime request. Test on real devices. Fallback: a native audio-capture plugin. |
| Competing apps converge on: a piano-key ruler next to the pitch trace, a scrolling note "highway", a range map with chest/mix/head colour zones, and hold-the-note games with stars. | Adopted in the Exercise Player and Range screens (see DESIGN.md). |
| Pedagogy: registers (chest, head, mix/passaggio, falsetto, belt, whistle), resonance (twang, mask), breath support (appoggio, hiss), agility, vibrato, messa di voce, vowel modification. | The `Skill` taxonomy in types.ts drives content tags, mastery tracking and plan generation. |
| Multilingual phonetics train new articulations: Japanese pure vowels and flapped r; Hindi retroflex and aspirated consonants plus sargam; Mandarin four tones (pitch contour control); Italian bel-canto vowels; Spanish trilled r; Korean tense consonants; Latin choral vowels. | **Language packs** with romanization, IPA, an English hint and a focus note. Mandarin tones reuse the `glide` mechanic, so tones are scored against a pitch contour. |

Sources: pitchy (github.com/ianprime0509/pitchy) · Peretz & Vuvan 2017 amusia prevalence · visual feedback pitch training (Psychology of Music 2021) · SOVT reviews (PMC4970513, bestbets 2684) · Ionic forum, getUserMedia in Capacitor.

---

## 2. Feature map

1. **Onboarding & assessment** (5 min): name and goals → career track pick → experience → mic permission → **range finder** (slide low and high) → **pitch-match test** (5 notes) → **rhythm tap test** (8 beats) → **ear test** (higher/lower × 5) → result card showing voice type estimate, range on a keyboard with zones, baseline scores, and the generated first plan.
2. **Home**: greeting top bar, today's session card (progress ring, "Start session" gradient CTA), focus message, streak, "Continue your track" carousel, quick tools (Tuner, Metronome, Range), recommended lessons.
3. **Daily session runner**: plays the blocks in order (warm-up → technique → musicianship → track → language → cool-down). After each exercise it asks for feel (easy / right / hard) and strain, then feeds the adaptive engine.
4. **Exercise Player**: one component per `Mechanic` kind.
   - `sustain`: pitch trace with a target band and a stability meter
   - `pattern`: highway of target notes plus a piano ruler and the live trace; reference notes play first, then the user sings
   - `glide`: target curve and trace
   - `match`: hear it, sing it, then see the cents error
   - `rhythm`: metronome plus tap pad or voice onset, with timing deltas
   - `ear`: MCQ with audio replay
   - `breath`: animated expanding orb with phase timer
   - `read`: lines with romanization, IPA and translation; record, play back and optional pitch trace
   - `guided`: step timers
   - Result screen: score, stars, metrics, "why this matters".
5. **Practice / Library**: browse every exercise by category, skill or level. Filters as chips, search with "Coach" pill.
6. **Learn**: modules → lessons with illustrated visuals (keyboard, staff, beat grid, pitch ladder, waveform, anatomy, register map, chord, interval, tone contour), listen buttons, callouts, "Try it" links into exercises, and a quiz.
7. **Career tracks**: pop, rock/metal, jazz/soul, classical, musical theatre, choir, Indian classical, K-pop/J-pop, rap, voice actor, dubbing, podcast/presenter, hobbyist, tone-deaf starter. Each has a milestone roadmap, focus skills and real-world tips.
8. **Languages (World Voice)**: pick a pack → phoneme cards (sound, IPA, hint, play reference via SpeechSynthesis when available) → exercises.
9. **Tools (console style)**: Tuner (LCD note plus cents needle), Metronome (Knob for BPM, LED readout, tap tempo), Range Meter, Drone/reference pitch, Recorder with playback.
10. **Profile & progress**: stats tiles, skill radar/bars, streak, history, settings (voice type, range re-test, daily minutes, track, languages, reset).
11. **Instrument mode** (`/instruments`): tuner (guitar/bass/uke/violin…), chord library, piano, pitch pipe, drone/tanpura, transposer, tap tempo + metronome sync, and the Keys course (ported Sunleaf).

## 3. Adaptive engine (src/engine)

- **Mastery model**: each `Skill` has mastery 0–100, starting from onboarding baselines. After a result:
  `mastery += k * (score - expected(level, mastery))`, with k = 0.15. Expected follows an Elo-like curve: harder exercises at low mastery move it more.
  - `feel: 'easy'` → +3 bonus
  - `'hard'` → −2
  - `strain: true` → no gain, plus a 24 h "rest" flag on belt/high-range skills
- **Exercise selection**: score = track weight(skill) × (100 − mastery)/100 × level fit (exercise level vs. mastery band) × freshness (penalise practised in the last 24 h, boost spaced review at 1/3/7 days) × tag boosts from the current milestone. Pick greedily per phase until `dailyMinutes` is reached.
- **Session template** (scaled to daily minutes): warm-up 15% (always SOVT plus breath), technique 35%, musicianship 20% (pitch/ear/rhythm; 40% when `toneDeafConcern`), track 20%, language 5–10% if languages are set, cool-down 5%.
- **Range transposition**: a pattern root comes from `comfortable`. startAt low = comfortable.low, mid = midpoint − 4, high = comfortable.high − pattern span. Reps never exceed comfortable.high + 2 semitones (stretch zone only at level ≥3).
- **Milestone progression**: advance when the mean mastery of milestone focus skills is ≥ the threshold (40/55/70/85 by index) **and** `weeks` have elapsed. The UI may offer a skip.
- **Voice type estimate**: from the detected range midpoint and extremes using standard ranges, labelled "estimate".

## 4. Architecture

```
app/src/
  types.ts            shared contracts (owner: lead)
  index.css           design tokens (owner: lead)
  ui/                 design-system components + console widgets   [Agent: ui-system]
  audio/              notes, pitch, synth, metronome, recorder, hooks [Agent: audio-engine]
  engine/             mastery, planner, transposition, scoring, assessment [Agent: plan-engine]
  store/              zustand stores (persist to localStorage)   [Agent: plan-engine]
  content/
    techniques.ts     vocal technique exercises                   [Agent: content-technique]
    musicianship.ts   pitch/ear/rhythm/tone-deaf exercises        [Agent: content-musicianship]
    speech.ts         speech, pace, diction, acting, dubbing      [Agent: content-speech]
    languages/        index.ts + ja, hi, zh, ko, es, it, la, fr   [Agent: content-languages]
    tracks.ts         career tracks                               [Agent: content-tracks]
    lessons/          index.ts (modules + lessons) + per-module files [Agent: content-lessons]
  screens/            route screens                                [Wave 2 agents]
  App.tsx             router + shell                               [lead integration]
```

Stack: Vite 8, React 19, TypeScript, Tailwind v4 (`@theme` tokens), react-router 7, zustand 5 (persist), pitchy, lucide-react, motion. PWA through vite-plugin-pwa. No backend in v1: all data is local.

### Module APIs (contracts between agents)

**audio/** (all browser-only, lazy-create one shared AudioContext)
```ts
// notes.ts
noteToMidi(n: NoteName): number; midiToNote(m: number): NoteName; midiToHz(m: number): number
hzToMidi(hz: number): number; transpose(n: NoteName, semis: number): NoteName
noteRange(low: NoteName, high: NoteName): NoteName[]; sargam/solfege labels: labelFor(n, root, system)
// context.ts
getAudioContext(): AudioContext; resumeAudio(): Promise<void>
// pitch.ts
startPitch(onFrame: (f: PitchFrame) => void): Promise<() => void>   // handles mic permission
// synth.ts  (pleasant piano-ish + voice-ish tones via oscillators/envelopes)
playNote(n: NoteName | number, durSec?: number, opts?: { when?: number; gain?: number; timbre?: 'piano' | 'voice' | 'sine' }): void
playSequence(items: (NoteName | NoteName[] | null)[], bpm: number, opts?): { stop(): void; done: Promise<void> }
playChord(notes: NoteName[], durSec?: number): void
startDrone(n: NoteName): () => void
stopAll(): void
// metronome.ts  (lookahead scheduler, sample-accurate)
createMetronome(): { start(bpm: number, beatsPerBar: number, onBeat?: (beat: number, time: number) => void): void; stop(): void; setBpm(b: number): void; isRunning(): boolean }
// onset.ts: detect claps/voice onsets for rhythm: startOnsets(cb:(t:number)=>void): Promise<()=>void>
// recorder.ts
startRecording(): Promise<{ stop(): Promise<Blob> }>
// speech.ts: speak(text, lang): uses SpeechSynthesis if a voice exists; returns boolean
// hooks.ts
usePitch(active: boolean): { frame: PitchFrame | null; history: PitchFrame[] /* last ~6 s */; error: string | null }
useMetronome(): {...}
// scoring.ts
scoreSustain(frames, targetMidi): ExerciseMetrics & { score }
scorePattern(frames, targets: { midi: number; start: number; end: number }[]): ...
scoreGlide(frames, curve: (t) => midi): ...
scoreRhythm(taps: number[], expected: number[]): ...
```

**engine/ + store/**
```ts
// engine/mastery.ts   updateMastery(skills: SkillState[], result: ExerciseResult, ex: Exercise): SkillState[]
// engine/planner.ts   buildDailySession(input: { profile, skills, history, exercises, track, date }): DailySession
// engine/transpose.ts rootForExercise(ex, profile): NoteName; patternTargets(mech, root): NoteName[][]  // per rep
// engine/assessment.ts estimateVoiceType(low, high): VoiceType; comfortableFromRange(range); initialSkills(profile): SkillState[]
// engine/milestones.ts currentMilestone(track, skills, startedAt): { milestone, index, progressPct }
// store/user.ts   useUser(): { profile, setProfile, patch, reset }
// store/progress.ts useProgress(): { skills, history, streak, addResult(r), todaySession, ensureToday() }
```

**ui/**: the components listed in DESIGN.md §6, all exported from `ui/index.ts`. Plus `ui/visuals/` with one renderer per `VisualSpec` kind and `PitchTrace` (canvas, piano ruler, targets, live frames).

## 5. Routes

| Path | Screen |
|---|---|
| `/` | Home (redirects to `/onboarding` if not onboarded) |
| `/onboarding` | multi-step assessment |
| `/session` | today's session runner |
| `/exercise/:id` | Exercise Player (standalone) |
| `/practice` | Library |
| `/learn`, `/learn/:moduleId`, `/lesson/:id` | Learn |
| `/tracks`, `/tracks/:id` | Career tracks |
| `/languages`, `/languages/:code` | World Voice |
| `/tools`, `/tools/tuner`, `/tools/metronome`, `/tools/range`, `/tools/recorder` | Console tools |
| `/profile` | Profile & progress |
| `/instruments` | placeholder |

Bottom nav: Home · Practice · Learn · Profile (Tools are reached from Home and Practice).

## 6. Content targets (v1)

| Pack | Count | Notes |
|---|---|---|
| techniques | ~45 | warm-up/SOVT, breath, chest, head, mix/passaggio, falsetto, belt (safe), resonance/twang, tone colour (bright/dark/warm/sharp/deep), agility/riffs, vibrato, dynamics, cool-down, vocal health |
| musicianship | ~30 | tone-deaf ladder (higher/lower → glide-to-match → single note match → 2-note → 3-note), intervals, chords, scales, pulse, subdivisions, syncopation, beat counting, call-and-response |
| speech | ~20 | pace, pausing, pitch variation/inflection, projection, articulation drills, tongue twisters, character voices, emotion range, dubbing lip-sync timing, mic technique, ADR loops |
| languages | 8 packs × 6–8 exercises | ja, hi, zh, ko, es, it, la, fr |
| tracks | 14 | 4–6 milestones each |
| lessons | 6 modules × 4–6 lessons | illustrated with VisualSpec |

## 7. Delivery waves

- **Wave 0 (lead, done)**: scaffold, tokens, DESIGN.md, types.ts, PLAN.md.
- **Wave 1 (parallel)**:
  - Sonnet: `ui-system`, `audio-engine`, `plan-engine`, `content-lessons`
  - Haiku: `content-technique`, `content-musicianship`, `content-speech`, `content-languages`, `content-tracks`
- **Wave 2 (parallel, Sonnet)**:
  - `screens-core` (Home, Onboarding, Session runner, Profile)
  - `screens-player` (Exercise Player + all mechanics + results)
  - `screens-explore` (Practice library, Learn + lesson renderer, Tracks, Languages, Tools)
- **Wave 3 (lead)**: integrate the router and shell, typecheck/build, then a smoke test in the browser.
- **Wave 4**: Capacitor Android (APK). Add `@capacitor/core`, `@capacitor/android`, the `RECORD_AUDIO` + `MODIFY_AUDIO_SETTINGS` permissions, WebChromeClient permission grant check, icons/splash, and `npx cap build android`.
- **Later**: Sunleaf instrument import, accounts/sync backend, AI coach (LLM feedback on recordings), song repertoire with backing tracks, choir part-singing, teacher mode.

## 8. Rules for all agents

1. Code only inside your owned paths. Import shared things from `@/types`, `@/ui`, `@/audio`, `@/engine`, `@/store`, `@/content`.
2. TypeScript strict, no `any` unless unavoidable. Run `npx tsc -p tsconfig.app.json --noEmit` and fix errors **in your files**. Errors caused by other modules that don't exist yet are acceptable in wave 1.
3. Follow DESIGN.md tokens exactly: no ad-hoc hex values or px sizes.
4. Content must be pedagogically correct and safe: include cautions for belt, high range, fry and growl; never promise medical outcomes; and recommend seeing an ENT or SLP for persistent hoarseness or pain.
5. Don't edit `types.ts`, `index.css`, `PLAN.md` or `DESIGN.md`. If a contract is missing something, add an optional local type and mention it in your final report.

---

## 9. Later phase: Song Studio (learn to sing your favourite songs)

**Goal:** the user imports an audio file of a song they love, then gets a guided, step-by-step way to learn to sing it, with feedback from recording themselves.

**Constraints:** Firebase free plan only, so audio stays on the device (IndexedDB, same store pattern as the Voice Archive). Files are the user's own, never uploaded or shared. Works offline.

**User flow**
1. **Import:** pick a local audio file (mp3/m4a/wav/ogg). Decode, show a waveform, store on device. Optional: paste lyrics and mark sections (verse, chorus, bridge) by tapping on the waveform.
2. **Analyse (on device):**
   - tempo and beat grid (onset and autocorrelation based)
   - key estimate (chroma)
   - lead melody contour (pitchy on the vocal line)
   - Full mixes make melody extraction unreliable, so offer three reference sources in order of quality: (a) a vocal stem or acapella the user supplies; (b) "hum the melody" capture where the user sings or hums it once and we build the reference from that; (c) a best-effort extraction from the mix, clearly labelled as approximate.
   - range check: compare the melody range with the user's measured comfortable range and suggest a transposition (+/- semitones) so it fits.
3. **Learn in steps** (the guided path, per section):
   - Listen: loop a phrase with the guide pitch line shown against the piano ruler.
   - Slow down: 50 to 100 percent speed without changing pitch (time-stretch with an AudioWorklet or a small SoundTouch-style library).
   - Echo: the app plays a phrase, the user sings it back.
   - Sing along: backing track plays, the user sings with the live pitch trace against the reference.
   - Full run: sing the whole song, then see a per-phrase report.
4. **Feedback:** reuse the Voice Archive analysis and scoring.
   - per phrase: in-tune percentage, timing offset against the beat grid, pitch drift
   - flags such as "chorus runs flat on the high note", plus targeted exercises (existing exercise ids) to fix them
   - best take per section and progress over time
5. **Recording with the backing track:** recommend headphones, apply the measured latency offset, record the mic only (mix nothing back in), save takes to the Voice Archive linked to the song.

**Data model (IndexedDB):** `songs` {id, title, artist?, addedAt, durationSec, bpm, keyGuess, sections[], lyrics?, referenceContour?, transposeSemis, practice:{sectionId: {bestScore, takes[]}}} and `songBlobs` {id, audio Blob}. Takes link to the Archive by id.

**Build order**
1. Import, decode, waveform, library list (reuses Archive storage).
2. Loop, A-B region, slow down without pitch change, transpose.
3. Reference contour: hum-to-build first, then stem import, then best-effort extraction.
4. Guided per-section path and live comparison UI (PitchTrace with the reference as the target "highway").
5. Per-phrase scoring and feedback, linked exercises, progress.

**Risks:** melody extraction from full mixes (set expectations in the UI); latency on Android (calibrate, headphones); large audio storage (show usage, offer delete, ask for persistent storage); copyright (local only, no upload, no sharing, no bundled songs).

---

## 10. Next session, first task: navigation and reachability audit (all screens, phone and wide)

**Goal:** every view and feature is easy to find and reach with a clean, consistent UI/UX flow, on phones, tablets, laptops and wide desktops.

**Checklist**
1. **Feature inventory:** list every route and feature (Home, Session, Exercise, Practice, Learn and lessons, Tracks, World Voice, Tools, Instruments and Keys course, Profile, Settings, Auth, Brand kit, Voice Archive, Song Studio when built).
2. **Reachability matrix:** for each, record how many taps/clicks from Home, and from the sidebar (lg+) and bottom nav (below lg). Target: any feature within 2 taps from anywhere; primary sections within 1.
3. **Navigation structure:**
   - decide what lives in the bottom nav on phones (4 to 5 items max), and what goes in a "More" sheet (Tools, Instruments, World Voice, Tracks, Archive, Settings)
   - make sidebar groups match that structure
   - consistent back behaviour and breadcrumbs on deep screens (lesson, track, instrument tool, archive take)
4. **Entry points:** Home quick actions for the top tasks; Settings and Account reachable from every screen (sidebar footer on desktop, a visible entry on mobile); Archive and Song Studio entries in Practice and Home.
5. **Screen-by-screen UX pass at 360, 390, 768, 1024, 1280, 1920** in both themes: layout, spacing, empty states, dead ends (screens with no way onward), sticky footers vs bottom nav, keyboard and focus order, tap target size, contrast.
6. **Flows to test end to end:** first run (onboarding to first session), daily practice, finding a lesson, changing track, using a tool, recording and reviewing a take, signing in and syncing, changing settings and theme, deleting an account.
7. **Remove redundancy:** during the audit, find and remove or merge duplicates so each thing has one clear home.
   - the same action offered in several places with no added value (for example Settings reachable from three spots on one screen, or several cards linking to the same page)
   - overlapping screens (Tools vs Instruments tuner and metronome, Recorder tool vs Voice Archive, Profile settings vs the Settings page)
   - repeated headers, titles and sections on a single screen; empty or placeholder UI; unused routes, components, CSS utilities and dead code
   - near-identical components that should be one shared component
   - Decide per case: keep one, link the others to it, or delete. Record each removal in the audit report.
8. **Deliverables:** a short audit report, fixes for every gap found, the new routes added to `app/e2e/smoke.mjs`, and screenshots at each width saved for the README.

---

## 11. Later phase: VoxSense ML model (plan only)

An on-device (browser WASM, ONNX Runtime Web) vocal technique and quality model: register (continuous chest to head), technique tags and an advisory strain score. It is trained on the Kaggle free tier, using a WavLM/MERT teacher distilled into a tiny student. The student uses a novel **Pitch-Conditioned Register Gating** mechanism (F0-FiLM, pitch-adversarial branch and ordinal register prototypes). The full lifecycle, datasets, cleaning, transforms, training notebooks, evaluation, go/no-go gates and integration plan are in [docs/ML-PLAN.md](docs/ML-PLAN.md). It is integrated only if the gates pass.
