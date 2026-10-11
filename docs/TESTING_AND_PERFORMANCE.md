# Testing and performance

Results of the content / density / mobile pass, measured on **2026-10-11** against `main` @ `2c6574c` plus the uncommitted working-tree changes described in [CHANGELOG](CHANGELOG.md). Only checks that were actually run are listed.

## Automated checks (as in CI)

| Check | Command | Result |
|---|---|---|
| Frontend lint | `npm run lint --workspace=frontend` | passes, no warnings |
| Production build | `npm run build --workspace=frontend` (built to a scratch folder) | passes (~6.5 s); main bundle 102.8 kB gzip, GSAP chunk 46.3 kB gzip, home chunk 8.2 kB gzip |
| Backend tests | `npm test --workspace=backend` | **96 / 96 pass** |
| FAQ dataset | `npm run check:faq --workspace=backend` | 200 entries, 13 synced facts, in sync |

There is no frontend unit-test runner in the project; the browser checks below are scripted with `puppeteer-core` against headless Chrome and are **not** part of the repository.

## Responsive checks

Method: production build served with `vite preview`; for each viewport a fresh browser context loads `/`, scrolls the **whole page** in steps of 0.7 × viewport height, and at every step looks for horizontal overflow and for any element whose box leaves the viewport without a clipping ancestor; then counts broken images, layout shift (CLS) and uncaught page errors; below 1024 px it also opens the mobile menu and closes it with Esc.

| Viewport | Tier | Page height | H-overflow | Off-screen elements | Broken images | CLS | Errors | Menu open / Esc |
|---|---|---|---|---|---|---|---|---|
| 320 × 568 | flow | 20.8 vh | none | 0 | 0 | 0.004 | 0 | yes / yes |
| 360 × 740 | flow | 15.5 vh | none | 0 | 0 | 0 | 0 | yes / yes |
| 375 × 667 | flow | 16.9 vh | none | 0 | 0 | 0 | 0 | yes / yes |
| 390 × 844 | flow | 13.4 vh | none | 0 | 0 | 0 | 0 | yes / yes |
| 430 × 932 | flow | 12.0 vh | none | 0 | 0 | 0 | 0 | yes / yes |
| 768 × 1024 | lite | 11.7 vh | none | 0 | 0 | 0.0005 | 0 | yes / yes |
| 1024 × 768 | full | 14.1 vh | none | 0 | 0 | 0.0023 | 0 | (nav bar) |
| 1440 × 900 | full | 12.8 vh | none | 0 | 0 | 0.001 | 0 | (nav bar) |

Also reviewed visually (screenshots of consecutive scroll positions, including the hand-off from the story into "Events"): 390 × 844, 820 × 1180, 1280 × 700, 1440 × 900.

**Reduced motion** (`prefers-reduced-motion: reduce`, 1440 × 900): tier `static`; no sticky/pinned layers; every chapter's copy ends fully opaque after scrolling (0 stuck hidden); the four community photos render inline; the page is 10.6 viewports tall.

**End of story → next section (desktop):** frames at −0.55 / −0.2 / 0 / +0.25 / +0.5 / +0.75 / +1.0 / +1.2 viewport heights from the chapter end show the photos and words leaving with the page while "Events" rises behind them — no empty screen.

## Question form (`QueryFallback`)

Run against the dev server at 390 px with the API mocked (backend not running): form shown when the assistant is unavailable; Submit **disabled at 2 characters, enabled at 3+**; counter shows `n/500`; a mocked `429` shows the server's own rate-limit sentence in an `role="alert"` and sets `aria-invalid`; a mocked `201` shows "Question sent"; **"Send another question" returns focus to the text box**; no horizontal overflow. Not tested here: the real API, the assistant path with live LLM keys, a real on-screen keyboard.

## Accessibility checks performed

- Keyboard: mobile menu closes on Esc and traps focus; the question form is reachable and operable by keyboard; "Send another question" restores focus.
- Reduced motion: verified as above.
- Images: story photo cards are decorative with a visible caption; the inline phone/static community photos carry their alt text.
- Text colours use the documented AA pairs. **Not run:** an automated audit (axe/Lighthouse accessibility) or a screen-reader pass.

## Performance

Method: `vite build` to a scratch folder, served with `vite preview`; headless Chrome with a phone profile (390 × 844, DPR 2, touch), **4× CPU slowdown**, network 1.6 Mbps down / 150 ms latency, **fresh browser context per run (cold cache)**, 3 runs, medians. After `load` it waits 3.5 s (the "at load" numbers), then scrolls the whole page and records total bytes. This is a throttled lab measurement in headless Chrome, **not Lighthouse and not field data**; runs vary by roughly ±100–300 ms.

Three builds were compared so the effect of this pass can be separated from an unrelated fix:

