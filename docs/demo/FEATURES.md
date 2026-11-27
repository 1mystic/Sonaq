# Sonaq feature catalogue

Sonaq is a free, on-device vocal coach for singing, speaking and career voice work. It runs as a web app (PWA) and as an Android APK. This catalogue lists what is built today. Each entry gives what it does, why it is different, and where to find it in the app.

Routes are shown as the app paths (for example `/songs/:id/learn`). The live app is https://sonaq-e3c8d.web.app.

Status key: **Live** means in the web app and the APK. **Live (web)** means in the web app; the APK build may lag. Anything not listed here is not part of the demo.

---

## 1. Flagship

### Cover Studio: your own voice, pitch-corrected on device
- **What:** Sing over a song's backing track. Sonaq tunes your take to the song's notes with TD-PSOLA pitch correction, lines it up in time with the track, and mixes it with the backing.
- **Why it is novel:** The correction runs entirely in the browser (a worker in `app/src/cover/`), so there is no cloud voice service and no upload. You control how hard it corrects (strength and retune speed), so you can get a natural result or a deliberately tuned one.
- **Where:** the Cover step in Learn this song (`/songs/:id/learn?step=cover`, also reached from the "Record a cover" banner on the song page). After a cover take, the report opens the Cover Studio sheet ("Open Cover Studio").
- **Also in it:**
  - **Auto-sync:** cross-correlation aligns your take to the reference melody and shows the automatic offset, with a manual sync nudge.
  - **Song removal:** when your mic hears the speakers, an adaptive echo canceller (`cover/aec.ts`) removes the known backing from the take before pitch tracking. Headphones still give the cleanest result, and the app says so.
  - **Compare versions:** an A/B control for the tuned and the raw take.
  - **Export:** MP3 (lamejs) and 16-bit WAV, plus "Save to My covers" in IndexedDB.

### Choir of You: harmonies from one voice
- **What:** One toggle ("Harmonies") adds three stacked harmony parts above and below your line, panned left and right with their own gains.
- **Why it is novel:** Harmonies are generated from your own pitch-corrected take, so a solo singer can hear a small choir without another recording.
- **Where:** Cover Studio sheet, Harmonies toggle (the preset is "Choir of You" in `cover/types.ts`).

### Share cards: vertical video or PNG for social
- **What:** Turns a cover or a practice take into a 1080 x 1920 vertical card, rendered as MP4 (or WebM where MP4 is not supported) with the audio clip, or as a PNG.
- **Why it is novel:** The card is drawn on device from your own take and score, so the clip is ready for Reels, Shorts and TikTok without an export tool.
- **Where:** "Share card" in Cover Studio, and "Share score card" on the Learn this song page after a take (`share/` module).

### Song Studio with Learn this song
- **What:** Import a song (audio stays on device). Sonaq estimates the tempo, key and sections, and builds a reference melody. Learn this song then walks you through six steps: Listen, Slow, Echo, Sing, Full, Cover.
- **Why it is novel:** A song becomes a practice path: you hear the melody on the piano keys, sing it back in small pieces, then sing the whole song and get a phrase-by-phrase report. Speed and phrase controls are built in.
- **Where:** `/songs` (library), `/songs/:id` (song page), `/songs/:id/learn` (the six steps). Import from the Songs screen.

### Stage focus view and karaoke
- **What:** A full-screen view for any Learn step. It shows the current lyric line large, the next line below, a pitch lane with the target melody, a play button, and the six step buttons along the bottom.
- **Why it is novel:** The lyric and the target note move together, so you read, sing and watch your pitch without looking away from the screen. Turn on "Open this view when singing" to open it automatically.
- **Where:** "Enter focus view" on the Learn page (`songs/Stage.tsx`, `KaraokeLines.tsx`).

### Lyrics Studio: tap-sync timing
- **What:** Paste lyrics or an LRC file. Lyrics can be timed from the melody automatically, or by tapping along to playback. Each line can have a translation or romanization line.
- **Why it is novel:** Timing is done by ear on a real song in the browser, and the same timed lines drive the karaoke view.
- **Where:** `/songs/:id/lyrics` ("Open Lyrics Studio" on the song page).

### Voice Map: your phonetogram that grows with practice
- **What:** A map of the notes you can sing, from the lowest to the highest, with your comfortable zone shaded. It fills in as you sing, using only confident pitch readings.
- **Why it is novel:** It is built from your own practice audio, not from a one-off test. It shows range growth over weeks, which a single range test cannot.
- **Where:** `/voice-map` (linked from the Studio hub and Profile). Data comes from live pitch frames (`voicemap/capture.ts`, gated at clarity 0.9).

### VoxSense: register and technique insights
- **What:** Per take, Sonaq shows an estimate of chest-to-head register position, a register class (chest, mix, head, falsetto), and technique tags (breathy, pressed, belt, fry, vibrato, straight, trill) with an advisory tension note. Live, a register meter sits in the Stage view.
- **Honest status:**
  - **Live today:** VoxSense Lite, an on-device DSP analyzer (`app/src/ml/lite.ts`). It is transparent heuristics (vibrato, steadiness, breathiness hint, harmonic measures from raw audio). Its register reading is a pitch-height proxy with capped confidence, and the UI says so.
  - **Not yet shipped:** the trained VoxSense model. Its design and training plan are in `docs/ML-PLAN.md`, and it is in the training pipeline stage. It will replace the Lite numbers only if it passes the evaluation gates in that plan.
