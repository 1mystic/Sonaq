# Module API reference (as built in Wave 1)

This is for the screen agents. Import from `@/audio`, `@/engine`, `@/store`, `@/content` and `@/ui`. Read the source when a signature matters.

## @/audio (browser only)

- **Notes**:
  - `noteToMidi`, `midiToNote(m,{flats?})`, `midiToHz`, `hzToMidi`, `transpose(n,semis)`, `noteRange(lo,hi)`, `centsBetween`
  - `labelFor(n, root, 'note'|'sargam'|'solfege')`, `intervalName(semis)`, `chordNotes(root, quality)`
- **Context**: `getAudioContext()` and `resumeAudio()`. **Call `resumeAudio()` inside the first user gesture** (Start button).
- **Pitch**:
  - `startPitch(onFrame) → Promise<stop>`
  - `setRmsGate` / `getRmsGate`, `measureNoiseFloor(ms)`
  - Errors are thrown with readable messages.
- **Synth**:
  - `playNote(n, durSec=1, {when?, gain?, timbre?})`, `playChord(notes, dur)`
  - `playSequence(items, bpm, {beatsPerItem?, legato?, timbre?}) → {stop, done}`
  - `startDrone(n) → stop`, `stopAll()`
- **Metronome**:
  - `createMetronome() → {start(bpm, beatsPerBar, onBeat?(beat, audioTime, perfTime, sub), opts?), stop, setBpm, setSubdivision, isRunning, getBpm}`
  - `createTapTempo()`
- **Onsets**: `startOnsets(cb(perfMs), {offsetMs?}) → Promise<stop>`, for claps or "ta" syllables.
- **Recorder**: `startRecording() → {stop(): Promise<Blob>}`, `blobToUrl`.
- **Speech**: `speak(text, bcp47, rate) → boolean`, `hasVoice(lang)`, `stopSpeaking()`.
- **Hooks**:
  - `usePitch(active) → {frame, history, error, start, stop, getHistory}`. State updates arrive at about 30 fps; `getHistory()` returns the full-rate history for the last 6 s.
  - `useMetronome() → {running, bpm, beat, start(bpm, bpb, opts?, onBeat?), stop, setBpm}`
  - `useRecorder() → {recording, blob, url, error, start, stop, clear}`
- **Scoring** (pure; each returns `ExerciseMetrics & {score}`):
  - `scoreSustain(frames, targetMidi)`
  - `scorePattern(frames, targets: {midi,start,end}[])`: times are perf ms, the first 120 ms of each note is ignored, and octave errors get 50%.
  - `scoreGlide(frames, curve:(tMs)=>midi, startT?)`
  - `scoreRhythm(tapsMs, expectedMs)`: within ±60 ms is perfect, within ±150 ms is ok.
  - `scoreMatch(frames, targetMidi)`
- ⚠️ A steady but wrong pitch scores 0 in `scoreSustain`. In the UI, show a **closeness** score (for example `max(0, 100 - centsMeanAbs/2)`) and an encouraging message for tone-deaf-friendly exercises. Don't show only a red 0.

## @/engine (pure)

- **Notes**: `noteToMidi`, `midiToNote`, `seededRng(seed)`
- **Assessment**:
  - `estimateVoiceType(low, high)`, `comfortableFromRange({low,high})`
  - `initialSkills(profile)`, `defaultProfile()`
  - `ALL_SKILLS`, `VOICE_RANGES`
- **Mastery**: `updateMastery(...)`, `updateMasteryDetailed(...)`. The store calls these for you.
- **Transpose**:
  - `rootForExercise(ex, profile) → NoteName`
  - `patternTargets(mech, root, comfortable, ex.level) → NoteName[][]` (one array per rep)
  - `sustainTarget(mech, profile) → NoteName`
  - `glideCurve(mech, root) → {t /*seconds*/, midi}[]` (interpolate it yourself)
  - `matchTargets(mech, comfortable, rng)`
  - `comfortableOf(profile)`: falls back to defaults when no range has been measured
- **Planner**: `buildDailySession(...)` (the store wraps it), plus `SKILL_LABEL` (a Skill → display label map) and `PHASE_ORDER`.
- **Milestones**: `currentMilestone(track, skills, startedAt, now) → {milestone, index, progressPct, meanMastery, threshold, weeksElapsedInMilestone} | null`
- **Stats**:
  - `streak(history, now) → {current, longest}`
  - `weeklyMinutes(history, now) → {total, byDay}`
  - `skillAverages`, `personalBests(history)`
  - `recommendLessons(skills, lessons, count, doneIds)`

## @/store (zustand, persisted)

- `useUser`: `profile`, `setProfile`, `patch(partial)`, `completeOnboarding(partial?)`, `reset`.
- `useProgress`:
  - state: `skills`, `history`, `restUntil`, `trackStartedAt`, `trackId`, `todaySession`
  - `addResult(result, exercise?)`: **pass the exercise**
  - `ensureToday()` and `regenerateToday()` are async. Call them in an effect.
  - `initSkills()`: call after onboarding
  - `streak()`, `resetProgress()`
- `useStreak()`: reactive number.
- `useSettings`: `pitchLabels`, `referenceTimbre`, `metronomeSound`, `rmsGate`, `latencyOffsetMs`, `haptics`, `set(patch)`, `reset()`.

## @/content

`allExercises`, `getExercise(id)`, `allLessons`, `getLesson(id)`, `lessonModules`, `careerTracks`, `getTrack(id)`, `languagePacks`.

Data conventions:
- Glide `points[].t` is a 0..1 fraction of `seconds`.
- Beat-grid `hits` and `accents` are slot indices (`beat*subdivision+sub`).
- Tone-contour points use a 1–5 scale.
- Rhythm `pattern` values are beat offsets within a bar, in quarter-note units.

## @/ui

See `src/ui/index.ts` and the showcase at `src/ui/Showcase.tsx`. The key components are Screen, TopBar, Button, IconButton, Chip, SegmentedControl, SearchBar, SectionHeader, ListRow, MediaTile, Card, StatTile, ProgressBar, ProgressRing, BottomNav, Sheet, MicButton, Stars, Tag, the console set (ConsolePanel, Knob, LCD, LedReadout, Led, ToggleSwitch, ConsoleButton), `<Visual spec/>` and **PitchTrace**.
