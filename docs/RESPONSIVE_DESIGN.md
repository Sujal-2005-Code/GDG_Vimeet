# Responsive design

Supported widths: **320 px and up** (tested at 320, 360, 375, 390, 430, 768, 1024, 1440; also 820 and 1280×700). There is no horizontal page scroll at any of them.

## Rules of thumb

- Mobile-first Tailwind: base styles are the phone layout, `md:` (768) and `lg:` (1024) add columns.
- Spacing and gutters are responsive tokens (`px-5 sm:px-8 lg:px-10`, `py-16 sm:py-20 lg:py-28`) — never fixed pixel margins that break on narrow screens.
- Stack columns in reading order: text first, then the visual/photo.
- Touch targets are ≥ 44 px; inputs on phones use 16 px text (no iOS zoom).
- Use `svh` (small viewport height) for full-screen frames so mobile browser toolbars do not resize layouts; the story ignores URL-bar height changes (`ScrollTrigger.config({ ignoreMobileResize: true })`).

## Breakpoint behaviour

| Width | Navigation | Home hero | Scroll story |
|---|---|---|---|
| < 768 (phones) | Hamburger → slide-in menu | Text-only, min-height 88 svh | **`flow` tier**: stacked blocks, no pinning, no stage, no timelines; numbers in one row; photos inline |
| 768 – 1023 (tablets, touch) | Hamburger → slide-in menu | Two columns, mark on the right | `lite` tier: pinned chapters, shorter (×0.8), smaller mark |
| ≥ 1024 (mouse) | Full bar with sliding active stroke | Two columns, 100 svh | `full` tier |
| any, reduced motion | as above | as above | `static` tier: the flowing layout with no motion |

The tier is chosen in `frontend/src/animations/motion.js` (`getMotionTier`) and re-evaluated when the visitor resizes across a breakpoint or changes the reduced-motion setting.

### Why phones get a different story

A pinned frame holds one heading while the page scrolls past it. On a tall narrow screen that is mostly empty scroll, and the animated stage behind it is the most expensive element on the page. On phones the same words, photos and figures are laid out as ordinary stacked blocks instead: shorter page, no dead frames, no scroll-linked JavaScript. Each block fades in once (12 px rise) via IntersectionObserver.

### Pinned story on short windows

On windows ≥ 768 px wide but ≤ 700 px tall the story photo cards are dropped (`story.css`, `.story-pin-photo`) because a pinned frame has no room for them; the words and the mark stay.

## Navigation (mobile)

`NavBar.jsx` renders a toggle below `lg`. The menu is a `role="dialog"` slide-in panel: page scroll is locked, focus is trapped, **Esc** and the backdrop close it, it closes on navigation, and focus returns to the toggle. The chat launcher hides while any modal is open.

## Chat and queries on phones

The chat panel is full-screen below `sm` (modal: focus trap, scroll lock) and a corner panel from `sm` up. The question form uses `my-auto` instead of `justify-center` so the top of the form stays reachable when the on-screen keyboard shrinks the panel.

## Images

Photos use `srcset` so a phone downloads the 480/960 px copy; containers carry an aspect ratio so images never shift the layout. See [ASSETS](ASSETS.md).

## How to test

1. `npm run dev:frontend` (see [DEVELOPMENT_SETUP](DEVELOPMENT_SETUP.md)).
2. In Chrome DevTools toggle the device toolbar and check **320, 360, 375, 390, 430, 768, 1024, 1440** wide. At each width scroll the **whole** home page slowly (the transitions *between* chapters and from the story into "Events" are where problems show), open and close the menu, open the chat, and run `document.documentElement.scrollWidth > innerWidth` in the console — it must be `false`.
3. Emulate `prefers-reduced-motion: reduce` (DevTools → Rendering) and confirm nothing is hidden and nothing moves.
4. Add `?story=debug` to the home URL to see the active tier, chapter and progress.
5. For an automated pass see the method in [TESTING_AND_PERFORMANCE](TESTING_AND_PERFORMANCE.md#responsive-checks).

## Known limitations

- **Portrait tablets (768–1023 px wide, tall):** they use the pinned two-column story (`lite`). On a 1180 px-tall screen each pinned frame has more white space than on a laptop. A portrait-tablet `flow` variant would need the `md:`-based stage/hero classes revisited.
- **Phones have no animated mark.** The hero and story are text and photos only (a deliberate choice from the stage being hidden below `md`).
- **Touch laptops ≥ 1024 px without a fine pointer** get the `lite` tier.
