# Sonaq live demo scripts

Two scripts: a 5-minute version for a quick showing, and a 12-minute version for a full walkthrough. Both use the live app at https://sonaq-e3c8d.web.app on a laptop with headphones. Use a signed-in test profile so the Home screen shows a plan.

Read the pre-demo checklist before you start. Before the audience arrives, record one cover take and one exercise take, so you are not relying on a live mic.

Conventions:
- **Click** is what you do. **Say** is a short spoken line you can paraphrase.
- **Wow** marks the moments to slow down for.
- Routes can be typed into the address bar as `https://sonaq-e3c8d.web.app/#/route`.

---

## Pre-demo checklist

- [ ] **Headphones:** wired or a low-latency Bluetooth pair. Plug in before you open the app, so Sonaq detects them and the headphones prompt is short.
- [ ] **Mic permission:** allowed for the site in the browser. Do one short sing test on the Tuner (`/instruments/tuner`) to confirm the needle moves.
- [ ] **Demo song imported:** a song you have the right to play in public (your own recording, or a public-domain melody). Import it from `/songs`, then open its song page once.
- [ ] **Lyrics synced:** open Lyrics Studio (`/songs/:id/lyrics`) and check the lines line up. Fix any drift before the demo.
- [ ] **Learn steps checked:** open Learn this song, then the Listen step, to confirm the reference melody plays.
- [ ] **Cover pre-recorded:** make one cover take and save it (Cover Studio, Save to My covers). Keep the MP3 on the laptop as a backup.
- [ ] **Voice Map filled:** a few practice sessions in the profile, or the seeded data from the screenshot set. Check `/voice-map` shows a shaded range.
- [ ] **Browser zoom:** 100 percent (`Cmd+0` on Mac, `Ctrl+0` on Windows). Use a window 1440 px wide or wider, so the sidebar shows.
- [ ] **Theme:** dark for the main demo (it has the strongest contrast on a projector). Light only for a single "it works in both" moment. Set it in Settings or the sidebar toggle before you start.
- [ ] **Clean state:** close other tabs and notifications. Turn on Do Not Disturb. Quit chat apps.
- [ ] **Offline check:** load the app once fully, then turn Wi-Fi off and confirm the Home screen still opens. Turn Wi-Fi back on.
- [ ] **Backup assets ready:** the screenshots in `docs/demo/screenshots/` and the pre-recorded cover MP3 are on the desktop.
- [ ] **Volume:** system volume at about 60 percent, so the backing track is clear but not loud enough to leak into the mic.

---

## 5-minute demo

> Cover Studio opens from the Learn report after a cover take. Before the demo, record one cover. During the demo, reopen it from the report with **Open Cover Studio**, so you never depend on a live recording.

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 0:00 | `/welcome` | Open the landing page | "This is Sonaq. It is a free vocal coach that runs in your browser and on Android. Your pitch is detected on your device." | |
| 0:30 | `/` (Home) | Point at the daily plan card and the streak | "Each day it builds a short plan from how you actually sang. You can start it in one tap." | |
| 0:50 | `/songs/:id` | Open the demo song, then click **Record a cover** | "Here is a song. I can learn it, or sing over it in my own voice." | |
| 1:20 | Cover Studio sheet (open from the report: **Open Cover Studio**) | Toggle **Harmonies** on | "This adds a three-part choir from my one voice. It is all computed in the browser." | Choir of You |
| 1:50 | Cover Studio | Click **Compare versions** and switch between tuned and raw | "Here is the raw take and the tuned one. I can control how hard it corrects." | Hard tune versus natural A/B |
| 2:20 | `/songs/:id/learn` | Click **Stage** / **Enter focus view** | "The learning view puts the lyric and the target melody together, so I can sing and watch my pitch at the same time." | Stage karaoke sweep |
| 2:50 | `/voice-map` | Show the phonetogram | "Every practice session adds to my voice map, so I can see my range grow over weeks." | Voice Map growing |
| 3:20 | `/archive` | Open a take, point at the feedback | "Takes are kept on my device, with notes on pitch, steadiness and register." | |
| 3:45 | Share card (from Cover Studio) | Click **Share card** and show the vertical preview | "When I finish a cover, I can share a vertical clip for social in one step." | Share clip |
| 4:20 | `/practice` | Show a card, do not start | "There are 167 exercises and 30 lessons, and 15 career tracks, from pop to presenting." | |
| 4:45 | `/` | Close on the home screen | "It is free, private, and works on the web and as an Android app. Try it at sonaq-e3c8d.web.app." | |

