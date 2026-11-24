# Sonaq: session handoff / checkpoint

> Last updated: 2026-11-24. Read this first when resuming. It records the current state, the work that was in flight, and the exact next steps.
>
> **Sources of truth:**
> - [PLAN.md](PLAN.md): product, architecture and contracts
> - [DESIGN.md](DESIGN.md): the v2 block at the top is binding
> - [API.md](API.md): module APIs
> - [BRAND.md](BRAND.md): brand
> - [app/ANDROID.md](app/ANDROID.md): APK

## 1. Snapshot of what's DONE (verified)

| Area | State |
|---|---|
| Stack | Vite 8 + React 19 + TS + Tailwind v4 (`@theme` tokens), react-router HashRouter, zustand persist (`sonaq-*` keys), pitchy, motion, Capacitor 8 Android |
| Brand | **Sonaq**. Logo/wordmark in `app/src/brand`; favicon, PWA and Android icons; og-image; BRAND.md. GitHub repo renamed to `1mystic/Sonaq` (description and topics set) |
| Design | Single soft apricot accent with glassy white gradients; dark and light themes (light = neumorphic radio-player ref); theme toggle in the sidebar footer and the mobile bottom nav; `nav-glass` opaque frosted bottom nav; shared `interactive` hover fill; Reveal/Stagger/PageTransition motion |
| Responsive | Sidebar on lg+, bottom nav below lg. `Screen width="app"/"focus"`; screens reflow at md/lg/xl/2xl |
| Core app | Onboarding assessment, Home, daily Session runner, Exercise Player (9 mechanics), Practice library, Learn (30 lessons), Career tracks (15, incl. **Executive Presence**), World Voice (8 languages), Tools (tuner/metronome/range/recorder), Profile |
| Content | 167 exercises (incl. 12 `sp-exec-*`), 30 lessons, 15 tracks, 8 language packs |
| Instrument mode | `/instruments`: tuner (guitar/bass/uke/violin/cello/mandolin presets, A4 calibration), chords (fretboard + piano + capo), piano, pitch pipe, drone/tanpura, transposer, tap tempo + metronome sync. **Keys course** (ported Sunleaf) at `/instruments/keys` |
| Firebase (project `sonaq-e3c8d`) | Configured via CLI. Firestore `(default)` is in `asia-south1`. Rules deployed (`firestore.rules`: only `users/{uid}/**` for the owner). Auth providers enabled: email/password and Google (`firebase.json` → `auth`). Web app `1:178942926446:web:1b86d9a07f872c18ab107f` is reused. Android app `1:178942926446:android:ce60ec37746fbe33ab107f` is registered with the release SHA-1/256. `app/android/app/google-services.json` is present |
| Tests | `npm run test:unit` (audio + engine self-tests); `npm run test:e2e` (Playwright: routes × dark/light × phone/tablet/desktop, 10 exercises start). Last full run: 25 routes passed |
| CI | `.github/workflows/android.yml` is **manual only** (`workflow_dispatch`, inputs `version`, `release`). It tests, builds the release and debug APKs, verifies them, and optionally publishes a GitHub Release |
| Signing | The key is at `~/.sonaq-signing/` (alias `sonaq`), **not in the repo**. **Not yet uploaded to GitHub secrets**: the user must run the command in §4. Without it the release APK is debug-signed |

## 2a. UPDATE (end of phase): current status
- DONE and wired in `App.tsx`: firebase-integration (`/auth`, `initCloudSync`), settings-page (`/settings`, `applyAppearance`). Both build and render with no console errors.
- **voice-archive agent hit the 5-hour rate limit mid-way** (resets 3pm IST). `app/src/archive/**` exists (data/analysis, unrouted, type-checks). Still TODO: `app/src/screens/archive/**` (Archive.tsx, ArchiveDetail.tsx), routes `/archive` and `/archive/:id`, sidebar link, save-to-archive buttons. Resume that agent with SendMessage ("continue from current files") or re-run the brief in §2.
- **ui-consistency agent also hit the limit** before finishing. Re-run the audit later (all routes, 360 to 1920 px, both themes), plus add `/settings`, `/auth`, `/archive` to `app/e2e/smoke.mjs`.
- CI fix: workflow runners pinned to `ubuntu-24.04` (Playwright does not support ubuntu 26.04, which `ubuntu-latest` now points to).
- One em dash remains in `app/src/screens/instruments/tools/PitchPipeTool.tsx:82`.

## 2. Work IN FLIGHT at checkpoint time (parallel subagents)

