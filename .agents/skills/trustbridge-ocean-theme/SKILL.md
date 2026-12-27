---
name: trustbridge-ocean-theme
description: >-
  Applies TrustBridge's Oceanic Fintech ("Calm Waters, Ironclad Trust") frontend
  design system from the Home (/) and Onboarding (/onboarding) pages to any new
  or redesigned section, page, workspace, or component in this Vite + React +
  TypeScript + Tailwind v4 repository. Use this skill whenever creating,
  redesigning, or styling TrustBridge UI so visual tokens, typography, motion,
  ocean primitives, accessibility, and CSS scoping stay consistent with Home.
---

# TrustBridge Oceanic Fintech Theme

Reference style direction derived from the implemented Home (`/`) and Onboarding (`/onboarding`) pages of TrustBridge. Treat this skill as the **brand direction** (palette, typography, motion, primitives, rhythm). Pair it with `.agents/skills/antislop/SKILL.md` as the quality and hard-gate filter.

## 1. Repository Ground Truth (Inspect Before Editing)

This repository is **not** Next.js. Build strictly for the actual stack:

- **Framework**: Vite 8 + React 19 + TypeScript (`frontend/src/`)
- **Routing**: `react-router-dom` v7 (`Link`, `useNavigate`, `useSearchParams` in `frontend/src/App.tsx`)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) + scoped CSS (`frontend/src/styles/ocean.css` and `frontend/src/styles/admin.css`)
- **Motion**: `framer-motion` (v15) + `lucide-react` icons (`strokeWidth={1.75}` consistently)
- **Fonts**: `Plus Jakarta Sans` and `JetBrains Mono` loaded in `frontend/index.html`, with `@fontsource-variable/manrope` fallback
- **Do not** add `'use client'`, `next/link`, `next/image`, or heavy 3D/WebGL libraries (keep demo smooth at 60fps on 720p screen-share)
- **Preserve existing routes and guards**: `frontend/src/App.tsx` contains `/`, `/onboarding`, `/kredit-aset`, `/login`, `/admin/login`, `/freelancer`, `/pelanggan`, and `/admin` (with `RequireRole` and `AdminErrorBoundary`). Never remove auth guards or working workspace/admin logic when restyling.

### Two Surface Densities (Same Palette)

- **Editorial / Showcase / Guided Flow (`.tb-ocean`)**: Home (`/`), Onboarding (`/onboarding`), landing sections, feature intros. Spacious rhythm, `15px` base, `rounded-3xl` hero/stage containers, `rounded-2xl` interactive cards, `ParallaxWaveDivider` transitions.
- **Dense Operational Tools (`.tb-admin` / workspaces)**: Admin tables, logs, compact panels. Same Oceanic Fintech hex tokens, tighter `14px` base, `rounded-xl` (`12px`) cards (`tb-admin-card`), minimal motion (prefer hover/state transitions over rolling waves).

## 2. CSS Cascade Gotchas & Required Page Shell

`frontend/src/index.css` sets a fluid root font (`clamp(15px, 1.25vw, 21px)`) plus global `@layer base` rules (`h2 { font-size: 2.625rem; max-width: 42rem; margin: auto }` and `a:hover { color: var(--blue) }`).

Every page or full view using the Home theme **must**:

1. Import `@/styles/ocean.css`.
2. Call `useOceanPage('<Judul> | TrustBridge')` from `@/lib/use-ocean-page` (adds `html.tb-ocean-active` to lock root `font-size: 16px`).
3. Wrap the page root in `<MotionConfig reducedMotion="user">` and `<AmbientMotionProvider className="tb-ocean">`.
4. Add `tb-on-dark` on every dark navy section, footer, or split-stage container so `:focus-visible` automatically switches from `#0096B4` to `#4FD1E5`.

```tsx
import { MotionConfig } from 'framer-motion'
import { AmbientMotionProvider } from '@/components/ocean/AmbientMotionProvider'
import { useOceanPage } from '@/lib/use-ocean-page'
import '@/styles/ocean.css'

export function ExampleOceanPage() {
  useOceanPage('Judul Halaman | TrustBridge')

  return (
    <MotionConfig reducedMotion="user">
      <AmbientMotionProvider className="tb-ocean">
        <main>{/* sections */}</main>
      </AmbientMotionProvider>
    </MotionConfig>
  )
}
```