---

## 12-minute demo

### Part 1: Welcome and plan (0:00 to 1:30)

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 0:00 | `/welcome` | Open the landing page | "Sonaq is an adaptive vocal coach. It is free, and it is built on-device. I will show you the whole product in about twelve minutes." | |
| 0:40 | `/` | Scroll the Home screen | "The daily plan is the core. It adapts to my range, my goals and how each exercise went." | |
| 1:00 | `/practice` | Open the filters, search for "hum" | "There are 167 exercises. Each has its own visual player and scoring." | |

### Part 2: A live exercise (1:30 to 3:00)

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 1:30 | `/exercise/tech-hum-ng-sustain` | Click **Start (mic needed)**, then **Start recording** | "This is a warm-up: a gentle hum on one note. Watch the trace follow the target." | |
| 2:15 | Exercise player | Hold the hum for the timer | "The trace shows the pitch as I sing. I get a stability reading too." | |
| 2:45 | Results | Read the score | "Each run is scored and fed back into the plan." (If you do not get to results, say so and move on.) | |

### Part 3: Learn a song (3:00 to 6:30)

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 3:00 | `/songs` | Open the demo song | "Songs are imported to my device. Sonaq estimates the tempo, key and sections." | |
| 3:30 | `/songs/:id/learn` | Click **Listen** | "I hear the melody first, against the piano keys. No singing yet." | |
| 3:50 | Same page | Click **Slow**, then **Echo** | "Slow lets me sing at a gentle speed. Echo plays a phrase, then I sing it back." | |
| 4:20 | Same page | Click **Sing**, then **Start singing**, then **Start recording** | "Now the song plays with me. I sing the section at full speed." | |
| 4:50 | Same page | Click **Enter focus view** | "The focus view puts the lyric, the target and my pitch on one screen." | Stage karaoke sweep |
| 5:30 | Same page | Click **Full** | "Full is one pass, start to finish, and I get a report for each phrase." | |

### Part 4: Make a cover in my own voice (6:30 to 9:00)

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 6:30 | `/songs/:id` | Click **Record a cover**, then **Record my cover** (or use the pre-recorded take), then **Open Cover Studio** in the report | "Cover Studio tunes my voice to the song, on the device. No cloud voice service." | |
| 7:00 | Cover Studio | Show the auto-sync offset and the Sync nudge | "It lines my take up with the track automatically. I can nudge it by hand." | |
| 7:30 | Cover Studio | Click **Compare versions** (raw, then tuned) | "Here is the raw take and the tuned take. This slider sets how hard it corrects." | Hard tune versus natural A/B |
| 8:00 | Cover Studio | Toggle **Harmonies** on, then play | "Choir of You adds three harmony parts from my one voice." | Choir of You |
| 8:30 | Cover Studio | Click **Export MP3** (or **Save to My covers**) | "Export as MP3 or WAV, or keep it in My covers." | |
| 8:50 | Cover Studio | Click **Share card** | "A vertical card for social, rendered on the device." | Share clip |

**Song bleed story (say it here if asked about headphones):** "If the mic hears the speakers, the song leaks into the take and gets tuned too. Sonaq tracks the song it played, removes it from the take with an adaptive canceller, and only then corrects my voice. Headphones still give the cleanest result, and the app suggests them when it hears bleed."

