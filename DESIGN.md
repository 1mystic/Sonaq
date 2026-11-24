# Resona design system

Source of truth for tokens: `app/src/index.css` (`@theme`). This document gives the rules for using them. Every agent building UI must follow it exactly. If a value you need is missing, use the nearest token. Never add a new hex code, px value or radius.

References: the user's two Dribbble shots.
1. **Dark plum music app**: three-phone "Listen to what moves you", Discover and Profile screens. This sets the overall look.
2. **Neumorphic radio player**: knob, LCD and LED digits. Used **only** for tool widgets: tuner, metronome, range meter, recorder.

Patterns from other vocal-training apps that we adopt:
- a piano-key ruler beside a live pitch trace
- a scrolling "pitch highway" of targets
- a range map with chest / mix / head colour zones
- hold-the-note games with star scoring

---

## 1. Layout & grid

| Rule | Value |
|---|---|
| Base grid | **4 pt**. Every margin, padding, gap and size is a multiple of 4. Tailwind `p-1` = 4px. |
| Design width | 390 pt (mobile first). Content max width `max-w-[480px] mx-auto`. On tablet/desktop the app is a centred column, with an optional side rail at ≥1024px (radio-player ref layout). |
| Screen gutter | **20 px** (`px-5`) left/right on every screen. |
| Section gap | **32 px** (`mt-8`) between major sections, e.g. "Trending Artists" and "Top Daily Playlists". |
| Section header → content | **16 px** (`mb-4`) |
| Card internal padding | **16 px** (`p-4`) for rows and tiles; **20 px** (`p-5`) for hero cards and profile cards. |
| Gap between list rows | **8 px** (`gap-2`) |
| Gap between horizontal tiles | **12 px** (`gap-3`). Carousels bleed to the screen edge (`-mx-5 px-5`) with snap scrolling. |
| Top bar | height 56, icon buttons 48×48. Sits below the safe area (`safe-top`). |
| Bottom nav | floating pill 64 tall, 12 px above the safe area. Content gets `pb-28` so nothing hides under it. |

## 2. Typography (Plus Jakarta Sans; JetBrains Mono for numbers and LCD)

| Token | Size/LH | Weight | Use |
|---|---|---|---|
| `text-display` | 36/39, −3% | 700 | Hero headline ("Listen to what moves you"). Max 2 lines. One `text-accent` italic word allowed ("*feeling*"). |
| `text-title` | 24/28 | 700 | Screen titles, card hero titles ("Daily Mix") |
| `text-section` | 18/24 | 600 | Section headers ("Trending Artists"), with a "See all" link in `text-meta text-fg-2` |
| `text-body` | 15/22 | 500 | Row titles, body copy |
| `text-meta` | 13/18 | 400–500 | Subtitles, durations, captions (`text-fg-2`) |
| `text-micro` | 11/14 | 600 | Badges, tags, LCD captions (uppercase allowed only here) |

- Eyebrow above the hero: `text-meta text-fg-2` ("Your music . Your flow").
- Numbers such as timers, cents, BPM, Hz and stats use `font-mono tabular-nums`.

## 3. Colour usage

- **Background**: always `bg-app`, which has a plum radial glow at the top fading to ink. Never use flat black.
- **Surfaces**: `surface-1` for cards and rows, `surface-2` for icon buttons and nested tiles. `glass` only over imagery or video, as in the now-playing screen.
- **Accent gradient** (`bg-accent`, orange → pink → purple) appears **at most once or twice per screen**. Use it for the primary CTA, the active nav item, the progress fill, the mic button, the "AI Mode" pill and the selected segmented tab. Active gradient elements get `shadow-glow`.
- **White pill** (`bg-white text-on-light`) is the secondary high-emphasis action, like "Follow", the play/pause disc and "View Stats".
- **Text**: `text-fg`, `text-fg-2` and `text-fg-3` only.
- **Pitch feedback**: `ok` within ±15 cents, `near` within ±15–35, `off` beyond 35. Always pair the colour with an icon or label, never colour alone.
- **Register zones**: `zone-chest` orange, `zone-mix` pink, `zone-head` violet, `zone-whistle` sky. The same colours carry through range maps, tags and charts.

## 4. Radius

| Token | px | Component |
|---|---|---|
| `rounded-xs` | 8 | badges, tags |
| `rounded-sm` | 12 | thumbnails inside rows (56×56), inner inputs |
| `rounded-md` | 16 | square icon buttons (48×48) |
| `rounded-lg` | 20 | list rows, stat tiles |
| `rounded-xl` | 24 | cards, carousel tiles, search bar container |
| `rounded-2xl` | 32 | sheets, hero panels, console panels |
| `rounded-full` | – | pills (chips, CTAs, segmented control), circular buttons (play 44, mic 88, nav 56) |

