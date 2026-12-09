# Sonaq: handoff (read this first)

> Last updated 2026-11-25. This is the single, current snapshot for the next Claude session or agent. Older dated notes were folded in; git history has the details.
>
> **Docs:**
> - [PLAN.md](PLAN.md): product, architecture, later phases §9 to §11
> - [DESIGN.md](DESIGN.md): the v2 block at the top is binding
> - [API.md](API.md): module APIs
> - [BRAND.md](BRAND.md)
> - [docs/UX-AUDIT.md](docs/UX-AUDIT.md): IA and reachability
> - [docs/ML-PLAN.md](docs/ML-PLAN.md): VoxSense, plan only
> - [app/ANDROID.md](app/ANDROID.md)

## 1. What Sonaq is

An adaptive vocal coach covering singing, speaking and career voice work. It is a mobile-first React web app and PWA, shipped as an Android APK through Capacitor.

- **Live web:** https://sonaq-e3c8d.web.app (Firebase Hosting)
- **Repo:** https://github.com/1mystic/Sonaq (branch `main`)
- **Latest release:** v1.3.0 (older releases deleted on purpose)
- **Local root:** `/Users/1mystic/Downloads/music-learn`. The app is in `app/`.

## 1b. Added 2026-11-25
- **Cover Studio** (`app/src/cover/`): on-device TD-PSOLA pitch correction in the user's own voice, auto-sync to the reference melody, Choir of You harmonies, mix, MP3 (lamejs) / WAV export, `sonaq-covers` IndexedDB. Entry: Cover step in Learn this song, and the banner on the song page.
- **Share cards** (`app/src/share/`): vertical 1080x1920 clip (MediaRecorder mp4/webm) or PNG.
- **Karaoke + Stage** (`songs/lyrics.ts`, `screens/songs/Stage.tsx`, `KaraokeLines.tsx`, `LyricsEditor.tsx`): LRC paste, auto-time from melody, tap to sync, full-screen focus view for every Learn step. Learn this song is now a full-width two-column section.
- **Headphones reminder** (`ui/RecordTips.tsx`): shown before every recording. The smoke test accepts it.
- **Voice Map** (`app/src/voicemap/`, `/voice-map`, entry in Profile): phonetogram fed from `startPitch`.
- Sheet is portaled to body (z-55); RecordTips z-58; Stage z-55.

## 1c. Added 2026-11-27
- **Song page** split: `/songs/:id` (waveform, transport, reference, Learn card, covers; equal-height columns via `TwoPane stretch`), `/songs/:id/learn` (LearnPath with Practice controls panel), `/songs/:id/lyrics` (Lyrics Studio ported from RomanjiClip: timeline, tap sync, timings table, onset align, LRC/JSON).
- **TopBar** has `meta` and `subtitle` props rendered in the title column. Use them, never a loose `<p>` under a TopBar.
- **Cover Studio** removes song bleed (`cover/aec.ts`, GCC-PHAT + block NLMS + residual suppressor) and gates take quality (`cover/quality.ts`).
- **VoxSense**: `ml/` Kaggle pipeline (untrained), `app/src/ml/` Lite analyzer + RegisterMeter in Stage. Drop `voxsense-tiny.int8.onnx` into `app/public/models/` after training (see `ml/README.md`).
- **YouTube Music connector** is STREAM-ONLY by design (user decision): paste a link, official IFrame player, no Google API, no OAuth. OAuth playlist sync is a documented later upgrade (`docs/CONNECTORS.md`). No YouTube downloading, ever. The OAuth sync is BUILT on the LOCAL-ONLY branch `feat/yt-playlist-sync` (commit f25dbb0, worktree `.claude/worktrees/agent-a5580acd7f7cdbb59`), off by default behind `VITE_YT_OAUTH=1`. Do not push or merge it until the user finishes the Google Cloud steps in that branch's `docs/CONNECTORS.md`. Before merging, lazy-load `FromPlaylists` in Home so the default build ships no YouTube API code. Connectors now live in Profile and Settings (Connected services), not the sidebar.
- **Share to Sonaq**: PWA `share_target` (`public/share-sw.js`) + Android `ShareTargetPlugin.java` (UNCOMPILED here: no JDK; the next manual APK workflow run will compile it).
- **Nav**: Home, Studio, Songs, Practice; Explore = Instruments and tools, Career tracks, Learn (World Voice inside Learn), Connectors.
- **Audit**: `npm run test:audit` (dev server on 5194) runs 263 functional checks in headless Chromium. Run it after touching audio, songs dsp, cover or ml.
- **Demo kit**: `docs/demo/`.
- Open items: piano and drone ignore the A4 reference setting (tuner and pitch pipe honour it); real-device tests of share target, YouTube playlists and APK mic; train VoxSense on Kaggle.

