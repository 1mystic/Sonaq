# Resona brand kit

Neat, professional, premium. One low-saturation accent (pale apricot) on neutral graphite or soft grey. Live reference: the `/brand` route (`src/brand/BrandKit.tsx`).

## Logo
**Concept:** a stem and two concentric arcs on a 48 grid: a voice (the stem, also the stroke of an "R") and the resonance rings it throws off. Round caps, 4.5 stroke, no fills. Geometry lives in `src/brand/brand.ts` (`markGeometry`).
Variants: `tile` (graphite rounded square, glass gradient mark, top sheen: app icon default), `glass` (bare gradient mark, for dark surfaces), `mono` (`currentColor`, for any single-colour use, light theme and print).
Components: `<Logo size withWordmark/>`, `<LogoMark size variant/>`, `<Wordmark size/>` from `@/brand`. Never draw ad-hoc marks.

**Clear space:** half the mark height on every side. **Minimum sizes:** mark 16 px, tile 16 px, lockup with wordmark 20 px mark height.

| Do | Don't |
|---|---|
| Use the tile on photos and busy backgrounds | Recolour the mark outside the apricot ramp, white, or currentColor |
| Use mono in one colour with sufficient contrast | Add red/orange/pink/purple, neon or glows to the mark |
| Keep proportions; scale uniformly | Stretch, rotate, outline or add shadows |
| Pair with Plus Jakarta Sans 700, tracking -0.035em | Set the wordmark in another typeface |

## Colour
| Role | Token | Dark | Light |
|---|---|---|---|
| Canvas | `ink-900` / `--bg` | #0C0D11 | #ECEDF0 |
| Surface 1 / 2 | `ink-850` / `ink-800` | #131519 / #1A1D22 | raised cards (theme shadows) |
| Accent ramp | `ember` / `flare` / `violet` / `iris` | #FBF7F3 / #EFDCCB / #D8AD8C / #A47E60 | #FBF7F3 / #EFDCCB / #D49B74 / #A47E60 |
| Text | `fg` / `fg-2` / `fg-3` | white, 64%, 40% | theme-defined |
| On accent | `on-accent` | #1A140F | #1A140F |
| Semantic | `ok` / `near` / `off` | #7CCFA4 / #DDBF7E / #DB8585 | same, desaturated |

Accent surfaces are frosted glass: white to apricot gradient plus a top sheen. Always use tokens, never raw hex in UI.

## Typography
Plus Jakarta Sans (400-800); JetBrains Mono for numbers, Hz and cents.
Display 36/1.08 (-0.03em), Title 24/1.17 (-0.02em), Section 18/1.33 (-0.01em), Body 15/1.47, Meta 13/1.38, Micro 11/1.27 (+0.02em).

## Iconography
lucide-react, stroke 1.75, sizes 16 / 20 / 24 / 32, currentColor. Rounded caps and joins, no filled icons except state.

## Voice & tone
Warm, encouraging, shame-free, evidence-honest. Celebrate effort, name what improved, never say "wrong" or "bad voice". Be honest about what we can and cannot measure (pitch accuracy yes, "vocal health" claims no). Short sentences, plain words, no hype. Tagline: "Train the voice that moves you."

## Asset inventory
| Asset | Path |
|---|---|
| Favicon (auto dark/light) | `app/public/favicon.svg`, `favicon-16.png`, `favicon-32.png` |
| Apple touch icon 180 | `app/public/apple-touch-icon.png` |
| PWA icons | `app/public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` |
| Mono / mask icon | `app/public/mask-icon.svg` |
| Static mark / tile SVG | `app/public/logo-mark.svg`, `logo-tile.svg` |
| Social card 1200x630 | `app/public/og-image.png` |
| Android launcher | `app/android/app/src/main/res/mipmap-*/ic_launcher*.png`, background colour in `values/ic_launcher_background.xml` (#0C0D11) |
| Android splash | `app/android/app/src/main/res/drawable*/splash.png` |
| React components | `app/src/brand/index.tsx`, `brand.ts`, `BrandKit.tsx` |
