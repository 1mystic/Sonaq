<p align="center">
  <img src="docs/assets/hero.svg" alt="Sonaq: Train the voice that moves you" width="100%">
</p>

<p align="center">
  <b>An adaptive vocal coach that builds a daily plan around your voice and shows you your pitch, live.</b>
</p>

<p align="center">
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-D8AD8C?style=flat-square&logo=react&logoColor=1A1D22&labelColor=1A1D22" alt="React 19"></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-strict-D8AD8C?style=flat-square&logo=typescript&logoColor=D8AD8C&labelColor=1A1D22" alt="TypeScript"></a>
  <a href="https://vite.dev"><img src="https://img.shields.io/badge/Vite-8-D8AD8C?style=flat-square&logo=vite&logoColor=D8AD8C&labelColor=1A1D22" alt="Vite 8"></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind-v4-D8AD8C?style=flat-square&logo=tailwindcss&logoColor=D8AD8C&labelColor=1A1D22" alt="Tailwind v4"></a>
  <a href="app/public"><img src="https://img.shields.io/badge/PWA-offline-D8AD8C?style=flat-square&labelColor=1A1D22" alt="PWA"></a>
  <a href="app/ANDROID.md"><img src="https://img.shields.io/badge/Capacitor-Android-D8AD8C?style=flat-square&logo=capacitor&logoColor=D8AD8C&labelColor=1A1D22" alt="Capacitor Android"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-D8AD8C?style=flat-square&labelColor=1A1D22" alt="MIT License"></a>
</p>

<p align="center">
  <a href="#why">Why</a> &nbsp;·&nbsp;
  <a href="#features">Features</a> &nbsp;·&nbsp;
  <a href="#screenshots">Screenshots</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#getting-started">Getting started</a> &nbsp;·&nbsp;
  <a href="#android-apk">Android</a> &nbsp;·&nbsp;
  <a href="#research--pedagogy">Research</a> &nbsp;·&nbsp;
  <a href="#roadmap">Roadmap</a> &nbsp;·&nbsp;
  <a href="#license">License</a>
</p>

---

## Why

Most people can learn to sing in tune. Singing is a skill: hearing a pitch, matching it, and holding it are habits that improve with targeted practice. Sonaq builds a **daily plan** that adapts to your range, your goals and how each exercise went, so every session targets what you need next. You see your pitch traced against the target as you sing, which is the fastest feedback loop there is.

<p align="center">
  <img src="docs/assets/pitch.svg" alt="Live pitch trace following target notes" width="100%"><br>
  <sub>The live pitch trace follows the target notes in real time. Pitch is detected in your browser; nothing is sent to a server.</sub>
</p>

---

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <b>Adaptive coach</b><br>
      A five-minute assessment sets your range, baselines and goals. Each session is planned from a per-skill mastery model and scaled to your daily minutes.
    </td>
    <td width="50%" valign="top">
      <b>Live pitch feedback</b><br>
      A real-time trace against a target band, a piano-key ruler, and stability and cents-error readouts. Works in the browser, offline.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>9 exercise types</b><br>
      Sustain, pattern, glide, match, rhythm, ear, breath, read and guided. Each has its own visual player and scoring.
    </td>
    <td valign="top">
      <b>Ear &amp; rhythm</b><br>
      A tone-deaf starter ladder (higher or lower, glide to match, single-note match), intervals, chords, pulse, subdivisions and beat counting.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>Career tracks (14)</b><br>
      Pop, rock, jazz, classical, musical theatre, choir, Indian classical, K-pop, rap, voice acting, dubbing, presenting, hobbyist and more. Each has milestones and real-world tips.
    </td>
    <td valign="top">
      <b>World Voice (8 languages)</b><br>
      Japanese, Hindi, Mandarin, Korean, Spanish, Italian, Latin and French. Phoneme cards with romanization, IPA and focus notes, plus tone contours for Mandarin.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>Illustrated lessons (30)</b><br>
      Modules covering registers, breath, resonance, pitch and ear, rhythm, speech and acting. Visuals include keyboards, staves, pitch ladders, register maps and anatomy, with quizzes.
    </td>
    <td valign="top">
      <b>Instrument mode</b><br>
      Tuner with cents needle, chord reference, piano, drone and tanpura, transposer, tap tempo and a Keys course. Console-style tools built for practice.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>Dark and light themes</b><br>
      Graphite and soft-grey canvases with one apricot accent. Designed for phones, tablets and desktop.
    </td>
    <td valign="top">
      <b>Offline PWA and Android</b><br>
      Install it from the browser for offline use, or build a native Android APK with Capacitor. All data stays on your device.
    </td>
  </tr>
</table>

---

## Screenshots

<p align="center"><b>Desktop</b></p>

