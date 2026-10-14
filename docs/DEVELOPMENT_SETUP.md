# Development setup

## Prerequisites

- **Node.js 22** (what CI uses) and npm. The repo is an npm-workspaces monorepo (`frontend`, `backend`) with **one lockfile at the root**.
- A MongoDB database (Atlas free tier is enough) for anything that touches data: applications, queries, team, faculty, admin login. The public pages render without it, but the team/faculty sections and the question form need the API.

## Install

```bash
git clone <repo-url> && cd GDG_Vimeet
npm ci            # installs both workspaces from the root lockfile
```

## Configure the backend

```bash
cp backend/.env.example backend/.env
```

Fill in at least `MONGODB_URI`. For the admin area also generate a password hash and set the three admin variables:

```bash
node backend/scripts/hash-password.js "your-chosen-password"
# paste the output into ADMIN_USERNAME / ADMIN_PASSWORD_HASH / JWT_SECRET in backend/.env
```

All variable names are described in [API_AND_INTEGRATIONS](API_AND_INTEGRATIONS.md#environment-variables-names-only--see-backendenvexample). Never commit `.env`. Without LLM keys (or with `CHAT_ENABLED=false`) the chat shows the "Have a question?" form instead of the assistant — useful for testing that flow.

## Run

```bash
npm run start:backend     # API on http://localhost:3000
npm run dev:frontend      # app on http://localhost:5173 (proxies /api to :3000)
```

Add `?story=debug` to the home URL to see the motion tier, active chapter and progress.

## Build, preview, lint, test

```bash
npm run build --workspace=frontend                 # production build → frontend/dist
npm run preview --workspace=frontend               # serve the build locally (default :4173)
npm run lint --workspace=frontend                  # ESLint
npm test --workspace=backend                       # node:test suite (no database needed)
npm run check:faq --workspace=backend              # validates backend/content/faq.json and the facts it duplicates
```

These are exactly what CI (`.github/workflows/ci.yml`) runs on every push to `main` and every PR. There is no frontend unit-test runner; frontend verification is lint, build and the manual/automated responsive checks in [TESTING_AND_PERFORMANCE](TESTING_AND_PERFORMANCE.md).

## Useful scripts (run from `frontend/`)

```bash
node scripts/make-image-variants.mjs     # write the -480/-960 copies after adding event photos
node scripts/find-unused-assets.mjs      # candidates for removal (see ASSETS.md for its false positives)
```

`backend/scripts/hash-password.js` makes an admin password hash. `backend/scripts/seed-teams.js` and `backend/seedFaculty.js` seed the **older static team/faculty roster** into MongoDB — they write to whichever database `MONGODB_URI` points at, so check it first.

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `401` on `/api/admin/me` in the console | Expected when signed out. After signing in it should be `200` |
| Admin login "works" then every page returns 401 (deployed) | `CORS_ORIGIN` not set to the exact frontend origin, or the request bypassed the Vercel `/api` rewrite (cookie became cross-site) |
| Team / faculty sections empty | Backend not running, or the collections are empty — add members in `/admin/team` and `/admin/faculty`. (**Previous tenure teams** still shows the stored 2025-26 roster from `data/team.js`.) |
| "Failed to load resource" for `/api/...` locally | Backend not started on port 3000 (the Vite proxy target) |
| Chat shows only a question box | The assistant is disabled or unconfigured by design (see above) |
| Port 5173 busy | Vite picks the next port; use the URL it prints |
| Console "Could not establish connection. Receiving end does not exist" | A browser **extension**, not the app — try an Incognito window |
| `npm ci` fails with workspace errors | Run it at the repository root, not inside `frontend/` or `backend/` |
| Git warns "LF will be replaced by CRLF" | Windows line-ending normalisation; harmless |