Each agent owned the paths listed. If a session ended mid-way, re-run the agent with the same brief (scope below) and tell it to **continue from the current files** rather than restart.

| Agent (model) | Owns | Goal | Status at checkpoint |
|---|---|---|---|
| firebase-integration (Sonnet) | `app/src/firebase/**`, `app/src/screens/auth/**`, `app/src/store/cloud.ts`, deps, `capacitor.config.ts` plugin config, android gradle | Optional account: AuthScreen (`/auth`, email + Google with native Capacitor Google sign-in via `@capacitor-firebase/authentication`), `AccountCard`, `useCloud()` + `initCloudSync()` Firestore sync (offline-first, merge rules), `deleteAccount`, `reauthWithPassword`, `updateDisplayName`, `changePassword` | running |
| settings-page (Sonnet) | `app/src/screens/settings/**`, additive fields in `store/settings.ts` (+ `/* settings hooks */` CSS) | `/settings`: Account (incl. delete account), Appearance (theme, reduce motion, text size), Practice, Audio & mic (calibrate gate, latency test), Accessibility (high contrast, colour-blind-safe), Data (export/import/reset/clear cache), About. Exports `applyMotionPref`, `applyTextScale`, `applyContrast` | running |
| ui-consistency (Sonnet) | `app/src/screens/**` + `app/src/ui/**` (EXCEPT auth, settings, archive) | Audit every route at 360–1920 in both themes (overflow, contrast, tap targets, spacing, headers, grids), extract a shared `PageHeader`, fix inconsistencies | running |
| voice-archive (Sonnet) | `app/src/archive/**`, `app/src/screens/archive/**` | `/archive` + `/archive/:id`: record takes (IndexedDB, on-device only), offline analysis (pitch range, stability, in-tune %, vibrato, loudness, pauses, speaking-rate estimate, uptalk) → rule-based feedback linked to exercises, progress charts. Exports `saveRecordingToArchive()` | running |

## 2b. Release status
- v1.0.0 published: https://github.com/1mystic/Sonaq/releases/tag/v1.0.0 (release + debug APKs, checksums). CI fixed (ubuntu-24.04 runner, preinstalled Android SDK).
- That APK was built BEFORE the secrets cleanup, so it is debug-signed (no signing secrets) and has Firebase config baked in. Rebuild after the user sets the secrets in section 4.
- Firebase keys were removed from the repo (env-based, `.env.local` gitignored, `.env.example` committed, `google-services.json` untracked). They still exist in older git history (public identifiers, not private keys). Option: purge history with git-filter-repo plus force push, only with the user's go-ahead.
- Later phase planned: Song Studio (PLAN.md section 9).

## 2e. Session 2 DONE
- Voice Archive (/archive, /archive/:id, TakeRecorder), Song Studio (/songs, /songs/:id), and the nav/IA overhaul (Studio hub, More sheet, Tools merged into Instruments with redirects, Recorder merged into Archive, settings moved out of Profile, shared PageHeader) are complete. Audit report: docs/UX-AUDIT.md.
- Verified: tsc; unit tests (audio, engine, archive, songs); build; cap sync; full smoke test passed (34 routes x dark/light x phone/tablet/desktop, 10 exercise starts).
- VoxSense ML model planned in docs/ML-PLAN.md (plan only, train on Kaggle first).
- Not yet verified with a real mic/voice: archive analysis on real speech, Song Studio scoring, time-stretch quality.
- Next ideas: real-device testing of the APK; native-speaker review of language packs; VoxSense phase P0 (in-house recording protocol).