- **Where:** Voice Archive take analysis (`/archive/:id`), and the register meter in the Stage view.

---

## 2. Coaching

### Adaptive daily session
- **What:** A daily plan of warm-up, technique, musicianship, track and cool-down blocks, scaled to your minutes per day. After each exercise you rate how it felt (easy, right, hard) and strain. The plan adapts to a per-skill mastery model.
- **Why it is novel:** The plan changes with how you actually sang, not a fixed course order.
- **Where:** Home (`/`) and Session (`/session`).

### 167 exercises with visual players
- **What:** Exercises in nine kinds (sustain, pattern, glide, match, rhythm, ear, breath, read, guided). Each has its own player and scoring, with live pitch trace, a piano-key ruler and stars.
- **Where:** Practice (`/practice`), exercise player (`/exercise/:id`), results after each run. Example IDs: `tech-hum-ng-sustain`, `tech-lip-trill-5note`, `tech-straw-siren`.

### 30 lessons with illustrated visuals
- **What:** Lessons in modules (voice basics, registers, pitch and ear, rhythm, tone and style, harmony and more) with listen buttons, callouts, a "Try it" link into exercises, and a short quiz.
- **Where:** Learn (`/learn`, `/learn/:moduleId`, `/lesson/:id`).

### 15 career tracks
- **What:** Routes for pop, rock and metal, jazz and soul, classical, musical theatre, choir, Indian classical, K-pop and J-pop, rap, voice actor, dubbing, podcast and presenter, hobbyist, and a tone-deaf starter. Each has a milestone roadmap, focus skills and real-world tips.
- **Where:** `/tracks`, `/tracks/:id` (for example `/tracks/voice-actor`, `/tracks/executive-presence`).

### Speaking and presenter practice
- **What:** Speech exercises (for example tongue twisters) and the presenter track. The Voice Archive analysis gives speech-rate and phrasing feedback on a recorded take.
- **Honest note:** the speech heuristics (syllable rate, uptalk) still need validation with real voices. The app presents them as feedback, not scores.
- **Where:** Tracks (`/tracks/executive-presence`), Practice speech filter, Voice Archive (`/archive`).

### World Voice: 8 language packs
- **What:** Sound-by-sound practice for other languages (Japanese, Hindi, Mandarin, Italian, Spanish, Korean, Latin and English packs). Each phoneme card has IPA, romanization, an English hint, a focus note and a reference sound where the browser provides one. Mandarin tones are scored against a pitch contour.
- **Honest note:** the IPA and romanization are being checked by native speakers (open item).
- **Where:** `/languages`, `/languages/:code` (for example `/languages/zh`).

### Voice Archive with on-device analysis
- **What:** Every take you save is stored on device with its analysis: pitch accuracy, steadiness, timing and feedback notes. You can compare takes over time.
- **Why it is novel:** A private, searchable record of your practice, with no upload of your recordings.
- **Where:** `/archive`, `/archive/:id`.

---

## 3. Tools

All tools live under `/instruments`, which is also reachable from the More menu on phones.

| Tool | What it does | Route |
|---|---|---|
| Tuner | Reads the note you sing or play, with an LCD readout and a cents needle | `/instruments/tuner` |
| Chord library | Chord reference for playing and singing over | `/instruments/chords` |
| Piano | On-screen keyboard for hearing and matching notes | `/instruments/piano` |
| Pitch pipe | Reference notes to match before you sing | `/instruments/pitch-pipe` |
| Drone | Sustained reference pitch for warm-ups and tuning | `/instruments/drone` |
| Transpose | Shifts a key up or down to fit your range | `/instruments/transpose` |
| Tempo | Tap tempo with a metronome sync | `/instruments/tempo` |
| Metronome | Click with tempo control | `/instruments/metronome` |
| Range | Maps your low and high notes on a keyboard | `/instruments/range` |
| Keys course | A keyboard-learning course (the Keys content lives only here) | `/instruments/keys` |

Why it is novel: the tools share one console look and feed the same pitch engine, so a warm-up can move from drone to tuner to exercise without leaving the app.

---

## 4. Platform

### Free, with no paid tier
- **What:** No subscription and no paywall. The backend uses the Firebase free (Spark) plan only: Auth, Firestore and Hosting.
- **Why it is novel:** A coach that costs nothing to run, so there is no pressure to upsell practice.

### Private on device
- **What:** Pitch detection, audio analysis, cover rendering and recordings run in your browser or the APK. Audio and songs stay in IndexedDB on your device. Signed-in accounts sync progress and settings to Firestore. Recordings are not uploaded.
- **Honest note:** "private" here means audio stays on the device. Progress and profile data sync when you sign in.

### Web app (PWA) and Android APK
- **What:** Install the web app to your home screen, or use the Android APK (Capacitor). The app is responsive from 360 px phones to 1920 px desktops, in dark and light themes.
- **Where:** https://sonaq-e3c8d.web.app. The APK is built from the same code.
- **Offline:** after the first load the core app works offline (confirm before relying on it for a live event).

### Share to Sonaq
- **What:** Share an audio file from another app into Sonaq (PWA share target, and an Android intent) to import it as a song.
- **Where:** Song import from the system share sheet, then `/songs`.

---

## Not in this kit

- YouTube connector (`/connectors`): still in progress and not part of the demo.
- The trained VoxSense model: see section 1, status.
- Accounts with a teacher mode and choir parts: planned, not built (see `PLAN.md`).
