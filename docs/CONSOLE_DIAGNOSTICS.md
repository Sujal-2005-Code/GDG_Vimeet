# Console diagnostics

What the red/yellow messages in DevTools on `gdg-vimeet.vercel.app` mean, which ones are ours, and which are not. Last audited 2026-10-11 against `main` @ `2c6574c`.

Not every red line is a site bug. The messages fall into five groups:

| # | Message | Origin | Site bug? | Status |
|---|---|---|---|---|
| 1 | `The resource …/gdg-vishwaniketan-logo-1192x394.svg was preloaded … but not used` | **Application** (`frontend/index.html`) | Yes (wasted 720 KB request) | **Fixed** |
| 2 | `Failed to load resource: … 401` on `/api/admin/me` | Backend, **expected** | No | Intended; see [below](#why-401s-still-appear-in-devtools) |
| 3 | `Failed to load resource: … 401/403` on `/api/admin/teams` or `/faculty` after the session lapsed | Backend, **expected** | No | Browser line stays; the app-level `console.error` + misleading message are **fixed** |
| 4 | `Unchecked runtime.lastError: Could not establish connection. Receiving end does not exist` (+ `Uncaught (in promise)`), sources `admin/team:1`, `admin/faculty:1` | **Browser extension** | No | Not ours; nothing to change |
| 5 | `[DonationPopup] … An error occurred in GfApp` from `csspeeper-inspector-tools.*.js` | **Browser extension** (CSS Peeper) | No | Not ours; nothing to change |

## 1. Unused preload of the logo SVG

- **Cause.** `frontend/index.html` injected `<link rel="preload" as="image" href="/images/gdg-vishwaniketan-logo-1192x394.svg" fetchpriority="high">` on `/`. That image was only ever rendered by `Hero.jsx` via `site.brand.lockup`, and commit `124d5d5` set `lockup: null` in `frontend/src/data/site.js`, so nothing on any route requests it. The preload was an orphan: it downloaded the full 720 KB file at high priority on every home-page visit and Chrome warned a few seconds after `load`. Each full load of `/` emits one warning.
- **Verified before changing.** Repo-wide search: the only references to the file were the preload and comments. `Hero.jsx` renders the lockup only inside `{lockup && …}`. No other route uses it.
- **Fix.** Removed the preload script from `frontend/index.html`. The logo file itself, `site.brand.lockup`, `Hero.jsx` and the real logo (`gdg-symbol.png`, used by the header) are untouched. The Inter font preload stays: it is used and does not warn.
- **If a Hero lockup comes back.** Add a preload only if it is above the fold on `/`, and make its `href` exactly the `<img src>` (a mismatch also triggers the warning). The SVG is 720 KB; outline its text / optimise it first (see `docs/redesign/stage-2-notes.md`).

## 2. `401` on `GET /api/admin/me`

This is the app working correctly.

- **Flow.** `AdminGate` → `useAdminSession` (`frontend/src/hooks/useAdminSession.js`) → `adminMe` (`frontend/src/services/adminAuth.js`) → `GET /api/admin/me` → `requireAdmin` (`backend/middleware/adminAuth.js`). The session is an httpOnly JWT cookie, so JavaScript cannot see it; asking the backend is the only way to know. No cookie, an expired token, or a token signed with another secret → `401`; a validly signed non-admin token → `403`; a valid admin → `200 { authenticated: true, username }`.
- **Frontend handling.** `adminMe` maps any non-OK response or network error to `{ authenticated: false }` (fails closed) and logs nothing. `AdminGate` shows a spinner while the check is pending, redirects to `/admin` when unauthenticated, and renders admin UI and data components only after a `200`. A `401` is never treated as success. No frontend flag is trusted, and no admin data endpoint is requested while logged out (verified, see below).
- **Why two requests appear on a logged-out visit to a protected route.** `AdminGate` probes (401) and redirects to `/admin`; `AdminLogin` mounts and probes again (401) to skip the form for an already-signed-in admin. That is one request per component, not a StrictMode artefact (production builds have no double effects; dev builds add more). It is left as is on purpose:
  - Collapsing it means handing a verdict across the redirect (router state or shared context). Only a *definitive* 401/403 could be handed over safely: today the second probe also gives a flaky backend (Railway cold start, 5xx, dropped request) a free retry, and a valid admin would otherwise land on the login form.
  - The cost is one tiny extra GET on logged-out visits. Not worth changing working auth code just to remove a duplicate DevTools line.
  - If you want it later: `AdminGate` redirects with `state={{ at: Date.now() }}` only when `adminMe` saw 401/403, and `AdminLogin` skips its first probe when that timestamp is a few seconds old. Never hand over an *authenticated* verdict.
- **Also worth knowing.** Admin pages verify the session once per page load: moving between admin pages in the SPA does not re-probe (`/me` x0), which is why a session that lapses mid-use shows up as a `401` on the next data request (section 3).

### Why 401s still appear in DevTools

Chrome prints every non-2xx response to the console as `Failed to load resource`, from the network layer, before and regardless of any JavaScript. Application code cannot suppress it, and `try/catch` or a `fetch` wrapper changes nothing. The only ways to remove the line are not making the request (impossible with an httpOnly cookie) or answering `200`. As a developer you can also tick *Hide network* in the Console settings so these lines stop cluttering your own DevTools.

The alternative (`/me` returning `200 { authenticated: false }` when there is no valid session) was considered and **not** done: it changes a documented, tested API contract and needs a separate backend deploy, for a cosmetic DevTools line. The frontend already reads `result.authenticated`, so it would work with either backend if you ever choose it. `backend/routes/admin.test.js` pins the current contract.

## 3. Session lapses while an admin is on a page (Team / Faculty)

- **Before.** `TeamAdmin` / `FacultyAdmin` called `console.error(err)` for every load failure, including an expected `401` after the 12 h token expired, and showed "Could not load …" plus the empty state. Unlike `QueriesAdmin` and `ApplicationsAdmin`, they could not tell an expired session from a real failure (the services threw errors without a status).
- **Fix.** `getAdminTeams` / `getAdminFaculty` now attach `error.status`, as `adminQueries.js` and `db.js` already do. On `401`/`403` the pages show *"Your admin session has expired. Please sign in again."* and do not log an application error. Any other failure (for example a `500`) still goes through `console.error` with the generic message. Mutation handlers are unchanged.
- **Files.** `frontend/src/services/adminTeams.js`, `frontend/src/services/adminFaculty.js`, `frontend/src/sections/admin/TeamAdmin.jsx`, `frontend/src/sections/admin/FacultyAdmin.jsx`.

## 4–5. Extension messages

`runtime.lastError … Receiving end does not exist` is raised by extension messaging code (a content script or service worker talking to a page that has no listener), and Chrome attributes it to the page URL at line 1 (`admin/team:1`), not to a file in our bundle. `DonationPopup` / `GfApp` come from `csspeeper-inspector-tools.*.js`, which is the CSS Peeper extension's own bundle.

- **Searched** the whole repo (excluding `node_modules`) and the built `frontend/dist` (JS, CSS, HTML) for `runtime.lastError`, `chrome.runtime`, `browser.runtime`, `DonationPopup`, `GfApp`, `csspeeper`, `CSS Peeper`, `chrome-extension`: **no matches**. `index.html` loads only the app's own module script and one font preload; the built page references no third-party host.
- **Reproduced in a clean profile.** A fresh headless Chrome profile with extensions disabled, driving all the pages below, produced none of these messages, only the app/network messages in the tables here.
- **Not verified here.** I did not reproduce them with the extension installed, so the attribution to CSS Peeper rests on the script filename in the message. To confirm on your machine, open the page in an Incognito window with extensions disabled; the messages should be gone.
- No application code was changed for them.

## Verification

Run locally on 2026-10-11 against a production build (`vite build`) of the working tree, in headless Chrome with a fresh profile (extensions off, isolated cookie jar per scenario). The rig served `frontend/dist` with the `vercel.json` `/api` rewrite pointed at a stub backend that mounts the **real** `backend/routes/admin.js` and `requireAdmin` (data endpoints stubbed behind the real guard, no MongoDB). It records console, exceptions and network traffic over the DevTools protocol. It is a throwaway script, not committed.

| Scenario | Result |
|---|---|
| `/` (waited 7 s after load) | Before: 1 unused-preload warning, 720 KB SVG fetched. After: console clean, no logo request. |
| Logged out → `/admin/dashboard`, `/admin/team`, `/admin/faculty`, `/admin/applications`, `/admin/queries` | Always ends on `/admin`. Only `/me` is called (401 x2 each, see section 2); **no data endpoint is requested**. Unchanged by the fixes. |
| Logged out → `/admin` | 1 x `/me` 401. Login form shown. |
| Sign in through the form | `/me` 401 → `POST /login` 200 → `/me` 200 → dashboard. |
| Signed in → each of the three routes (full load) | `/me` 200 + one data call 200; console clean. |
| Signed in → `/admin` | Bounces to the dashboard (`/me` x2, both 200). |
| SPA navigation between admin pages | No `/me`; one data call; console clean. |
| Logout, then revisit `/admin/dashboard` | `POST /logout` 200; revisit redirects to `/admin`; back button stays on `/admin`. |
| Expired token / token signed with another secret → `/admin/dashboard` | 401, redirected to `/admin`, no admin UI or data. |
| Session expires while on a page, then open Faculty | Before: `console.error` exception + "Could not load faculty members.". After: no exception, "Your admin session has expired. Please sign in again." |
| Same, backend returns `500` on `/admin/team` | Still logs `console.error` and shows "Could not load team members.". |
| Valid but non-admin token (`403`) on `/admin/team` | Session-expired message, no `console.error`. |

Automated: `npm run lint --workspace=frontend` clean; `npm run build --workspace=frontend` succeeds; `npm test --workspace=backend` passes, including 7 new tests in `backend/routes/admin.test.js` (`/me`: no cookie, expired, wrong-secret → 401; non-admin → 403; valid → 200; failed login sets no cookie; login → `/me` → logout round trip with an httpOnly cookie). The frontend has no test runner, so the browser scenarios above are the frontend verification.

Production: two read-only GETs on 2026-10-11 only. The deployed `index.html` still contains the logo preload (the fix is not deployed yet) and an unauthenticated `GET /api/admin/me` returns `401` with `Cache-Control: no-store`. The deployed entry script hash matched the pre-fix local build. **The fixes themselves have not been verified in production.**

### Re-checking by hand

1. Open the deployed site in an Incognito window (extensions off) and DevTools → Console. On `/`, wait ~5 s: there should be no preload warning.
2. Open `/admin/dashboard` logged out: expect one or two `401` lines for `api/admin/me` and a redirect to `/admin`. Nothing else.
3. Sign in, open `/admin/dashboard`, `/admin/team`, `/admin/faculty`: console clean.
4. To see the expiry path, sign in, open Team, then delete the `gdg_admin_session` cookie in DevTools → Application and click Faculty: the session-expired message appears and no red `Error: Failed to fetch …`.

## Outstanding

- Deploy, then repeat the manual check above on production. Not done.
- Confirm in an extension-free browser on your machine that messages 4 and 5 disappear. Not done (not reproducible from here).
- Optional: the second `/me` probe on logged-out redirects (section 2) and the `200 { authenticated: false }` alternative are open choices, not defects.
- Not changed, noticed in passing: `AdminDashboard` shows a generic "Could not load applications" on a lapsed session instead of the session-expired wording `ApplicationsAdmin` / `QueriesAdmin` use (it logs nothing); `adminMe` reports a backend `5xx` the same as "not signed in".