## 3. Color System (Oceanic Fintech: Calm Waters, Ironclad Trust)

Use these exact tokens (WCAG AA checked pairs) instead of inventing new hues:

### Light Surfaces (Seafoam Mist & Crisp Pearl)
| Role | Hex | Usage |
| --- | --- | --- |
| Surface Top / Mist | `#F8FCFE` | Hero top wash, alternating light section |
| Canvas | `#F0F7FA` | Default `.tb-ocean` page background |
| Gradient Mid | `#EAF5F9` | Mid stop for `surface` backdrop |
| Shallow Highlight | `#E0F2F7` | Card header bar, icon tile bg, hover fill |
| Soft Badge Bg | `#E8F5FA` | Neutral info tag background |
| Card Surface | `#FFFFFF` | Primary cards (`bg-white/75 backdrop-blur-xl` only on hero/navbar) |
| Border Hairline | `#D2E6EE` | Default card & divider border |
| Border Soft Inner | `#E6F0F4` | Internal card rules |
| Border Input / Control | `#C6DCE6` | Secondary buttons & inputs |
| Border Accent Soft | `#BCE0EC` / `#9AD2E3` | Eyebrow pill & highlight borders |

### Deep Surfaces & Primary Actions
| Role | Hex | Usage |
| --- | --- | --- |
| Abyss Top | `#04122A` | Deepest navy section & inner JSON/status panels |
| Deep Abyss Navy | `#071E3D` | Dark sections, footer, logo tile, hero sandbox card |
| Deep Gradient Mid | `#0A2447` | Abyss gradient bottom stop |
| Inner Navy | `#0D2C54` | Active row/panel inside dark navy cards |
| Primary Action (Ocean Blue) | `#134074` | Primary CTA buttons, active pill toggles |
| Primary Hover | `#1D4E89` | Hover state for primary buttons |

### Water Accents
| Role | Hex | Usage |
| --- | --- | --- |
| Sea Teal (interactive) | `#0096B4` | Active borders, focus outline (light), caustics, sonar progress |
| Cerulean (caustics) | `#0EA5A4` | Subtle secondary radial shimmer |
| Deep Teal (AA text on light) | `#006B82` | Accent headlines, eyebrow labels, icon foreground on light |
| Cyan Glow (dark UI) | `#4FD1E5` | Focus outline (dark), active sonar circle, check accent on navy |
| Light Cyan (AA text on dark) | `#7DD3E8` | Eyebrow labels, wordmark suffix, depth readout on navy |

### Text Colors
| Surface | Role | Hex |
| --- | --- | --- |
| Light | Display headline | `#071E3D` |
| Light | Body & heading ink | `#0B2545` |
| Light | Secondary / muted copy | `#4B6584` (use instead of `#627D98` for small text to stay >= 4.5:1 AA) |
| Dark | Primary text | `#FFFFFF` |
| Dark | Body copy | `#CBE1F2` |
| Dark | Secondary labels | `#9CC0DB` / `#8FB6D1` |

### Semantic Status Colors
| Meaning | Accent | Light Bg / Border / AA Text | Dark Bg / Text |
| --- | --- | --- | --- |
| Revisi / Aman (Sea Emerald) | `#10B981` | `#ECFDF5` / `#A7F3D0` / `#047857` | `#0E4A3A` (or `/60`) / `#6EE7B7` |
| Tambahan / Perlu Persetujuan / Simulasi (Amber Sand) | `#D97706` | `#FFFBEB` / `#FCD34D` / `#B45309` | `#4A320F` / `#FCD34D` |
| Masalah / Ditolak / Warning (Warm Coral) | `#E07A5F` | `#FFF1ED` / `#F5B8A8` / `#C0563B` | icon `#F4A590` |

## 4. Typography & Formatting

- **Display & UI**: `'Plus Jakarta Sans', 'Manrope Variable', system-ui, -apple-system, sans-serif`
  - Hero H1: `text-[40px] sm:text-[48px] lg:text-[54px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#071E3D]`
  - Section H2: `text-[30px] sm:text-[40px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#0B2545]`
  - Card H3: `text-[18px]–[22px] font-bold tracking-[-0.02em]`
  - Body: `14px–16px` (`leading-relaxed`), muted `#4B6584`
  - Eyebrow label: `.tb-mono text-[12px] font-bold tracking-wider uppercase text-[#006B82]` (light) or `text-[#7DD3E8]` (dark)
