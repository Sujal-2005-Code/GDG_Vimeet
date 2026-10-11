# Design system

All values below are the **actual implementation**. The tokens are defined once in [`frontend/src/index.css`](../frontend/src/index.css) (`@theme`) and used as Tailwind utilities. Components never contain raw hex values.

## Colour

| Token (utility) | Value | Use |
|---|---|---|
| `ink` | `#202124` | Headings and body (16.1 : 1 on white) |
| `ink-2` | `#5f6368` | Secondary text (6.05 : 1 on white) |
| `surface` / `surface-2` | `#ffffff` / `#f8f9fa` | Page / alternate section band |
| `line` / `line-strong` | `#dadce0` / `#80868b` | Decorative dividers / input borders (3.68 : 1) |
| `primary` / `primary-strong` | `#1a73e8` / `#185abc` | Buttons, links, focus ring (4.51 : 1). Use `primary-strong` for small text on the grey band |
| `danger`, `success` (+ `*-tint`, `warning-tint`) | `#c5221f`, `#137333` | Errors and completed/open states, with 8–12 % tint backgrounds |
| `google-blue/red/yellow/green` | `#4285f4 #ea4335 #fbbc05 #34a853` | **Decoration only** (shapes, strokes, the hero mark). They fail AA as text |

The signature motif is the **four-colour stroke** (`ColorStroke`, utility `color-stroke`): the active nav item, under headings, form success, the footer's last line.

## Typography

Inter (variable) for text and JetBrains Mono for overlines, both **self-hosted** (`frontend/public/fonts/`), with a metric-matched fallback so text does not reflow when the font swaps in. The Inter file is preloaded.

| Utility | Size (fluid) | Weight / tracking |
|---|---|---|
| `text-display` | `clamp(2.75rem, 1.6rem + 5vw, 5.25rem)` | 700 · -0.03em · line-height 1.02 |
| `text-h1` | `clamp(2.25rem, 1.5rem + 3vw, 3.75rem)` | 700 · -0.025em |
| `text-h2` | `clamp(1.75rem, 1.3rem + 1.8vw, 2.75rem)` | 650 · -0.02em |
| `text-h3` | `clamp(1.25rem, 1.1rem + 0.6vw, 1.5rem)` | 600 |
| `text-body-lg` | `clamp(1.125rem, 1.05rem + 0.3vw, 1.25rem)` | line-height 1.6 |
| `text-overline` | `0.75rem` | mono, uppercase, 0.12em tracking |

Body line-height is 1.6. Use `text-balance` on headings and `text-pretty` on paragraphs.

## Spacing and layout

- **Container** (`layout/Container.jsx`): `max-w-[1280px]`, gutters `px-5 sm:px-8 lg:px-10`.
- **Section** (`layout/Section.jsx`): vertical padding `py-16 sm:py-20 lg:py-28`; `tone="tint"` alternates the grey band. The closing CTA uses the same scale.
- **Header → content gap:** `mt-12 lg:mt-14` between a `SectionHeader` and its grid.
- **Grids:** cards `gap-4`/`gap-5`; two-column story/hero layouts use `md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-10`.
- **Nav height:** `--nav-h: 4.5rem`; `scroll-padding-top` accounts for it.
- Use these steps rather than inventing new margins.

## Breakpoints

Tailwind defaults plus two custom: `xs` 20rem (320px), `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536, `3xl` 120rem. The important ones: **`md` (768)** switches the story/hero to two columns and shows the animated stage; **`lg` (1024)** switches the nav from the slide-in menu to the bar. Behaviour per width: [RESPONSIVE_DESIGN](RESPONSIVE_DESIGN.md).

## Shape and elevation

Radii: `rounded-field` 8px (inputs, chips), `rounded-card` 16px (cards, photo cards), `rounded-media` 28px (panels). Elevation: `shadow-rest`, `shadow-raised`, `shadow-overlay` — elevation signals interactivity.

## Components

| Component | Rules |
|---|---|
| `Button` | Variants `primary`, `secondary`, `text`; sizes `md` (min-h 48) and `sm` (min-h 44). Renders a router `Link` (`to`), an external `<a>` (`href`) or a `<button>`. Hover lifts 1px; active scales 0.98 |
| `Chip` / `StatusChip` | Small neutral tag / state label. State is never colour-alone: every status has a text label and a mark |
| `SectionHeader` | Overline · heading · colour stroke · lede; revealed with `data-reveal` |
| Cards | `rounded-card border border-line bg-surface p-5 sm:p-6` |
| Photo cards (story) | `aspect-video` (16 : 9), `rounded-card border border-line`, `object-cover object-[50%_35%]` so faces stay in frame, with a visible caption |

## Images

- Event photos go through `components/ui/Photo.jsx` (responsive `srcset`, `loading="lazy"`, `decoding="async"`).
- Keep one aspect ratio within a group of cards: 16 : 9 for single feature photos, 4 : 3 for grids and galleries.
- Informative image → meaningful `alt`. Decorative image → `alt=""` (a visible caption then carries the description, as in the story photo cards).
- Detail: [ASSETS](ASSETS.md).

## Motion principles

1. Motion has a reason: reveal, progress, or hand-over. Nothing moves at random.
2. One reveal pattern everywhere: fade in with a short rise (12–20 px). Lines inside a pinned chapter use 12 px; sections use 20 px.
3. Scroll-linked motion is a plain linear function of scroll position (no easing, one direction), so scrolling back or jumping gives the same picture.
4. Only `transform` and `opacity` are animated; no animated blur, filter or shadow.
5. Tokens: `--dur-fast 150ms`, `--dur-base 250ms`, `--dur-slow 450ms`; easings `--ease-standard`, `--ease-emphasized`.
6. `prefers-reduced-motion` removes all scroll-driven motion (`static` tier) and collapses CSS animation/transition durations.

## Accessibility requirements

- Contrast: text pairs meet WCAG AA (values above); brand colours are never used for text.
- One visible focus style (`:focus-visible`: 2px `primary` outline, 3px offset).
- Touch targets ≥ 44px (`min-h-11`/`min-h-12`); the chat input, the question form and the send-to-team box use 16px text on phones to prevent iOS zoom on focus.
- A skip link (`layout/SkipLink.jsx`), landmarks and `aria-labelledby` on sections; the decorative stage is `aria-hidden`.
- Modals (mobile menu, phone chat, lightbox) trap focus, close on Esc and return focus to their trigger (`hooks/useFocusTrap.js`, `useModalOpen.js`).
- Numbers that count up always contain their final value in the markup; the story has an `sr-only` text version of each metric.