## 2d. Session 2 (in progress)
- Routes wired by the lead: /archive, /archive/:id, /songs, /songs/:id (stub screens replaced by their agents).
- Agents running: voice-archive (resumed; owns app/src/archive/**, screens/archive/**, also builds TakeRecorder), song-studio (owns app/src/songs/**, screens/songs/**), nav-ux (owns App.tsx, ui/**, other screens, e2e/smoke.mjs; writes docs/UX-AUDIT.md). If cut off, resume each with "continue from current files".

## 2c. NEXT SESSION, START HERE
1. **Navigation and reachability audit** (PLAN.md section 10): check that every view and feature is reachable and the UX flow is clean on phone and wide screens. **Also remove redundant items** (duplicate entry points, overlapping screens like Tools vs Instruments and Recorder vs Archive, repeated headers, dead code and unused components). Build the reachability matrix, decide the bottom-nav vs "More" structure, fix dead ends, add routes to the e2e smoke test.
2. Finish the **Voice Archive screens** (agent was cut off by the rate limit).
3. Re-run the **UI consistency audit** at all widths.
4. Plan and later build **Song Studio** (PLAN.md section 9): import your own song, guided learning, feedback from recordings.
5. User actions pending: CI secrets for signing and Firebase (section 4), then re-trigger the release workflow.

## 3. Lead integration TODO (after the agents finish)

1. **Wire routes in `app/src/App.tsx`:**
   - `/auth` → `screens/auth/AuthScreen`
   - `/settings` → `screens/settings/Settings`
   - `/archive` → `screens/archive/Archive`
   - `/archive/:id` → `screens/archive/ArchiveDetail`
   - Add `/auth` to the `NO_NAV` list.
2. **Sidebar:**
   - The `SidebarSettings` link → `/settings` (currently `/profile`).
   - Add "Voice Archive" (lucide `Library` or `AudioWaveform`) to the Explore group.
   - Add an Archive entry point on Home and Practice.
3. **In `Shell`:**
   - Call `initCloudSync()` once.
   - Call `applyMotionPref()`, `applyTextScale()` and `applyContrast()` in effects on their settings.
4. **Profile:** render `<AccountCard/>` and replace the old settings list with a "Settings" row → `/settings`.
5. **"Save to archive" buttons:** add them in `screens/tools/RecorderTool.tsx` and in the ExercisePlayer `ReadRunner` (via `saveRecordingToArchive`).
6. **Em dash:** one remains in `app/src/screens/instruments/tools/PitchPipeTool.tsx:82`. Replace it (the user wants no em dashes anywhere).
7. **Smoke test:** add the new routes to `app/e2e/smoke.mjs` ROUTES (`/settings`, `/archive`, `/auth`, `/tracks/executive-presence`).
8. **Verify:** `cd app && npx tsc -p tsconfig.app.json --noEmit && npm run test:unit && npm run build && npx cap sync android`, then the e2e run:
   `BASE=http://localhost:4173 PW_CHROMIUM_PATH=~/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell node e2e/smoke.mjs <outdir>` (with `npx vite preview --port 4173` running).
9. **Commit:** a single-line message, **no co-author trailer** (user rule). Push to `origin main`.
10. **Release:** `gh workflow run android.yml -R 1mystic/Sonaq -f version=1.0.0 -f release=true`. Watch it with `gh run watch`, and report the release URL.
11. **Optional deploy:** `cd app && npm run build && cd .. && firebase deploy --only hosting --project sonaq-e3c8d` (`firebase.json` hosting → `app/dist`). Ask the user first.

## 4. User actions still needed

- **CI secrets for Firebase** (blocked for me by the permission system, so the user runs it):
  ```bash
  cd /Users/1mystic/Downloads/music-learn && gh secret set -f app/.env.local -R 1mystic/Sonaq && base64 -i app/android/app/google-services.json | tr -d '\n' | gh secret set GOOGLE_SERVICES_JSON_BASE64 -R 1mystic/Sonaq
  ```
- **Also recommended in Google Cloud console:** restrict the Firebase web API key to your site's domains (HTTP referrers) and the Identity Toolkit and Firestore APIs.
- **Signing secrets** (so release APKs upgrade in place):
  ```bash
  cd ~/.sonaq-signing && base64 -i sonaq-release.p12 | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64 -R 1mystic/Sonaq && gh secret set ANDROID_KEYSTORE_PASSWORD -R 1mystic/Sonaq < password.txt && gh secret set ANDROID_KEY_PASSWORD -R 1mystic/Sonaq < password.txt && printf sonaq | gh secret set ANDROID_KEY_ALIAS -R 1mystic/Sonaq
  ```
  Back up `~/.sonaq-signing/`.
- **Debug-build Google sign-in:** add its SHA-1 with `firebase apps:android:sha:create 1:178942926446:android:ce60ec37746fbe33ab107f <SHA1>`.
- **Native-speaker review** of the language packs (IPA and romanization were written from memory).
- **Google sign-in support email:** set to the Firebase CLI account. Change it in the console if needed.

## 5. Working rules (from the user)

- Delegate tasks to **Sonnet and Haiku subagents** with clear file ownership. The lead integrates and verifies.
- Commits: **single line, no co-author**. GitHub Actions: **manual only** (no push triggers).
- **No em dashes** in text. **Icons, not emoji.**
- Sunleaf styles are never used. Its content lives in the Keys course only.
- Firebase: stay on the FREE Spark plan only (Auth + Firestore + Hosting). No Cloud Storage or Functions; recordings stay on the device.
- Keep `DESIGN.md` v2 rules: one apricot accent, glassy, consistent hover/entrance motion, both themes, responsive 360–1920.