### Part 5: Lyrics and timing (9:00 to 9:45)

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 9:00 | `/songs/:id/lyrics` | Show the lyric lines, tap one to set its time | "Lyrics can be timed from the melody, or by tapping along to playback. The same timing drives the karaoke view." | |

### Part 6: Progress and tools (9:45 to 11:00)

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 9:45 | `/voice-map` | Show the shaded range | "Every session adds to my voice map. It is my range over time, not a single test." | Voice Map growing |
| 10:10 | `/archive` | Open a take | "Takes are stored on my device with analysis and notes." | |
| 10:25 | `/instruments/tuner` | Sing a note, then open the drone | "Tools share one pitch engine: tuner, drone, metronome and chords." | |
| 10:50 | `/studio` | Show the Studio hub | "Studio brings the recording, song and archive tools together." | |

### Part 7: Speaking, languages and tracks (11:00 to 11:45)

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 11:00 | `/tracks/executive-presence` | Show the roadmap and tips | "Career tracks give a roadmap for different voice goals, including presenting and voice acting." | |
| 11:20 | `/languages/zh` | Show a Mandarin tone card | "World Voice trains sounds from eight languages. Mandarin tones are practised against a pitch contour." | |

### Part 8: Close (11:45 to 12:00)

| Time | Route | Click | Say | Wow |
|---|---|---|---|---|
| 11:45 | `/` | Return to Home | "It is free, the audio stays on your device, and it works in the browser and as an Android app. Try it at sonaq-e3c8d.web.app." | |

---

## Wow moments: what to set up for each

1. **Hard tune versus natural A/B.** Record one take, then switch between the raw and the tuned version in Compare versions. Use the Correction strength slider to show the range: low for natural, high for a deliberately tuned sound. Let the audience hear the difference, then stop.
2. **Choir of You.** Toggle Harmonies on, then play the result. Say "one voice" clearly.
3. **Song bleed removal.** Tell the story (above). Show a take recorded without headphones only if it is already prepared. Do not promise a result live.
4. **Voice Map growing.** Open `/voice-map` after a few sessions. If the map is empty, use the seeded data from the screenshots and say so.
5. **Stage karaoke sweep.** Start a Sing step, then enter focus view. The lyric and the pitch lane move together.
6. **Share clip.** Show the Share card preview from a finished cover. Play the rendered clip, or the PNG if rendering is slow.

---

## Backup plan

**If the mic fails or the take is silent:**
- Do not debug it on stage. Say "I will use a recorded take," and open the pre-recorded cover from Cover Studio, or the saved take in `/archive`.
- Use steps that do not need the mic: Listen, Slow and Echo (the reference plays), the Piano, the Drone, the Chord library and the Lesson pages.
- Open `docs/demo/screenshots/` if you need to show the Stage view or the Voice Map.

**If audio output fails (no sound from the laptop):**
- Switch the output device in the system menu, then reload the tab.
- If it still fails, show the screenshots and the pitch trace from `docs/demo/screenshots/`, and talk through the flow.

**If the internet fails:**
- The app is a PWA, so after the first load the core screens still open. Confirm this in the offline check before the demo.
- Show the Cover Studio and Voice Archive with the pre-saved data, which lives on the device.
- Sign-in and progress sync need the network. Say so if asked.

**If the browser crashes:**
- Reopen the app in a new window. The saved songs, covers and takes are on the device. Keep the demo song imported and checked before the event.

**If the live app is down:**
- Run the local build: `cd app && npm run dev`, then open the printed address (port 5173 is the default for this project).

---

## Quick reference

- Live app: https://sonaq-e3c8d.web.app
- Feature catalogue: `docs/demo/FEATURES.md`
- Workflows: `docs/demo/WORKFLOWS.md`
- Pitch and claims: `docs/demo/PITCH.md`
- Screenshots: `docs/demo/screenshots/`