## 1d. Added 2026-12-09
- **Classical Indian instruments** (Instruments hub, "Classical Indian"): Tabla tala player (`tabla`), Harmonium, Shruti box, Swarmandal, Raga explorer with sing along (`raga`, 20 ragas), Sargam mode in the Tuner, Indian string presets. Code in `app/src/audio/indian/` (theory, ragas, talas, synth, scheduler) and `app/src/screens/instruments/tools/*Tool.tsx`; shared Sa and intonation in `indianStore.ts`. Audit section `indian` (71 checks) in `app/e2e/audit.indian.mjs`; full `npm run test:audit` is 334/334. Worth a musician's review: Carnatic vadi/samvadi shown as amsa notes, Ektaal markers and some vadi/samvadi choices, sitar/sarod/veena presets are common settings only.
- **Demo assets**: `snapshots/` holds 22 stills and a README; the demo video and teaser are in `snapshots/video/` (about 8 MB total, kept small on purpose: 1600x900, no audio; do not commit larger renders). Re-record with `node app/e2e/demo-video.mjs` (supports `--scenes`, `--assemble`, `--stills`; needs the dev server on a spare port, never 5173; keep it light: one browser at a time). `docs/demo/` has the feature catalogue, demo script, workflows and pitch copy.
- **Profile normalisation**: saved profiles are completed from defaults on load and on cloud restore (`normalizeProfile` in `store/user.ts`); this fixed the daily session stuck on "Planning...".
- Release v1.4.0 (dev-signed, no Firebase) is the only release. Still pending from the user: GitHub secrets (section 6), VoxSense Kaggle training, and the Google Cloud steps before the local branch `feat/yt-playlist-sync` can be merged.

## 2. Stack and layout

Vite 8, React 19, TS, Tailwind v4 (`@theme` tokens in `app/src/index.css`), react-router 7 **HashRouter**, zustand persist (keys `sonaq-*`), pitchy, motion, Capacitor 8 (Android), Firebase (Auth + Firestore, lazy-loaded), and IndexedDB for on-device audio.

```
app/src/
  types.ts          shared contracts (Exercise, Mechanic, Lesson, Track, Profile, ...)
  index.css         design tokens + utilities (interactive, nav-glass, field, scrollbars, themes)
  App.tsx           routes, Sidebar (lg+), BottomNav + More sheet (<lg), EntryRedirect
  ui/               design system (PageHeader/TopBar/BackButton, Card, ListRow, MediaTile, Sheet,
                    Select, console widgets, PitchTrace, visuals/ incl. LessonArt + StepArt)
  audio/            pitch detection, synth, metronome, onsets, recorder, scoring
  engine/           mastery, planner, transpose, milestones, stats (pure)
  store/            user, progress, settings (+ apply* helpers), cloud.ts (Firestore sync)
  content/          167 exercises, 30 lessons, 15 tracks, 8 language packs, keys/ (Keys course)
  archive/          Voice Archive storage + on-device analysis + feedback
  songs/            Song Studio: db, analysis (BPM/key/contour), WSOLA player, scoring
  firebase/         config (from env), auth helpers
  brand/            Logo, LogoMark, Wordmark, BrandKit
  screens/          landing, auth, onboarding, Home, Session, player/, explore/, instruments/,
                    keys/, archive/, songs/, Studio, Profile, settings/
```

