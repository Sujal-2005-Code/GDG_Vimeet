# GDG ViMEET — project documentation

The website for **GDG On Campus Vishwaniketan (ViMEET)**: the Google Developer Groups on Campus chapter at Vishwaniketan's Institute of Management, Entrepreneurship and Engineering Technology. Live at <https://gdg-vimeet.vercel.app>.

This folder explains the project as it is **today** (branch `main`). Everything here was checked against the code; where something could not be verified it is marked **Unknown / needs confirmation**.

## What the site does

| Area | What it is |
|---|---|
| Public site | Home (scroll story), Events (+ per-event galleries), Team, Contact, Recruitment form |
| Recruitment pipeline | One form → validated, stored in MongoDB, confirmation email, Excel export for the committee |
| Admin dashboard | Password-protected: applications, user queries, core-team and faculty management |
| Questions | A chat assistant answers from a curated FAQ; when it cannot, visitors can send a question to the team (the "query" flow — see [PAGES_AND_ROUTES](PAGES_AND_ROUTES.md#questions-the-query-flow)) |

## Stack

React 19 · Vite 6 · Tailwind CSS 4 · React Router 6 · GSAP + ScrollTrigger (frontend, `frontend/`) — Express 5 · Mongoose/MongoDB (backend, `backend/`) — Vercel (frontend + `/api` rewrite) · Railway (backend). One npm-workspaces monorepo with one lockfile at the root.

## Repository map

```
frontend/            React app (Vite)
  src/sections/        route-level pages (+ home/ sections, admin/ pages)
  src/story/           the home-page scroll-story engine and its visual
  src/components/      ui/, layout/, events/, chat/
  src/data/            all site content (events, story copy, team fallback, recruitment, site config)
  src/services/        the only code that calls the backend
  public/              static assets (events photos, fonts, logo, chat avatar)
backend/             Express API (routes/, models/, middleware/, services/llm/, content/faq.json)
docs/                this documentation (+ redesign/ history and screenshots/)
.github/workflows/   CI (lint, build, FAQ check, backend tests)
```

## Documents

| File | Read it for |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | How the frontend is put together; entry points, layout, styling, animation, assets |
| [PAGES_AND_ROUTES.md](PAGES_AND_ROUTES.md) | Every route: purpose, components, data, mobile behaviour |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Colours, type, spacing, breakpoints, components, motion, accessibility |
| [ASSETS.md](ASSETS.md) | Where images live, how they are served, how to add photos |
| [RESPONSIVE_DESIGN.md](RESPONSIVE_DESIGN.md) | Viewport rules, the phone vs desktop story, how to test |
| [API_AND_INTEGRATIONS.md](API_AND_INTEGRATIONS.md) | Backend endpoints, auth, env-var names, third-party services |
| [DEVELOPMENT_SETUP.md](DEVELOPMENT_SETUP.md) | Install, run, build, lint, test, troubleshooting |
| [TESTING_AND_PERFORMANCE.md](TESTING_AND_PERFORMANCE.md) | What was tested, measured results, open issues |
| [CHANGELOG.md](CHANGELOG.md) | What changed in the content / density / mobile / documentation pass |
| [CONSOLE_DIAGNOSTICS.md](CONSOLE_DIAGNOSTICS.md) | What the red/yellow DevTools messages mean and which ones are ours |
| [redesign/](redesign/) | Historical notes from the original redesign stages (some superseded — each says so) |

The repository-root [`README.md`](../README.md) is the short public overview; these documents go deeper.