- **Technical / Currency / IDs / Step Codes**: apply `.tb-mono` (`JetBrains Mono` with `font-variant-numeric: tabular-nums`) to Rupiah amounts, clause IDs (`K-03`, `K-04`), tool names (`hitung_penawaran`), internal IDs (`USR-K01`), and step numbers.
- **Currency Helper**: reuse `formatRupiah()` from `@/lib/admin-format` rather than hand-formatting Rupiah strings.

## 5. Motion Language

Calm, weighted ocean movement with zero harsh bounce. Import shared presets from `@/lib/ocean-motion`:

- `OCEAN_EASE = [0.22, 1, 0.36, 1] as const`
- `staggerContainer`: `staggerChildren: 0.09, delayChildren: 0.05`
- `fadeUp`: `opacity: 0 -> 1`, `y: 18 -> 0`, `duration: 0.65`, `ease: OCEAN_EASE`
- `viewportOnce`: `{ once: true, margin: '-80px' }`

Conventions:
- Segmented tab/pill toggles: `<motion.span layoutId="<unique-id>" />` inside `relative inline-flex rounded-full`.
- Swapping content panels, badges, or wizard steps: `<AnimatePresence mode="wait">` with subtle `y` or `x` shift (`duration: 0.22–0.35`).
- Continuous idle float (focal hero element only): `y: [0, -6, 0]`, `duration: 7`, `repeat: Infinity`, disabled when `useAmbientPaused()` or `useReducedMotion()` is true.
- Every infinite ambient animation in CSS must respect `[data-ambient='paused']` and `@media (prefers-reduced-motion: reduce)` (already wired in `ocean.css`), and pages using ambient motion should render `<AmbientMotionToggle />` (e.g., in footer or toolbar).

## 6. Reusable Ocean Components & CSS Utilities

Reuse existing primitives before creating new ones:

| Component / Hook | Import Path | Key Props / Purpose |
| --- | --- | --- |
| `TrustBridgeLogo` | `@/components/brand/TrustBridgeLogo` | `tone?: 'dark' \| 'light'` (`dark` = navy tile for light bg; `light` = translucent tile for dark bg), `showWordmark?`, `size?` |
| `AmbientMotionProvider` / `AmbientMotionToggle` | `@/components/ocean/AmbientMotionProvider` | Wraps page with `data-ambient="on" \| "paused"`; toggle takes `tone?: 'light' \| 'dark'` |
| `useAmbientMotion` / `useAmbientPaused` | `@/lib/ambient-motion` | Read pause state inside JS/Framer animations |
| `OceanBackdrop` | `@/components/ocean/OceanBackdrop` | `variant?: 'surface' \| 'deep' \| 'abyss'`, optional `imageSrc`, `imageClassName`, `imageMask`, `priority` |
| `OceanBackdropImage` | `@/components/ocean/OceanBackdropImage` | Hides image cleanly on load error (`return null`) so fallback gradients stay intact |
| `OceanCausticsLayer` | `@/components/ocean/OceanCausticsLayer` | `tone?: 'light' \| 'dark'`; subtle animated radial shimmer + `tb-grain` (`opacity-[0.025]`) |
| `ParallaxWaveDivider` | `@/components/ocean/ParallaxWaveDivider` | `fill` (matches **next** section bg), `backgroundColor?` (matches **previous** section bg), `backA?`, `backB?` |
| `DepthScrollIndicator` | `@/components/ocean/DepthScrollIndicator` | Fixed right scroll-depth meter shown at `min-[1400px]` (`0m` to `100m`) |
| `AnimatedRupiah` | `@/components/ocean/AnimatedRupiah` | `value: number`, `className?`; smooth animated Rupiah counter (respects reduced motion) |
| `RupiahInput` | `@/components/ocean/RupiahInput` | `id`, `label`, `value`, `onChange`; Indonesian numeric formatter (`Rp`) |
| `useOceanPage` | `@/lib/use-ocean-page` | Manages `document.title` and `html.tb-ocean-active` |

