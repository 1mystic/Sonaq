# Sonaq demo snapshots

Showcase video and stills for Sonaq, a free on-device vocal coach. Recorded with Playwright against the dev build, with a seeded demo profile, a demo song (Morning Road, 20 s), a seeded Voice Map and a stubbed microphone. Captions are honest: the VoxSense model is still in training, and the Lite analyzer is what runs live.

## Video

| File | Length | Size | Notes |
|---|---|---|---|
| `video/sonaq-demo.mp4` | 2 min 39 s (159.2 s) | 6.4 MB | 1600x900, H.264 yuv420p, crf 23, 30 fps, faststart, no audio |
| `video/sonaq-teaser.mp4` | about 19.8 s | 1.1 MB | Title, live Learn trace, live focus view with karaoke, Voice Map, tabla, raga, end card |

Scene timestamps in `sonaq-demo.mp4` (also in `video/scenes.json`):

| Start | Scene |
|---|---|
| 0:00 | Title card: Sonaq, train the voice that moves you |
| 0:04 | Landing hero: free, with no paywall |
| 0:10 | Home: today's plan |
| 0:15 | Songs library: import stays on device |
| 0:21 | Song page: waveform, sections, Cover Studio banner |
| 0:27 | Learn this song in six steps |
| 0:33 | Learn: live pitch trace, real singing (voice line, karaoke sweep) |
| 0:45 | Stage focus view: real singing, karaoke sweep, tuning meter |
| 0:56 | Cover Studio: record a take, auto-sync and before/after curve, original vs tuned, Natural vs Hard tune, Choir of You, bleed removal and export, share card |
| 1:29 | Lyrics Studio: time lines from the melody, or by tapping |
| 1:35 | Voice Map: seeded heat map with the live dot |
| 1:44 | Exercise: hum on one note with a live trace |
| 1:51 | Practice: 167 exercises, search |
| 1:57 | Tuner on the shared pitch engine |
| 2:04 | Classical Indian hub |
| 2:09 | Tabla tala player and wheel |
| 2:17 | Raga explorer: Yaman aroha, then sing along (Pa, in Yaman) |
| 2:27 | Home: Now Playing card (stream a link) |
| 2:33 | End card: free, private, on your device |

In the Learn, focus view, Voice Map, exercise and tuner scenes the microphone is a stub (a voiced sawtooth gliding through the demo melody, slightly sharp), so the voice line, note chip and karaoke sweep are real app output, not mock-ups.

## Stills

Desktop, 1920x1080, JPEG quality 88, captions hidden:

- `01-landing-hero.jpg`
- `02-home-daily-plan.jpg`
- `03-song-library.jpg`
- `04-song-page-cover-banner.jpg`
- `05-learn-six-steps.jpg`
- `06-live-pitch-trace.jpg`
- `07-stage-focus-view.jpg`
- `08-cover-recording.jpg`
- `09-cover-studio-sync.jpg`
- `10-cover-compare-tune.jpg`
- `11-choir-of-you.jpg`
- `12-share-card.jpg`
- `13-lyrics-studio.jpg`
- `14-voice-map.jpg`
- `15-voice-map-live.jpg`
- `16-exercise-hum-trace.jpg`
- `21-tabla-tala-wheel.jpg`
- `22-raga-explorer-yaman.jpg`

Phone, 390x844:

- `23-phone-home.jpg`
- `24-phone-learn.jpg`
- `25-phone-voice-map.jpg`
- `26-phone-practice.jpg`

Numbers 17 to 20 were in an earlier scene list and are not in this set. Stills 06, 07, 14, 15 and 16 are taken while the stub mic is really singing.

## Re-record

From the repo root (one browser at a time; the dev server runs on port 5199 and is stopped if the script started it):

```
node app/e2e/demo-video.mjs                           # every scene into video/clips, then assemble demo + teaser
node app/e2e/demo-video.mjs --scenes stage,voicemap   # re-record only those scenes (ids in SCENES in the script)
node app/e2e/demo-video.mjs --assemble --clean        # stitch the clips, then delete clips/raw
node app/e2e/demo-video.mjs --stills --scenes learnlive,stage,exercise,voicemap   # re-take those stills
```

Each scene runs in a fresh 1600x900 context (recordVideo size equal to the viewport, so no grey band), waits for real content and the Reveal animations, and is trimmed to its start mark. The highlight ring is drawn only on an element that was found and laid out, and every target is logged as `ring ok` or `ring MISS`. ffmpeg runs under `nice` with two threads.
