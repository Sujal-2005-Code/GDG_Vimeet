# Changelog

## Content, density, mobile and documentation pass

Scope: make the home page explain itself to first-time visitors, remove accidental empty space, make the phone experience intentional, tidy the question flow, and document the project. No framework or dependency was added and no API contract changed.

### Home page — content and imagery

- **Every story chapter now explains itself.** `data/story.js` has a new `storyCopy` block; `sections/ScrollStory.jsx` renders it. Each chapter has a short eyebrow, the existing headline, and one plain sentence answering "what is this?":
  - *Who we are* — what GDG On Campus Vishwaniketan is, with chips for what the chapter does (workshops, hackathons, Study Jams, speaker sessions).
  - *Powered by Google Cloud* — what the Study Jams run on and what students earn.
  - *The campaign / Cloud Study Jams* — what a Study Jam is, how the core team guided participants, and a **"See upcoming events"** link (how to take part).
  - *245+ / 107 / 20+* — one line under each number saying what it counts.
  - *4th college to complete the Jams* — what participants earned (the goodies kit).
- **Only facts already published in the repository are used** (`data/events.js`, `backend/content/faq.json`). No new claims, rankings or numbers.
- **Authentic photos.** Two story chapters show real Study Jams photos (`cloud-campaign/10` team unpacking goodies, `cloud-campaign/11` the goodies kit), with visible captions taken from the Events page's alt text. The final photo collage is unchanged on desktop and now also appears inline on phones.

### Home page — gaps and density

- Chapters that were a lone heading in a 100 svh frame now carry text and a photo, so the left column is no longer empty next to the mark.
- Chapter lengths retuned for the extra content (`story/chapters.js`): Tier 1 70→80, Google Cloud 50→55, Study Jams 60→85, each number 45→50, "4th college" 60→70, photos unchanged (100).
- **Blank screen after the photo chapter removed.** The last chapter no longer fades out while its pinned layer is still leaving; the stage and its photos now scroll away *with* the page (`exitWithPage` in `chapters.js`, `engine.js`) so the next section rises right behind them.
- On short desktop windows (≤ 700 px tall) the story photo cards are dropped so a pinned frame never overflows.

### Mobile

- **New `flow` motion tier for phones (< 768 px).** No pinned frames, no animated stage, no scroll-linked timelines: chapters are stacked blocks that fade in once. The three numbers are one block; photos are inline. (`animations/motion.js`, `hooks/useMotionTier.js`, `story/story.css`, `story/engine.js`, `sections/ScrollStory.jsx`.) The reduced-motion tier uses the same flowing layout.
- Phone hero is 88 svh instead of 100 svh so the first story block peeks in.
- The hidden stage no longer downloads photos on phones, and on desktop its photos use the responsive `srcset` instead of the 1600 px originals (`story/StoryStage.jsx`, `story/marks/Photos.jsx`).
- Chat "send to team" box: 16 px text on phones (no iOS zoom).

### Query / question flow (there is no `/query` route)

`components/chat/QueryFallback.jsx`: minimum length (3) now mirrors the API; the server's own message is shown (including the rate-limit message) instead of a generic one; character counter; keyboard hint on devices with a keyboard and `enterkeyhint="send"` on touch; `my-auto` instead of `justify-center` so the top of the form stays reachable when the keyboard opens; focus returns to the box after "Send another question"; `aria-invalid`/`aria-describedby` wiring. `ChatMessage.jsx`'s inline box got the same minimum-length gate.

### Performance

- **Story engine loaded on demand** (`story/StoryRoot.jsx`): `engine.js` and GSAP are a dynamic import after first paint, and skipped entirely on phones, so the hero no longer waits on animation code. Lighthouse mobile on a local build: performance 73–75 → 95, LCP 5.2 s → 2.6 s (see [TESTING_AND_PERFORMANCE](TESTING_AND_PERFORMANCE.md#lighthouse-mobile--the-pagespeed-insights-view)).
- Chat avatar: `vimi/pfp.png` (589 kB) → `vimi/pfp-96.webp` (1.9 kB), shown at 36 px (`data/site.js`). The old PNG is no longer referenced.
- Stage photos: see Mobile. Measured results are in [TESTING_AND_PERFORMANCE](TESTING_AND_PERFORMANCE.md).
- Observed in the working tree and **not made by this pass:** the `index.html` script that preloaded the 704 kB logo SVG on every home visit was removed (the hero no longer renders that lockup). It is the largest single saving in the measurements.

### Contact page and social links

- **GDG GitHub link removed** (the chapter has no GitHub): `site.social.github`, the footer/Contact/closed-applications buttons that read it, the chatbot FAQ entry that said "Yes — github.com/gdgvimeet" (now says there is none and points to Instagram/LinkedIn), and its synced-fact check in `backend/scripts/check-faq.js`. Individual team members' own GitHub links are unaffected.
- **Map and contact form load automatically** (`components/ui/EmbedFrame.jsx` replaces the click-to-load component, now deleted): native lazy loading starts them as the visitor nears them, a placeholder with an "open in a new tab" link covers loading/blocked cases, the form gets a proper height and fallback link, and the map gets a "Get directions" link. Trade-off: Google now receives requests (and may set cookies) when the Contact page is opened, not only on a click.

### Live updates for team and faculty content

Pages open in another window no longer need a manual refresh after an admin saves a change: `lib/liveContent.js` (BroadcastChannel signal), `hooks/useLiveRefetch.js`, and the wiring in `services/adminTeams.js`, `services/adminFaculty.js`, `sections/Team.jsx` and `sections/home/TeamPreview.jsx`. Verified with two browser windows on a production build (API mocked): the signal updates the open page with one extra fetch and no reload, a tab regaining focus refetches, an unrelated topic does not.

### Documentation

New: `docs/README.md`, `ARCHITECTURE.md`, `PAGES_AND_ROUTES.md`, `DESIGN_SYSTEM.md`, `ASSETS.md`, `RESPONSIVE_DESIGN.md`, `API_AND_INTEGRATIONS.md`, `DEVELOPMENT_SETUP.md`, `TESTING_AND_PERFORMANCE.md`, `CHANGELOG.md`. The older stage notes under `docs/redesign/` are kept as history.
