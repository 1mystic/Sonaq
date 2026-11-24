# Sonaq navigation, reachability and UI consistency audit

Scope: PLAN.md section 10. Owner: nav-ux agent. Checked at 360, 390, 768, 1024, 1280 and 1920 px, dark and light, with Playwright scripts (overflow, clipped text, text under 11px, tap targets, console errors) plus click-through flows.

## New information architecture

| Surface | Contents |
| --- | --- |
| Phone bottom nav (below lg) | Home, Practice, Learn, Studio, More (5 targets, icons only, no theme button in the bar) |
| More sheet | Career tracks, World Voice, Instruments and tools, Profile, Settings, Brand kit, plus a Theme toggle row |
| Sidebar (lg+), Primary | Home, Practice, Learn, Studio |
| Sidebar, Explore | Career tracks, World Voice, Instruments and tools |
| Sidebar footer | Today card, Profile, Settings (shows current theme), theme toggle button |
| Studio hub (/studio) | Record a take, Voice Archive, Song Studio. The Studio nav item stays active on /archive and /songs |

Why: the four daily destinations (do, learn, create) are one tap on every device. Everything occasional sits behind exactly one extra tap (More on phone, a visible link on desktop). The theme toggle moved into More so five 56px targets fit a 360px screen without crowding; it stays one sheet away (2 taps) and is a one-tap icon in the desktop sidebar. "Tools" was removed as a top-level destination because it duplicated Instruments.

## Reachability matrix (taps to reach)

| Route | From Home | Sidebar (lg+) | Phone bottom nav |
| --- | --- | --- | --- |
| / | 0 | 1 | 1 |
| /session | 1 (Start session) | 1 (Today card) | 2 (Home, Start) |
| /exercise/:id | 2 (Practice, exercise) | 2 | 2 |
| /practice | 1 (nav) | 1 | 1 |
| /learn | 1 | 1 | 1 |
| /learn/:moduleId | 2 | 2 | 2 |
| /lesson/:id | 1 (recommended tiles) | 3 | 3, or 2 via Home tile |
| /tracks | 1 (Your track "See all") | 1 | 2 (More, Career tracks) |
| /tracks/:id | 1 (Your track card) | 2 | 3 |
| /languages, /languages/:code | 1 / 2 (Explore rows on phone) | 1 / 2 | 2 / 3 |
| /studio | 1 | 1 | 1 |
| /archive, /songs | 1 (Studio section on Home) | 2 | 2 |
| /archive/:id, /songs/:id | 2 | 3 | 3 |
| /instruments | 1 (Quick tools "See all") | 1 | 2 |
| /instruments/tuner, metronome, range, piano | 1 (Quick tools buttons) | 2 | 3 |
| other /instruments/* tools, /instruments/keys | 2 | 2 | 3 |
| /profile | 1 (avatar, phone) | 1 | 2 |
| /settings | 1 (gear, phone) | 1 | 2 (More, or Profile) |
| /auth | 2 (Settings, Account) | 2 | 3 |
| /brand | 3 | 2 (via Settings About) | 2 (More) |
| /onboarding | first run, or Settings "Re-test my range" | n/a | n/a |
| /dev/ui | dev only, not linked | | |

Target met: every primary section is 1 tap; every other feature is at most 2 taps from the nav (3 for items nested under a hub such as a single instrument tool, and Home quick buttons shorten the common ones to 1).

## Redirects added (old links keep working)

| Old | New |
| --- | --- |
| /tools | /instruments |
| /tools/tuner | /instruments/tuner |
| /tools/metronome | /instruments/metronome |
| /tools/range | /instruments/range |
| /tools/recorder | /archive |

## Redundancy decisions

| Case | Decision |
| --- | --- |
| Tools vs Instruments (two tuners, two metronomes) | Instruments is the single home. Voice Tuner removed (Instruments tuner has a Chromatic mode and a Drone tool exists). The richer Metronome and the Range finder moved to /instruments/metronome and /instruments/range under a "Voice and rhythm" group. Tools hub and its nav item deleted. Tap tempo stays in Instruments as a tempo trainer that sends BPM to the metronome. |
| Recorder tool vs Voice Archive | Recorder deleted, /tools/recorder redirects to /archive. The exercise results screen now offers "Save a take to your archive" (opens the archive TakeRecorder in a sheet) and a Voice Archive link. |
| Profile settings vs Settings page | Theme, pitch labels, reference sound, daily goal, track, languages, haptics, latency, range re-test and reset all existed in Settings already. The Profile copy (about 150 lines plus seven sheets) was removed. Profile now shows identity, AccountCard, stats, skills, bests, history and one Settings row. |
| Home explore rows vs sidebar | Explore section is hidden on lg+ (sidebar has it). Added a Studio section (Record a take, Learn a song) on every width. Quick tools now points at Instruments routes and swaps the old Recorder button for Piano. |
| Home header placeholder icons | A bell labelled "Tools" and a heart labelled "Practice library" were misleading placeholders. Replaced by an avatar button (profile) and a Settings button, phone only. |
| Practice tile row (Tools, Tracks, World Voice duplicated nav) | Replaced by Voice Archive, Learn a song, Instruments. |
| Repeated headers | Tracks, Learn, Practice, World Voice had a TopBar plus a second h1 or a hand-built header. All use the shared PageHeader (title, optional back, one-line subtitle). Hubs (Tracks, World Voice, Instruments) no longer show a history-based back arrow; deep screens use deterministic back targets. |
| Unused code | Removed Container, MoodOrb alias, TopBar "greeting" variant, Home Bell/Heart imports, Tools/Tuner/Recorder screens. |

## UI fixes from the automated pass

- Grid overflow: ListRow inside grid cells forced columns wider than the screen (Tracks overflowed by 262px at 360, World Voice and Learn module by 14 to 62px). Stagger items now get `min-w-0`.
- Lesson art label was 10px, raised to 11px.
- Sidebar logo link was 36px tall, now 44px.
- Bottom nav keeps content clear: Screen already pads the bottom by 7rem; More sheet sits above the nav (z-50).
- Studio nav highlight follows /archive and /songs through `match` prefixes (also used for the sidebar).

## Findings left as is (reasoned)

- Piano keys and the keyboard visual are narrow by nature (18 to 26px). Lesson keyboard note labels are SVG text scaled by viewBox (8px at phone width).
- Chips and ListRow play buttons measure 32 to 36px visually but have an expanded hit area (pseudo-element), so the real target is 44px.
- /brand overflows horizontally by up to 65px at 360 (brand kit page, outside this agent's paths).
- Dev-only /dev/ui remains unlinked.
- Exercise results cannot attach the exercise audio automatically because the player does not record; the sheet records a fresh take tagged with the exercise.
