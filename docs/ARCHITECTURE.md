# Architecture

## Runtime overview

```mermaid
flowchart LR
  B[Browser] -->|static files| V[Vercel: frontend/dist]
  B -->|/api/* same-origin| V
  V -->|rewrite| R[Railway: Express API]
  R --> M[(MongoDB Atlas)]
  R --> E[Brevo email API]
  R --> L[Claude / Gemini]
```

The browser only ever talks to the Vercel origin. `vercel.json` rewrites `/api/*` to the Railway service, which keeps the admin session cookie first-party (see [API_AND_INTEGRATIONS](API_AND_INTEGRATIONS.md#admin-authentication)).

## Frontend entry points

1. `frontend/index.html` — meta tags, the preloaded Inter font, `<div id="root">`.
2. `frontend/src/main.jsx` — builds the `createBrowserRouter` table. **Every route is a `lazy()` chunk** wrapped in `<Suspense>`; a visit that starts on `/` requests the home chunk immediately instead of waiting for the router.
3. `frontend/src/components/RootLayout.jsx` — the shell for every public route: `SkipLink`, `ScrollToTop`, `NavBar`, `<Outlet/>`, `Footer`, `ChatWidget`. Routes under `/admin` get a smaller shell (skip link + scroll reset only); the admin pages render their own `AdminLayout`.

## The home page

```
App.jsx
└─ StoryRoot            builds/destroys the scroll timelines for the current motion tier
   ├─ StoryStage        fixed, decorative stage: the diamond mark + event photos (aria-hidden)
   └─ <main>
      ├─ Hero           chapter 0
      ├─ ScrollStory    the story chapters (real HTML)
      └─ HomeSections   lazy, loaded when the browser is idle: events, moments, about,
                        find-your-place, team preview, final CTA
```

`HomeSections` is loaded **after** the hero has painted (`requestIdleCallback`), or immediately when the URL has a `#hash`.

### The story (`frontend/src/story/`)

| File | Role |
|---|---|
| `chapters.js` | Chapter order, `pinned` length of each (in screen heights), the three motion constants (`DIAMOND_SPREAD`, `DIAMOND_SWEEP`, `DOT_SWEEP`, `RING_SWEEP`) |
| `poses.js` | Where the mark and photos sit at each moment (`hero`, `story`, `community`) |
| `engine.js` | **Loaded on demand** (dynamic import in `StoryRoot`, never on phones, so the hero does not wait on GSAP). `buildStory()`: measures the layout, builds ONE master GSAP timeline driven by ONE scrubbed ScrollTrigger, reveals each chapter's lines, counts numbers up |
| `rig.js` | Turns the diamonds/rings/dots as a linear function of scroll |
| `marks/DiamondMark.jsx` | The hero visual: one flat SVG |
| `marks/Composition.jsx`, `Photos.jsx`, `ImagePlane.jsx` | The mark's frame, the event photo planes, and the optional photo-instead-of-mark visual |
| `story.css` | Plain CSS (not Tailwind) for the stage, the pinned layers and the flowing layouts |

The chapter copy is `frontend/src/sections/ScrollStory.jsx`; the **words and figures are data** in `frontend/src/data/story.js` (`studyJams`, `story`, `storyCopy`).

**Two presentations of one story, chosen by motion tier** (`frontend/src/animations/motion.js`, hook `useMotionTier`):

| Tier | When | What you get |
|---|---|---|
| `full` | ≥1024px, mouse pointer, motion allowed | Pinned chapters + stage + scrubbed timeline |
| `lite` | ≥768px touch devices / tablets, motion allowed | Same, shorter chapters, slightly smaller mark |
| `flow` | <768px, motion allowed | **No pinning, no stage, no timelines.** Chapters are stacked blocks; the three numbers become one row; photos are inline; blocks fade in once (IntersectionObserver) |
| `static` | `prefers-reduced-motion` | Same flowing layout, no motion |

Why: on a phone a pinned frame holding one heading is mostly empty scroll, and a fixed animated stage is the most expensive thing on the page. See [RESPONSIVE_DESIGN](RESPONSIVE_DESIGN.md).

## Other animation (GSAP is the only engine)

| What | Where | Behaviour |
|---|---|---|
| Section reveals | `animations/reveal.js` (`useReveal`) | Elements with `data-reveal` fade in and rise 20px once, batched with a 70ms stagger; skipped in the `static` tier |
| Hero entrance | `index.css` (`anim-rise`, `anim-rise-fade`) | CSS only, so it never delays first paint |
| Everything else | CSS transitions | Hover/focus states, menu slide, chat panel |

GSAP and ScrollTrigger are imported/registered in exactly one place: `animations/gsap.js`.

## Styling

Tailwind CSS 4 with tokens declared once in `frontend/src/index.css` (`@theme`): colours, type scale, radii, shadows, easings. Components use semantic utilities (`text-ink`, `bg-surface`, `border-line`, `text-primary`); the four Google colours are decoration only. Details in [DESIGN_SYSTEM](DESIGN_SYSTEM.md). `story/story.css` is plain CSS because it targets generated entities and `data-tier` states.

## Layout components

| Component | Purpose |
|---|---|
| `components/layout/Container.jsx` | `max-w-[1280px]`, gutters `px-5 sm:px-8 lg:px-10` |
| `components/layout/Section.jsx` | Vertical rhythm `py-16 sm:py-20 lg:py-28`, `tone="tint"` for the grey band |
| `components/ui/SectionHeader.jsx` | Overline · heading · colour stroke · lede — how sections are introduced |
| `components/layout/PageHeader.jsx` | Inner-page header with breadcrumb |
| `components/layout/NavBar.jsx` | Desktop nav; below 1024px a focus-trapped slide-in menu |

## Data and services

- **Content lives in `frontend/src/data/`** (never hard-code copy in JSX): `site.js`, `events.js`, `story.js`, `recruitment.js`, `navigation.js`.
- **Team and faculty come from the API**, not from files: `services/adminTeams.js` (`getPublicTeams`) and `services/adminFaculty.js` (`getPublicFaculty`), managed in the admin dashboard. `data/team.js` holds the 2025-26 roster, which the Team page shows under **Previous tenure teams** when the admin panel has no previous-tenure teams of its own (so the section also works while the API is down). **Do not run `backend/scripts/seed-teams.js` against a real database to "load" it:** it deletes every existing team member first, and the page counts any group named like an official team (for example "Technical Team") as the *current* tenure, so the 2025-26 Technical team would appear under the 2026-27 heading.
- **`frontend/src/services/*`** are the only modules that call `fetch`. They use relative `/api/...` paths (`VITE_API_BASE_URL` can override).

## Live content updates

Team and faculty pages do not need a manual refresh after an admin edits them. After a successful create/update/delete, `services/adminTeams.js` and `services/adminFaculty.js` call `notifyContentChanged('team' | 'faculty')` (`lib/liveContent.js`), a one-line `BroadcastChannel` message that reaches the other open tabs of the same browser profile. Pages that show that data (`sections/Team.jsx`, `sections/home/TeamPreview.jsx`) subscribe with `useLiveRefetch(refetch, topics)` (`hooks/useLiveRefetch.js`), which also refetches when the tab regains focus or becomes visible. Refetches are silent (no loading flash) and skip the re-render when the data is unchanged. There is deliberately no polling: an idle page costs the backend nothing, and a visitor on another device sees the change the next time a page loads or the tab is focused. A server push (SSE/WebSocket) would only be worth adding if visitors must see edits instantly while a page sits open.

## Assets

`frontend/public/` is served as-is: `events/<slug>/<n>.webp` (+ `-480`/`-960` variants), `images/` (logo symbol, SVGs), `fonts/` (self-hosted Inter and JetBrains Mono), `vimi/pfp.png` (chat avatar). Event photos are rendered through `components/ui/Photo.jsx`, which builds a `srcset`. Full detail in [ASSETS](ASSETS.md).