**Routes:** `/welcome` (landing, the default for new visitors), `/auth`, `/onboarding`, `/`, `/session`, `/exercise/:id`, `/practice`, `/learn[/:moduleId]`, `/lesson/:id`, `/tracks[/:id]`, `/languages[/:code]`, `/studio`, `/archive[/:id]`, `/songs[/:id]`, `/instruments/*` (tuner, chords, piano, pitch-pipe, drone, transpose, tempo, metronome, range, keys/*), `/profile`, `/settings`, `/brand`, `/dev/ui`. Legacy `/tools/*` paths redirect.

**Navigation:**
- Phone bottom nav: Home, Practice, Learn, Studio, More.
- Sidebar on lg+: the same groups, plus a footer with Today, Profile, Settings and the theme toggle.
- Every screen except Home has the shared `BackButton`, which uses smart back with a `parentOf()` fallback.

## 3. How to verify (run before every commit)

```bash
cd app
npx tsc -p tsconfig.app.json --noEmit
npm run test:unit            # audio, engine, archive, songs self-tests
npm run build && npx cap sync android
npx vite preview --port 4173 --strictPort &   # then:
BASE=http://localhost:4173 PW_CHROMIUM_PATH=~/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell \
  [SMOKE_QUICK=1] node e2e/smoke.mjs <outdir>    # 35 routes x dark/light x phone/tablet/desktop
```

Playwright for ad-hoc checks is installed in the session scratchpad. Re-install it with `npm i playwright@1.57` in any scratch dir, and use the cached chromium above via `executablePath`. Seed an onboarded user with localStorage `sonaq-user` = `{"version":1,"state":{"profile":{...,"onboarded":true}}}`, then reload. Light theme is `sonaq-settings` = `{"version":2,"state":{"theme":"light"}}`.

## 4. Ship and deploy

- **Commit:** single-line message, **no co-author trailer** (user rule). Push to `origin main`.
- **Web:** `cd app && npm run build && cd .. && firebase deploy --only hosting --project sonaq-e3c8d`. The `.env.local` must exist locally for the Firebase config.
- **APK (manual only, never on push):** `gh workflow run android.yml -R 1mystic/Sonaq -f version=X.Y.Z -f release=true`, then `gh run watch`. The CI runs on ubuntu-24.04, uses the runner's preinstalled Android SDK, runs the tests, builds the release and debug APKs, verifies them, and publishes the release.
- **Keep releases clean:** after a new release is verified, delete the older ones: `gh release delete vOLD --cleanup-tag --yes`.

## 5. Firebase (project `sonaq-e3c8d`, FREE Spark plan only)

- Auth providers email/password and Google are enabled (`firebase.json` → `auth`).
- Firestore `(default)` is in `asia-south1`. Rules in `firestore.rules`: only `users/{uid}/**` for the owner.
- The web config comes from `app/.env.local` (gitignored; template in `.env.example`). `app/android/app/google-services.json` is gitignored.
- Android app `1:178942926446:android:ce60ec37746fbe33ab107f` has the release SHA-1/256 registered.
- No Cloud Storage or Functions (they would need the paid plan). Recordings and songs stay on the device in IndexedDB.

## 6. User actions still pending (the permission system blocks Claude from these)

**GitHub secrets** (the list is currently EMPTY, so the APK is dev-key signed and has no Firebase). Ask the user to run:

```bash
cd ~/.sonaq-signing && base64 -i sonaq-release.p12 | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64 -R 1mystic/Sonaq && gh secret set ANDROID_KEYSTORE_PASSWORD -R 1mystic/Sonaq < password.txt && gh secret set ANDROID_KEY_PASSWORD -R 1mystic/Sonaq < password.txt && printf sonaq | gh secret set ANDROID_KEY_ALIAS -R 1mystic/Sonaq && cd /Users/1mystic/Downloads/music-learn && gh secret set -f app/.env.local -R 1mystic/Sonaq && base64 -i app/android/app/google-services.json | tr -d '\n' | gh secret set GOOGLE_SERVICES_JSON_BASE64 -R 1mystic/Sonaq
```

The signing key is at `~/.sonaq-signing/` (alias `sonaq`). It's outside the repo, and the user should back it up.

Also pending:
- Restrict the Firebase web API key to the site domains in the Google Cloud console.
- A native-speaker review of the language packs (IPA and romanization were written from memory).
- The Google sign-in support email is set to the CLI account; change it in the console if needed.

## 7. Known gaps / next work (priority order)

0. **Cover Studio tunes the backing track too (TOP PRIORITY, user reported).** Without headphones the mic captures the song from the speakers, so the bleed is pitch-shifted with the voice. Fix: in `app/src/cover/mix.ts`, before pitch tracking, remove the known backing from the mic take: align the played song segment to the take (cross-correlation, reuse `alignMs`), then subtract it with an adaptive NLMS / frequency-domain echo canceller (we have the exact reference signal), plus a spectral gate on residual bleed. Only the cleaned voice goes through PSOLA; the original track is mixed back separately and in sync. Also record with `echoCancellation: true` when headphones are not detected, and show a warning in Cover Studio when bleed energy is high. Add a selftest: synthetic voice + delayed backing, assert backing energy drops > 15 dB after cancellation.
1. **Real-device testing of the APK:** mic permission in the WebView, Google native sign-in (needs the secrets), and audio latency.
2. **Real-voice validation:** Voice Archive speech heuristics (syllable rate, uptalk), Song Studio scoring, and time-stretch artefacts below 60% speed. Melody extraction from full mixes is approximate.
3. **Onboarding:** `/onboarding?quick=1` ("Try it now") is ignored. Implement a short path that jumps to the mic/range step.
4. **Settings:** these are stored but unused: `compact` density (no CSS yet), `cbSafe`, `captions`, `showTargetHints`, `reminder` (no native reminders), `metronomeSound` (the synth has no sound option).
5. **Exercise player:** it doesn't record the exercise audio. "Save a take" records a fresh one.
6. **Back arrow:** on sidebar-less focus flows (`/session`, `/lesson/*`, `/auth`) at lg, the arrow x is 380 vs 324 elsewhere (a centred column). Accepted for now.
7. **Later phases** (planned, not built): VoxSense ML model (`docs/ML-PLAN.md`), a Song Studio follow-up, accounts with a teacher mode, and choir parts.

## 8. Working rules (from the user, keep following)

- **Delegate** substantial tasks to Sonnet and Haiku subagents with clear, non-overlapping file ownership. The lead integrates, verifies with screenshots, commits and deploys.
- **Commits:** single line, no co-author. **GitHub Actions:** manual only, so the user's inbox isn't spammed.
- **Design:**
  - one soft pale apricot accent mixed with white for glassy gradients
  - consistent hover fill and entrance motion
  - dark and light themes
  - responsive 360 to 1920
  - icons only, no emoji
  - **no em dashes** in any text
- **Brand:** Sonaq. Sunleaf styles are never used. Its content lives only in the Keys course (`/instruments/keys`).
- **Free tiers only:** Firebase Spark, Kaggle for ML training.
- **Never commit secrets:** `.env*`, keystores, `google-services.json`. Run `git status` and grep before pushing.
- Ask before destructive or outward actions the user didn't request. Deleting old releases and deploying hosting are standing requests.