CSS utility classes from `frontend/src/styles/ocean.css`:
- `.tb-ocean`, `.tb-on-dark`, `.tb-mono`
- `.tb-caustics` + `.tb-caustics-light` / `.tb-caustics-dark` + `.tb-grain`
- `.tb-spotlight` (rounded `24px` white card with `#D2E6EE` border and mouse-tracked teal border highlight; update `--mx` / `--my` on `onPointerMove`)
- `.tb-ping` (small subtle pulse dot), `.tb-sonar` (expanding ring on active step circle), `.tb-flow` (flowing ocean-blue-to-cyan progress gradient)
- `.tb-wave-roll-back` / `.tb-wave-roll-mid` / `.tb-wave-roll-front` / `.tb-wave-bob` (used by `ParallaxWaveDivider`)

## 7. Assets, Visual Restraint & Antislop Alignment

- **Optional ocean photos**: load from local `frontend/public/assets/ocean/` only (`hero-ocean-surface.webp`, `onboarding-horizon.webp`, `abyss-water-light.webp`). Never invent external Unsplash/CDN URLs or use `source.unsplash.com`. Document any third-party photo in `docs/ASSET_CREDITS.md`.
- **No cartoon sea visuals**: avoid fish, anchors, pirates, neon cyan/purple gradients, or rainbow palettes.
- **Glassmorphism dose cap**: apply `backdrop-blur-xl` only on floating navbar and at most 1 focal surface (like the hero sandbox card). Keep regular content cards solid `#FFFFFF` or subtle translucent white-on-dark (`bg-white/[0.05]`).
- **Radius hierarchy**: hero/stage/bento cards `rounded-3xl` (`24px`), nested interactive rows/callouts `rounded-2xl`, primary/secondary buttons & inputs `rounded-xl`, status/filter pills `rounded-full`. Do not make every element pill-shaped.
- **Badge restraint**: use `MODE SIMULASI` / status pills only where functionally meaningful (status, classification, real simulation disclosure), never decorative buzzword pills ("AI Powered", "Beta", "Revolutionary").
- **Icons**: keep `lucide-react` with `strokeWidth={1.75}` and `aria-hidden="true"` on decorative icons, matching the existing repository set.
- **Honest simulation copy**: label demo/dummy flows clearly as simulation/fictional, keep AI boundaries explicit (AI cannot modify agreements or release funds without human approval), and avoid em dashes in agent-written UI copy (use comma, colon, period, or parentheses).
- **Icons & Type Safety**: no `any` in TypeScript; avoid `Math.random()` or unstable `Date.now()` in initial render paths.

## 8. Layout, Rhythm & Responsiveness

- **Section alternation**: transition between light (`#F8FCFE` / `#F0F7FA`) and Deep Abyss Navy (`#071E3D`) using `<ParallaxWaveDivider />` (set `fill` to the incoming section color and `backgroundColor` to the outgoing section color) instead of flat hard cuts.
- **Max widths**: `max-w-[1200px]` (navbar/hero), `max-w-[1160px]` (bento), `max-w-[1100px]` (dark workflow/footer), `max-w-[1040px]` / `max-w-[1000px]` (focused comparison/CTA), with `px-4 sm:px-6`.
- **Target viewports**: verify no horizontal overflow (`overflow-x: clip` on `.tb-ocean`) and crisp layout at `390px` (mobile), `1280x720` (laptop / 720p demo), and `1440x900` (desktop).
- **Touch & keyboard**: minimum `44px` tap target on mobile buttons/links (`min-h-[44px]` or `min-h-[48px]`), native `<button>`/`<a href>`, visible focus rings via `.tb-ocean :focus-visible` and `.tb-on-dark :focus-visible`, and full keyboard support for tabs, dialogs, and custom interactive widgets.

## 9. Verification Before Finishing

Run from the repository root after implementing any themed page or section:

1. Type-check and build: `npm --prefix frontend run build` (runs `tsc -b && vite build`).
2. Lint: `npm --prefix frontend run lint`.
3. Route check: verify every `<Link to="...">` and `<a href="#...">` matches a real route in `frontend/src/App.tsx` or an existing section `id`.
4. Contrast, motion, and responsive check: verify AA contrast on both light and `#071E3D` surfaces, check reduced-motion / pause toggle behavior, and inspect `390px` and `1280x720` layouts (state honestly if browser inspection was not available).