Nesting rule: inner radius = outer radius − padding. For example, a 24 card with 16 padding holds 8–12 inner items.

## 5. Borders & elevation

- Every surface gets a **1 px `border-line`** plus a top inner highlight from the shadows. This is the "glass edge" in the refs.
- Selected or focused state: `border-line-strong`. For rings around the active pill, use `ring-1 ring-white/15`.
- Elevation:
  - `shadow-e1`: rows and buttons
  - `shadow-e2`: cards and floating nav
  - `shadow-e3`: sheets and modals
  - `shadow-glow`: active gradient elements
- **Console (tool) widgets** use neumorphism: `console-grain` panel, `shadow-knob` on raised controls, `shadow-inset` on wells, LCD and sliders.

## 6. Components (built in `src/ui/`)

| Component | Spec |
|---|---|
| `Screen` | `bg-app min-h-dvh px-5 pb-28 safe-top`, max-w 480 centred |
| `TopBar` | three slots: left IconButton (back, 48), centre title (`text-section`/600), right IconButton. Or the greeting variant: 48 avatar, "Good to see you," in meta/fg-2, name in body/600, plus a bell with a gradient count badge. |
| `IconButton` | 48×48 `rounded-md surface-2`, 22px lucide icon at stroke 1.75. Variants: `ghost`, `accent` (bg-accent). |
| `Button` | Height 48 (lg 56, sm 36), `rounded-full`, padding x 20, `text-body` 600. Variants: `accent` (gradient + glow), `white`, `surface`, `ghost`. |
| `Pill/Chip` | Height 32, px 14, `rounded-full surface-2 text-meta`. Selected state uses `bg-accent` and `text-white`. |
| `SegmentedControl` | Pill track `surface-2 p-1`; the active segment is `bg-accent` ("Song/Video" in the ref). |
| `SearchBar` | Height 56, `rounded-full` with border-line, search icon on the left, and an "AI Mode" gradient pill inset on the right (here it reads "Coach"). |
| `SectionHeader` | title `text-section` and "See all" in `text-meta text-fg-2` |
| `ListRow` | `surface-1 rounded-lg p-3 gap-3` with a 56 thumbnail (`rounded-sm`), title body/600, subtitle meta/fg-2, right-side meta plus a 44 circular play button (`surface-2`). The playing state shows an animated equaliser bars icon and a circular progress ring. |
| `MediaTile` | 160×220 `rounded-xl` with an image or gradient art, a bottom scrim, title and meta, a 32 heart IconButton (glass) at top right and a full-width white "Follow"/"Start" pill at the bottom. |
| `StatTile` | `surface-2 rounded-lg p-4`, centred number in `text-title font-mono` and label in meta/fg-2 (Profile ref) |
| `ProgressBar` | track height 8 `bg-ink-700 rounded-full`, `bg-accent` fill, optional 20 px white thumb with glow |
| `ProgressRing` | circular SVG with a gradient stroke, for daily goal and streak |
| `BottomNav` | floating `glass rounded-full p-1.5 shadow-e2` holding four 56 circular items; the active one is `bg-accent shadow-glow`. Order: Home, Practice, Learn, Profile. |
| `Sheet` | bottom sheet `rounded-t-2xl surface-1 shadow-e3` with a 36×4 grab handle |
| `MoodOrb` / `MicButton` | 88 circle, `bg-accent`, white ring 4px/20%, pulse ring while listening (AI assistant ref) |
| `Badge` | `rounded-xs text-micro px-2 h-5` |
| **Console set** | `ConsolePanel` (console-grain rounded-2xl p-5), `Knob` (rotary, drag + keyboard, shadow-knob, indicator dot), `LCD` (lcd bg, `font-mono` segment-style digits, micro caption), `LedReadout` (amber digits on dark well), `Led` (green or amber dot with glow), `ToggleSwitch` |

## 7. Motion

- Default transition is 200 ms `ease-out`. Sheets and route pushes take 320 ms.
- Press feedback: `active:scale-[0.97]`.
- Live audio visuals (pitch trace, meters) run on requestAnimationFrame with no CSS transitions.
- Respect `prefers-reduced-motion`; this is already handled globally.

## 8. Accessibility

- Touch targets are at least 44×44.
- Body text contrast must reach 4.5:1. `fg-2` on ink-850 passes; `fg-3` is for placeholders only.
- Every icon-only button needs an `aria-label`.
- Pitch and rhythm feedback is always shown as colour + shape/label + number.