<table align="center">
  <tr>
    <td align="center"><img src="docs/demo/screenshots/02-home-dark.jpg" width="480" alt="Home, dark"><br><sub>Home, dark</sub></td>
    <td align="center"><img src="docs/demo/screenshots/04-song-page.jpg" width="480" alt="Song Studio: song page"><br><sub>Song Studio: song page</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/demo/screenshots/07-stage-focus-view.jpg" width="480" alt="Stage focus view with karaoke"><br><sub>Stage focus view with karaoke</sub></td>
    <td align="center"><img src="docs/demo/screenshots/05-learn-this-song.jpg" width="480" alt="Learn this song"><br><sub>Learn this song</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/demo/screenshots/11-lyrics-studio.jpg" width="480" alt="Lyrics Studio"><br><sub>Lyrics Studio</sub></td>
    <td align="center"><img src="docs/demo/screenshots/12-voice-map-dark.jpg" width="480" alt="Voice Map"><br><sub>Voice Map</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/demo/screenshots/15-exercise-player-live.jpg" width="480" alt="Exercise with live pitch"><br><sub>Exercise with live pitch</sub></td>
    <td align="center"><img src="docs/demo/screenshots/24-song-page-light.jpg" width="480" alt="Song page, light"><br><sub>Song page, light</sub></td>
  </tr>
</table>

<p align="center"><b>Phone</b></p>

<table align="center">
  <tr>
    <td align="center"><img src="docs/demo/screenshots/p01-landing.jpg" width="240" alt="Landing"><br><sub>Landing</sub></td>
    <td align="center"><img src="docs/demo/screenshots/p02-home.jpg" width="240" alt="Home"><br><sub>Home</sub></td>
    <td align="center"><img src="docs/demo/screenshots/p04-stage-focus.jpg" width="240" alt="Stage on phone"><br><sub>Stage on phone</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/demo/screenshots/p05-voice-map.jpg" width="240" alt="Voice Map"><br><sub>Voice Map</sub></td>
    <td align="center"><img src="docs/demo/screenshots/p06-studio.jpg" width="240" alt="Studio hub"><br><sub>Studio hub</sub></td>
  </tr>
</table>

<p align="center"><sub>More in <a href="docs/demo/README.md">docs/demo</a>: feature catalogue, live demo script and user workflows.</sub></p>

---

## How it works

Each session follows a loop: the assessment seeds a mastery model, the planner turns it into a session, and every result updates the model.

```mermaid
flowchart LR
    A["Onboarding assessment<br/><sub>range, pitch match, rhythm, ear</sub>"] --> B["Skill mastery model<br/><sub>0 to 100 per skill</sub>"]
    B --> C["Daily session planner<br/><sub>warm-up, technique, musicianship, track, cool-down</sub>"]
    C --> D["Exercise player<br/><sub>live pitch, rhythm, breath</sub>"]
    D --> E["Scoring<br/><sub>accuracy, stability, timing</sub>"]
    E --> F["Mastery update<br/><sub>feel and strain adjust the result</sub>"]
    F -->|next session| B
    F -.->|re-plan| C

    classDef node fill:#1A1D22,stroke:#D8AD8C,color:#EFDCCB,stroke-width:1px;
    class A,B,C,D,E,F node;
```

<details>
<summary><b>Details: the mastery update and exercise selection</b></summary>

<br>

- **Mastery** moves by `k × (score − expected)`, with `k = 0.15`. The expected score follows an Elo-like curve, so hard exercises at low mastery move the number more.
- **Feel and strain.** After each exercise you rate it easy, right or hard, and report strain. Easy adds a small bonus, hard subtracts one, and strain stops the gain and sets a 24-hour rest on high-range skills.
- **Selection** scores each candidate by track weight, distance from mastery, level fit, freshness and spaced review at 1, 3 and 7 days. The planner picks greedily until the daily minutes are used.
- **Transposition** keeps patterns inside your comfortable range. Stretch exercises unlock only at level 3 and above.
- **Milestones** advance when the focus skills reach their threshold (40, 55, 70 or 85 by index) and enough weeks have passed.

