# API and integrations

The backend is an Express 5 app (`backend/server.js`) with Mongoose models. In production the browser reaches it **only** through the Vercel rewrite `/api/* → https://gdg-vimeet-backend-production.up.railway.app/api/*` (`vercel.json`, `frontend/vercel.json`). The frontend uses relative `/api/...` paths (`VITE_API_BASE_URL` can override them). `GET /api/health` lists the routes of the running build.

## Endpoints

### Public

| Method & path | Purpose | Notes |
|---|---|---|
| `GET /api/health` | Status + start time + route list | Quick check that a deploy is current |
| `POST /api/applications` | Submit a recruitment application | Rate-limited (5 / 10 min per network). Returns an error while `REGISTRATIONS_OPEN` is `false` in `server.js`. Fields are whitelisted by `utils/validateApplication.js` |
| `POST /api/chat` | Ask the FAQ assistant | Body: `{ messages: [{ role, content }] }`. Rate-limited (10 / 5 min). `503` when `CHAT_ENABLED=false` or no provider; response `{ reply, sources, provider, noMatch }` |
| `GET /api/chat/suggestions` | Starter questions + whether the assistant is enabled | `{ enabled, suggestions }`; no model call |
| `POST /api/queries` | Send a question to the team | Body `{ question, source }`; `source` ∈ `manual`, `chat-unavailable`, `chat-no-answer`, `faq-feedback`. Question 3–1000 characters. Rate-limited (**5 / 10 min per network**). `201 { success, message }`; `400 { error }` on validation; `429` message from the limiter; `500 { error }` |
| `GET /api/teams` | Core team grouped by `teamName` | Each member: `name, role, image, description, skills, socials, showOnHomepage` |
| `GET /api/faculty` | Faculty list | Sorted by `orderIndex` |

### Admin (all behind `requireAdmin`)

| Method & path | Purpose |
|---|---|
| `POST /api/admin/login` | Sign in (rate-limited per IP). Sets the session cookie |
| `POST /api/admin/logout` | Clears the cookie |
| `GET /api/admin/me` | `200` if signed in, `401` otherwise — the frontend's only notion of "is an admin" |
| `GET /api/applications`, `PUT /api/applications/:id`, `DELETE /api/applications/:id`, `DELETE /api/applications` (needs `confirm`), `POST /api/applications/export` | Review, re-status, delete, export (Excel) applications |
| `GET /api/admin/queries`, `PATCH /api/admin/queries/:id`, `DELETE /api/admin/queries/:id` | Question inbox: status `new → reviewing → resolved / dismissed` |
| `GET, POST /api/admin/teams`, `PUT, DELETE /api/admin/teams/:id` | Core-team members (`teamName, name, role, orderIndex, socials, showOnHomepage, …`) |
| `GET, POST /api/admin/faculty`, `PUT, DELETE /api/admin/faculty/:id` | Faculty members |

Models: `Application`, `Query`, `TeamMember`, `FacultyMember` (`backend/models/`). Request/response bodies beyond what is listed are in the route files; **validation rules for applications live in `backend/utils/validateApplication.js`**.

## Admin authentication

- Credentials are environment variables: a username and a **bcrypt hash** (`node backend/scripts/hash-password.js "your-password"` prints one).
- A successful login sets a JWT (12 h) in an **httpOnly** cookie `gdg_admin_session` (`Secure; SameSite=None` in production, `Lax` locally). JavaScript cannot read it.
- The frontend has no client-side admin state. `AdminGate` calls `GET /api/admin/me` on every mount; `requireAdmin` enforces every admin route on the server.
- **Why the `/api` rewrite exists:** with the frontend on `*.vercel.app` and the API on `*.railway.app` the cookie would be cross-site and browsers drop it. Routing through the Vercel origin makes it first-party.
- A `401` on `/api/admin/me` in the browser console is **expected when signed out**; it is not a bug.

## Error handling

Frontend services (`frontend/src/services/*`) turn failures into `Error` objects with a visitor-readable message (`submitQuery` distinguishes "could not reach the server" from the API's own `error` string, including the rate-limit text). The question form shows that message; `AdminGate` treats `401` as signed-out.

## Environment variables (names only — see `backend/.env.example`)

| Name | Purpose |
|---|---|
| `MONGODB_URI` | Database connection |
| `PORT` | Backend port (default 3000) |
| `CORS_ORIGIN` | Exact deployed frontend origin(s). Required in production for the admin cookie; its presence also switches cookie flags to production mode |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `JWT_SECRET` | Admin login |
| `BREVO_API_KEY`, `EMAIL_USER` | Applicant confirmation emails (skipped quietly if unset) |
| `LLM_PROVIDER`, `ANTHROPIC_API_KEY`, `CHAT_MODEL` | Assistant via Claude (a Claude subscription does **not** include API access — this is a separate API key) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Assistant fallback via Gemini |
| `CHAT_ENABLED` | `false` switches the assistant off instantly (clients then see the question form) |
| `VITE_API_BASE_URL` | Frontend only; optional override of the relative `/api` base |

No secret values belong in this repository or its docs.

## External integrations

| Service | Used for | Where |
|---|---|---|
| Vercel | Hosting the frontend; `/api` rewrite | `vercel.json` |
| Railway | Hosting the backend | URL in `vercel.json` |
| MongoDB Atlas | Database | `MONGODB_URI` |
| Brevo (HTTP API) | Confirmation emails | `backend/utils/email.js` |
| Anthropic Claude / Google Gemini | FAQ assistant behind one interface with automatic failover | `backend/services/llm/` |
| Google Forms / Maps | Embedded on `/contact` and **loaded automatically** as the visitor nears them (`EmbedFrame`, native `loading="lazy"`); a placeholder with an "open in a new tab" link shows while loading or if blocked. Loading them contacts Google and may set its cookies | `site.institute.mapEmbedUrl`, `site.contactFormUrl`, `Contact.jsx`, `components/ui/EmbedFrame.jsx` |
| WhatsApp | Group invite included in confirmation emails | `backend/utils/whatsapp.js` |

CI (`.github/workflows/ci.yml`) runs `check:faq`, backend tests, frontend lint and build on every push to `main` and every PR.

## Unknown / needs confirmation

- Current production values of any environment variable (not in the repository, by design).
- Whether `backend/scripts/seed-teams.js` and `backend/seedFaculty.js` have been run against production — they seed the older static roster.