- **A — baseline:** `main` as found (the home page preloaded a 720 kB logo SVG it never displayed).
- **B — baseline minus the preload:** A with only that preload script removed. The preload was removed in the working tree by someone else's change to `frontend/index.html`, not by this pass.
- **C — current:** this pass (and B's preload removal).

| Metric (phone, median of 3) | A | B | C |
|---|---|---|---|
| First contentful paint | 2264 ms | 1728 ms | 1732 ms |
| Largest contentful paint | 3212 ms | 2284 ms | 2244 ms |
| CLS | 0.0015 | 0.0015 | 0.0015 |
| Transferred at load | 803 kB (images 530) | 285 kB (images 13) | 342 kB (images 68) |
| Transferred after scrolling the **whole** page | not captured | 1007 kB (images 734) | **640 kB (images 365)** |
| Long-task time while scrolling | 192 ms | 269 ms | **125 ms** |
| Home page height | 13.8 vh | 13.8 vh | 13.4 vh |
| JS transferred at load | 171 kB | 171 kB | 172 kB |

How to read it:

- **A → B** (the preload removal, not this pass) is where the first-paint and LCP gains and ~500 kB of load-time transfer came from.
- **B → C is this pass.** LCP and FCP are unchanged within noise. At load C transfers **+57 kB** most likely because Chrome's lazy-image margin fetches the first story photo early on a slow connection (not isolated further). Over a full scroll C transfers **367 kB less (−36 %)** and **half the image bytes**, because phones no longer download the hidden stage's three full-size photos, and the chat avatar fell from 589 kB to 1.9 kB (fetched when the chat opens; not part of these numbers). Main-thread long-task time while scrolling roughly halved because phones no longer run a scroll-linked timeline.
- The home chunk grew by ~1.4 kB gzip (story copy and the flowing layout).

Not measured: desktop timings, a real device, and the Vercel production deployment.

## Lighthouse (mobile) — the PageSpeed Insights view

The live report (<https://pagespeed.web.dev/>, mobile) could not be fetched directly, so Lighthouse 12.8 was run locally with the same mobile profile (simulated slow-4G, 4× CPU) against the live site and against three local production builds. The local "deployed" build reproduces the live numbers, which validates the setup.

**Live site (`gdg-vimeet.vercel.app`, 2026-10-11):** performance **75**, accessibility 96, best practices 100, SEO 100. LCP **5.0 s** (the hero heading `h1`): 13 % server response, **87 % render delay**; TBT 240 ms; CLS 0.001. Flagged: render delay from JavaScript before the hero can render, unused JS (46 kB of the main bundle), the 704 kB logo preload, an unsized and oversized logo image (`gdg-symbol.png`, 320 px shown at 60 px), and one colour-contrast failure (below).

Local builds, mobile, performance category, two runs each:

| Build | Perf score | FCP | LCP | TBT | Speed Index | Bytes | JS execution |
|---|---|---|---|---|---|---|---|
| A — as deployed | 73 / 75 | 1.97 s | 5.2 – 5.3 s | 214 – 287 ms | 2.3 s | 803 kB | 0.80 – 0.83 s |
| B — this pass, engine loaded eagerly | 90 / 92 | 2.0 – 2.1 s | 2.96 – 3.14 s | 131 – 148 ms | 2.1 s | 361 kB | 0.66 s |
| C — B + story engine loaded on demand | **95 / 95** | **1.75 – 1.85 s** | **2.55 – 2.61 s** | **109 – 122 ms** | 2.1 s | 359 kB | **0.60 s** |

- **A → B:** the removal of the unused 720 kB logo preload (made in the working tree by someone else) and this pass's phone layout.
- **B → C:** `story/StoryRoot.jsx` now loads `story/engine.js` (and with it GSAP + ScrollTrigger, ~46 kB gzip) with a dynamic `import()` after first paint, only for the tiers that use it. The home chunk dropped from 22.0 kB to 15.7 kB and no longer imports GSAP; phones never request the engine chunk (GSAP arrives later, with the section reveals, once the page is idle).
- Functional re-check of build C: desktop builds the story (stage placed, diamonds animate, chapter lines reveal in scroll order); reduced motion still places the hero mark; phones skip the engine.

Caveats: these are lab runs on one machine against a local server (no CDN, so server response times are not representative); expect ±0.2–0.3 s run to run; the deployed site will only show the improvement after the changes are committed, merged and deployed. Re-run PageSpeed on the live URL after deploying.

**Still flagged by Lighthouse (not changed):**

| Finding | Where | Suggested fix |
|---|---|---|
| Colour contrast **1.54 : 1** (needs 4.5 : 1) on the footer "Admin" link | `components/Footer.jsx` (`opacity-30`) | Drop the `opacity-30`/use `text-ink-2`; the link is deliberately faint, so this is a design decision |
| Unsized, oversized logo (`gdg-symbol.png` 320 px shown at 60 px; ~11 kB saving) | `components/ui/Wordmark.jsx` | Add `width="320" height="320"` and ship a ~120 px copy |
| Render-blocking stylesheet (11 kB gzip) | `index-*.css` | Normal for one global stylesheet; leave |
| 46 kB unused JS in the main bundle | `index-*.js` (React, router) | Not practical to trim further without code-splitting the router shell |

## Remaining issues and recommended next steps

1. **"Tier 1 · 3 years strong" is still unexplained.** Nothing in the repository defines it, so the copy does not either. Provide the exact wording (what "Tier 1" refers to, and the years) and add it to `storyCopy.tier1` in `data/story.js`.
2. **Reduced-motion desktop layout** leaves the right half of each chapter empty (the stage is not shown). Phones and desktops with motion are balanced.
3. **Portrait tablets (768–1023 px)** use the pinned story; tall frames have more white space than on a laptop (see [RESPONSIVE_DESIGN](RESPONSIVE_DESIGN.md#known-limitations)).
4. Delete the obsolete assets listed in [ASSETS](ASSETS.md#obsolete--candidates-for-removal-verify-before-deleting) (≈ 1.3 MB) once confirmed.
5. Add an automated accessibility audit and a browser-test job to CI.
6. Event dates are `null` for several events and no `og:image` exists (see ASSETS).
