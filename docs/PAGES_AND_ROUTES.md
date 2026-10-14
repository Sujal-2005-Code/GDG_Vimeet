# Pages and routes

Source of truth: the router table in [`frontend/src/main.jsx`](../frontend/src/main.jsx). Every page is a lazy-loaded chunk. All public routes render inside `RootLayout` (nav, footer, chat); `/admin/*` routes use their own shell.

| Path | Page | File |
|---|---|---|
| `/` | Home | `src/App.jsx` |
| `/team` | Team | `src/sections/Team.jsx` |
| `/contact` | Contact | `src/sections/Contact.jsx` |
| `/events` | Events list | `src/sections/Events.jsx` |
| `/events/:slug` | Event detail + gallery | `src/sections/EventDetail.jsx` |
| `/join`, `/recruitment` | Recruitment form (same component) | `src/sections/Recruitment.jsx` |
| `/admin` | Admin sign-in | `src/sections/admin/AdminLogin.jsx` |
| `/admin/dashboard` | Recruitment overview | `src/sections/admin/AdminDashboard.jsx` |
| `/admin/applications` | Applications table | `src/sections/ApplicationsAdmin.jsx` |
| `/admin/queries` | Question inbox | `src/sections/admin/QueriesAdmin.jsx` |
| `/admin/team` | Core-team management | `src/sections/admin/TeamAdmin.jsx` |
| `/admin/faculty` | Faculty management | `src/sections/admin/FacultyAdmin.jsx` |
| `*` | Not found | `src/sections/NotFound.jsx` |

There is **no public `/query` route** — see [Questions](#questions-the-query-flow).

---

## `/` Home

**Purpose.** Introduce the chapter to a first-time visitor, then show the proof (Study Jams) and the way in.

**Structure (top to bottom).** Hero → scroll story (Who we are · Google Cloud · Cloud Study Jams · three numbers · what participants earned · event photos) → Events preview → Moments (photo grid + lightbox) → About (Learn · Build · Grow) → Find your place → The people behind it → Final call to action.

**Main components.** `Hero`, `ScrollStory`, `story/*` (engine and stage), `sections/home/*` (`EventsPreview`, `Moments`, `About`, `FindYourPlace`, `TeamPreview`, `FinalCTA`).

**Interactions.** Scroll-driven story on desktop/tablet; photo cards and the Moments tiles open a lightbox; "See upcoming events" and "See all events" link to `/events`; the footer and nav are shared.

**Data.** `data/story.js` (story words and figures), `data/events.js` (events, photos and alt text), `data/site.js` (hero text, social links), `data/recruitment.js` (CTA state), and the **API** for "The people behind it" (`GET /api/teams`, members with `showOnHomepage`).

**Mobile (<768px).** Hero is text-only; the story is stacked blocks (no pinning, no stage); the three numbers sit in one block; photos are inline; the chat button stays bottom-right. See [RESPONSIVE_DESIGN](RESPONSIVE_DESIGN.md).

**Related files.** `src/sections/ScrollStory.jsx`, `src/story/`, `src/sections/home/`, `src/animations/`.

## `/events` and `/events/:slug`

- **Events list.** Upcoming card(s) first, then past events filterable by category (All · Study Jams · Workshops · Hackathons · Community). Data: `data/events.js`. Filter chips scroll horizontally on narrow screens.
- **Event detail.** Hero cover, description, meta (date, venue, audience), stats and credits when present, and a photo gallery whose tiles open `Lightbox`. An unknown slug renders `NotFound`.
- **Adding an event:** see [ASSETS](ASSETS.md#adding-an-events-photos) and the header comment of `data/events.js`.

## `/team`

Recruitment teams (five), faculty guidance and the core-team groups. **Team and faculty are loaded from the API** (`getPublicTeams`, `getPublicFaculty`) so the admin dashboard controls them. Each person shows an avatar (or photo), role and labelled social links. Data dependency: backend must be reachable; failures are logged and an empty state is shown. The exception is the bottom section, **Previous tenure teams**: it shows the previous-tenure teams the admin panel holds (any group that is not one of the five official team names and not tagged with the chapter year) and, when there are none, the 2025-26 roster stored in `data/team.js` (`previousTenures`), so it is never empty and works while the API is down. To add an older year, append a `{ year, groups }` entry to `previousTenures`. **Live updates:** the page (and the home page's "The people behind it") refetches silently when an admin saves a team or faculty change in another tab of the same browser (`lib/liveContent.js`, a `BroadcastChannel` signal sent by `services/adminTeams.js` / `adminFaculty.js`) and whenever the tab is brought back to the front (`hooks/useLiveRefetch.js`). There is no polling. Other visitors always get fresh data when a page loads.

## `/contact`

Email, the chapter's social links (Instagram and LinkedIn — the chapter has no GitHub), reasons to get in touch, the campus address with a **Google Map** and a "Get directions" link, and the **Google contact form**. Both embeds are `EmbedFrame`s that load automatically as the visitor scrolls near them; while loading (or if blocked by a privacy extension) a placeholder holds the space with a plain "open in a new tab" link. The form URL is `site.contactFormUrl` and the map is `site.institute.mapEmbedUrl` in `data/site.js`.

## `/join` (`/recruitment`)

The recruitment form. State is driven by `site.recruitmentOpen` (`data/site.js`) via `getRecruitmentCta()`: when closed the page shows the notice and links instead of the form. When open: client-side validation, submit via `services/db.js` → `POST /api/applications`, a success state with the application ID and confetti. **To reopen applications flip both `site.recruitmentOpen` and `REGISTRATIONS_OPEN` in `backend/server.js`.** A "View the applicant dashboard" link at the bottom is for core members.

## Questions (the "query" flow)

There is no standalone `/query` page. Questions reach the team through the **chat widget** (present on every public page):

1. `ChatWidget` fetches `GET /api/chat/suggestions` on first open. If the assistant is disabled/unconfigured (`enabled: false`) it shows **`QueryFallback`** (`components/chat/QueryFallback.jsx`): a one-box "Have a question?" form → `POST /api/queries` with `source: "chat-unavailable"`.
2. When the assistant is on but cannot answer (`noMatch`) or the visitor marks an answer unhelpful, `ChatMessage.jsx` shows an inline "send to team" box → the same endpoint with `source: "chat-no-answer"` / `"faq-feedback"`.
3. Admins read them at **`/admin/queries`** (status: new → reviewing → resolved / dismissed; delete).

Rules enforced by the API (`backend/utils/validateQuery.js`): 3–1000 characters; at most **5 questions per network per 10 minutes** (`queryRateLimit`). The UI mirrors the minimum length, shows the server's own message on failure (including the rate-limit message), and on phones the panel is full-screen with a focus trap.

## Admin

All `/admin/*` pages except sign-in are wrapped in `AdminGate`, which asks `GET /api/admin/me` on every mount and renders nothing until the backend answers (a 401 here is expected when signed out). Every admin API route is also enforced server-side. A faint "Admin" link in the footer leads to `/admin`.

| Page | What it does |
|---|---|
| Dashboard | Total applicants, a count per status, and the latest applications |
| Applications | Search, filter, re-status, export (Excel), delete |
| User Queries | The question inbox described above |
| Core Team | Add/edit/delete members: team name, name, role/post, sort order, LinkedIn / Instagram / GitHub / email / portfolio links, and the **show-on-homepage checkbox** that puts a member in "The people behind it" |
| Faculty | Add/edit/delete faculty shown on `/team` |

## Not found

`*` → friendly 404 with a link home. `sitemap.xml` and `robots.txt` are static files in `frontend/public/`.