</details>

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19, TypeScript (strict), Tailwind CSS v4 tokens, lucide-react, motion |
| Build | Vite 8, vite-plugin-pwa, oxlint |
| State and routing | zustand 5 (persisted to localStorage), react-router 7 |
| Audio | Web Audio API, [pitchy](https://github.com/ianprime0509/pitchy) (McLeod pitch method), lookahead metronome |
| Mobile | Capacitor 8 (Android, WebView over HTTPS) |
| Testing | tsx unit self-tests for audio and engine, Playwright end-to-end smoke test |
| CI | GitHub Actions, manual-only APK workflow |

---

## Project structure

```text
music-learn/
├── app/                    Vite + React app (PWA and Android source)
│   ├── src/
│   │   ├── audio/          pitch, synth, metronome, recorder, onsets
│   │   ├── engine/         mastery, planner, transposition, scoring, assessment
│   │   ├── content/        exercises, lessons, tracks, languages
│   │   ├── screens/        Home, Session, Player, Practice, Learn, Tools, Profile
│   │   ├── store/          zustand stores
│   │   └── ui/             design-system components and console widgets
│   ├── e2e/                Playwright smoke test
│   └── android/            Capacitor Android project
├── docs/                   README assets and screenshots
├── .github/workflows/      android.yml (manual APK build and release)
├── PLAN.md                 product plan, architecture and research
├── DESIGN.md               visual system
└── BRAND.md                palette, typography and voice
```

---

## Getting started

Requires Node 24 (the version used in CI).

```sh
cd app
npm ci
npm run dev            # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run test:unit` | Run the audio and adaptive-engine self-tests |
| `npm run build` | Typecheck and produce the production bundle in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run test:e2e` | Smoke test every route in both themes and several viewports (start `npm run preview` first, and set `BASE` to its URL, for example `http://localhost:4173`) |
| `npm run cap:sync` | Build the web app and copy it into the Android project |
| `npm run apk:debug` | Build a debug APK (needs JDK 21 and the Android SDK, see [`app/ANDROID.md`](app/ANDROID.md)) |

Pitch detection needs microphone access. Allow it when the browser asks, and use a secure context (`localhost` or HTTPS).

---

## Android APK

**Option 1: download.** Grab `Sonaq-<version>.apk` and `SHA256SUMS.txt` from the [Releases page](https://github.com/1mystic/Sonaq/releases). Allow "Install unknown apps" for your browser, then install. The app needs Android 7.0 or later.

**Option 2: build it in CI.** The workflow is manual only and never runs on push or pull request. It typechecks, runs the unit and end-to-end tests, builds release and debug APKs, verifies the signature and the microphone permission, and uploads them as a workflow artifact. Trigger it from the Actions tab, or from the command line:

```sh
gh workflow run android.yml -f version=1.0.0 -f release=true
```

Set `release=false` to build a test APK named `Sonaq-<version>-build.<run>.apk` without publishing a Release.

> **Signing.** Without signing secrets the workflow signs with the debug key: the APK installs, but updates need an uninstall first. To sign with your release key, add these repository secrets:
>
> | Secret | Contents |
> | --- | --- |
> | `ANDROID_KEYSTORE_BASE64` | Your keystore file, base64-encoded (`base64 -i sonaq-release.p12`) |
> | `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
> | `ANDROID_KEY_PASSWORD` | Key password (defaults to the keystore password) |
> | `ANDROID_KEY_ALIAS` | Key alias (defaults to `sonaq`) |
>
> Keep the keystore out of git. Losing it means you cannot ship updates to an installed app.

---

## Research & pedagogy

The product decisions come from the research summarised in [`PLAN.md`](PLAN.md). Where the evidence is thin, the app says so.

- **Pitch problems are mostly sensorimotor, not auditory.** True congenital amusia affects about 1.5% of people (Peretz and Vuvan, 2017). A larger group, roughly 10 to 15%, are "poor-pitch singers" whose problem is mapping what they hear onto what they sing. Visual pitch feedback improved pitch matching more than audio-only training (*Psychology of Music*, 2021). This is why the starter track uses no-shame language and shows a live trace in every pitch exercise. The screening is not a diagnosis.
- **Semi-occluded vocal tract (SOVT) exercises** such as straw phonation, lip trills and humming lower phonation threshold pressure, and short-term benefits are measurable (SOVT reviews, PMC4970513 and BestBets 2684). Long-term and dosage evidence is limited, so warm-ups are framed as a way to warm up efficiently, with no health claims.
- **Real-time pitch detection** uses the McLeod Pitch Method as implemented in [pitchy](https://github.com/ianprime0509/pitchy). It returns a pitch and a clarity score. Detections are gated on clarity (at least 0.9) and loudness, then median-smoothed. Everything runs on the device.
- **Multilingual phonetics** train articulations that a singer may not already have: Japanese pure vowels and flapped r, Hindi retroflex consonants, Mandarin tones as pitch contours, Italian bel-canto vowels, Spanish trilled r, Korean tense consonants and Latin choral vowels.
- **Safety.** Content includes cautions for belting, high range, fry and growl, makes no medical promises, and advises seeing an ENT or speech-language pathologist for persistent hoarseness or pain.

---

## Roadmap

- **Accounts and sync.** Sign in and keep progress across devices. Local-only use stays available.
- **AI feedback.** Coaching notes on recordings, grounded in the measured pitch, timing and stability data.
- **Repertoire.** Songs with backing tracks and guided practice on real music.
- **Choir parts.** Part-singing practice with a reference line for each voice.

---

## License

Sonaq is released under the [MIT License](LICENSE). Copyright 2026 Sonaq contributors.

## Credits

- [pitchy](https://github.com/ianprime0509/pitchy) for real-time pitch detection
- [React](https://react.dev), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com), [Capacitor](https://capacitorjs.com), [zustand](https://zustand.docs.pmnd.rs), [lucide](https://lucide.dev) and [motion](https://motion.dev)
- Typefaces: Plus Jakarta Sans and JetBrains Mono
- Research cited in [`PLAN.md`](PLAN.md)
