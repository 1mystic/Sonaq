# Sonaq user workflows

Eight step-by-step workflows. Together they touch every feature in `FEATURES.md`. Routes are app paths (add them after `https://sonaq-e3c8d.web.app/#`). Button labels are the ones shown on screen.

Coverage map:

| Feature | Workflow |
|---|---|
| Onboarding, adaptive session | 1 |
| Song import, Learn this song, Stage, lyrics | 2 |
| Cover Studio, Choir of You, Share card | 2, 4 |
| Speaking tracks, Voice Archive | 3, 6 |
| Tools (tuner, drone, metronome, chords) | 5 |
| World Voice | 6 |
| Voice Map, Profile | 6 |
| VoxSense insights (Lite) | 7 |
| Practice, lessons | 1, 5 |

---

## 1. First-time singer: onboarding to the first session

**Who:** a new adult singer who wants to sing better.

1. Open `/welcome` (the landing page). Click the primary call to action.
2. Sign in with email or Google, or continue without an account. Signing in syncs progress across devices. (Account creation is the user's own step.)
3. On `/onboarding`, enter a name and choose a goal (for example "singing").
4. Pick a career track, or leave the default. Tracks can be changed later.
5. Allow the microphone when the browser asks. Use headphones for the best trace.
6. Run the range finder: slide the low and high notes until they match what you can sing.
7. Run the pitch-match test (five notes), the rhythm tap test (eight beats) and the ear test (higher or lower, five questions).
8. Read the result card: voice type estimate, range on a keyboard, baseline scores and the first plan.
9. Click **Start session**. The session opens at `/session`, with warm-up blocks first.
10. Finish one block. Rate it (easy, right, hard) and rate the strain. Continue to the end.
11. Return to Home (`/`). The streak and the "Today" card now show progress.

**Done when:** the first session is complete and Home shows "1 of N done" (or the streak is 1).

---

## 2. Learn a favourite song end to end

**Who:** a singer who wants to learn one song for an open-mic night.

1. Get the song file on the device, from a file or by sharing it to Sonaq from another app (PWA share target or the Android share sheet).
2. Open `/songs`. Import the song if it was not added by the share. Wait for the analysis (tempo, key, sections, reference melody).
3. Open the song page `/songs/:id`. Check the BPM, key and section chips.
4. Open **Learn this song** (`/songs/:id/learn`). Pick the section from the dropdown.
5. Step 1, **Listen**: press **Play section**. Follow the guide line against the piano keys. No singing yet.
6. Step 2, **Slow**: pick a slow speed and sing along. Aim the line at the bars.
7. Step 3, **Echo**: the song plays one phrase, then sing it back from memory.
8. Step 4, **Sing**: the song plays with you. Click **Start singing**, then **Start recording**, and sing the section at full speed.
9. Click **Enter focus view** to sing with the lyric and pitch lane on one screen. Tick "Open this view when singing" to make it automatic.
10. Step 5, **Full**: sing the whole song in one pass. Read the phrase-by-phrase report.
11. Open **Lyrics Studio** (`/songs/:id/lyrics`) if the lyric timing is off. Tap along to playback, or time from the melody, then return to Learn.
12. Step 6, **Cover**: click **Record my cover** and sing over the track. When the report appears, click **Open Cover Studio**. It opens with the auto-sync offset. Tune the strength and retune speed, and toggle **Harmonies** on for Choir of You.
13. Use **Compare versions** to hear the raw and tuned takes. Click **Save to My covers**.
14. Click **Export MP3** to keep a file, or **Share card** to make a vertical clip for social.

**Done when:** a cover is saved, a clip or PNG is exported, and the song's section has a best score.

---

## 3. Speaker and presenter practice

**Who:** someone preparing a talk or a presentation.

1. From Home or `/tracks`, open the **Executive presence** track (`/tracks/executive-presence`). Read the milestone roadmap and the real-world tips.
2. Open **Practice** (`/practice`) and search for "speech". Choose a speech exercise such as tongue twisters.
3. Run the exercise. Use the Breath exercise first if the voice feels tight.
4. Open the Voice Archive (`/archive`) and record a short practice speech of about 60 seconds with the take recorder. Save it.
5. Open the take from `/archive`. Read the feedback on pace, steadiness and phrasing.
6. Note the one point to change (for example a rushed phrase), then repeat the exercise tomorrow.
7. Return to `/archive` next week. Compare the newer take with the older one.

**Done when:** two takes are saved and the feedback for the second is recorded.

**Honest note for the presenter:** the speech feedback is a heuristic. Use it as a prompt to listen again, not as a score.

---

## 4. Daily warm-up with the tools

**Who:** a singer with ten minutes before rehearsal.

1. Open **Instruments** (`/instruments`) from the sidebar, or More on the phone.
2. Open the **Tuner** (`/instruments/tuner`). Hum or sing a comfortable note and check the needle.
3. Open the **Drone** (`/instruments/drone`). Choose a reference pitch and hold a sustained note.
4. Open the **Metronome** (`/instruments/metronome`). Set the tempo for the song, or use the **Tempo** tool (`/instruments/tempo`) to tap it in.
5. Open the **Chords** library (`/instruments/chords`) to check the chord under the phrase you are about to sing.
6. Return to Home and start the daily session for the rest of the warm-up.

**Done when:** the warm-up is complete and the tuner, drone and metronome were each used once.

---

## 5. Language explorer: World Voice

**Who:** a singer or speaker who wants to practise sounds from another language.

1. Open **Learn** (`/learn`) or go to `/languages`. Pick a language pack, for example Mandarin (`/languages/zh`).
2. Read the first phoneme cards. Each has the sound, IPA, romanization, an English hint and a focus note.
3. Press the reference sound where the browser provides one. Repeat the sound aloud.
4. Start the exercises for the pack. For Mandarin, the four-tone exercise is scored against a pitch contour.
5. Open a related lesson from **Learn** if you want the theory behind the sound.
6. Return to `/languages` and pick a second pack, for example Japanese or Italian, to compare vowels.

**Done when:** one pack's exercises are complete and one new sound is recorded in the Voice Archive.

**Honest note:** the IPA and romanization for each pack are being checked by native speakers. Treat them as a study aid.

---

## 6. Progress tracking: Voice Map, Archive and profile

**Who:** a singer checking progress after a month.

1. Open **Voice Map** (`/voice-map`, from the Studio hub or Profile). Check that the shaded comfortable zone has widened.
2. Note the lowest and highest notes that the map shows, then compare them with the range you set at onboarding.
3. Open **Voice Archive** (`/archive`). Filter or scroll to a take from the first week.
4. Open the take (`/archive/:id`) and read its analysis. Open the newest take and compare.
5. Open **Profile** (`/profile`). Check the streak, the skill bars, the history and the track progress.
6. Open **Settings** (`/settings`) to adjust daily minutes or the voice type if the picture has changed.
7. Set a goal for next week in Profile, and return to Home.

**Done when:** the Voice Map, one comparison of takes and the Profile skill bars have been reviewed.

---

## 7. Teacher demo of the ML insights

**Who:** a voice teacher who wants to see what the on-device analysis can and cannot tell.

1. Open a saved take in the Voice Archive (`/archive/:id`). Read the register estimate (chest, mix, head, falsetto) and the technique tags (breathy, pressed, belt, fry, vibrato, straight, trill).
2. Check the confidence note. Lite estimates are capped low, and the UI says so.
3. Sing a short passage into the Stage view (`/songs/:id/learn`, then **Enter focus view**). Watch the register meter move with the phrase.
4. Compare the register reading with your own ear. Note where the meter disagrees.
5. Read the tension note as advisory only. Sonaq does not diagnose vocal health.
6. Explain the roadmap: the trained VoxSense model is in the training pipeline. The on-device Lite analyzer is live today.

**Done when:** the teacher has seen one take analysed and one live meter reading, and has the honest status of each.

**Honest note:** do not present the Lite readings as a trained model's output. Do not present them as a health measure.

---

## 8. Cover creator for social media

**Who:** a singer who posts short clips.

1. Record or import a song, then open its page (`/songs/:id`).
2. Click **Record a cover** (opens the Cover step), then **Record my cover**. Sing over the track at full speed in headphones. When the report appears, click **Open Cover Studio**.
3. In Cover Studio, check the auto-sync offset and nudge it if the timing feels late.
4. Set the correction strength to a natural level, then use **Compare versions** to check the result.
5. Toggle **Harmonies** on for Choir of You if the song suits a stacked sound.
6. Click **Save to My covers**.
7. Click **Share card**. Check the vertical preview.
8. Export the clip (MP4 where supported, otherwise WebM) or the PNG card. Post it from your phone or computer.
9. Keep the MP3 export as the audio master.

**Done when:** a vertical clip or PNG card is saved to the device and ready to post.

**Honest note:** the clip is a rendered video of the card and the audio. Check the rights for the song before you post it publicly.
