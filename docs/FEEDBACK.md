# Feedback, replies and questions

Visitors can tell the team what they think at **`/feedback`**: an idea, a problem with the website, a thought on an event. The team can answer them, and show the good ones (with the team's reply) in a "Shared by visitors" section on the same page, next to questions people asked. Everything public is **opt-in and approved by an admin first**.

## How people find it

- **Menu:** a "Feedback" item in the main navigation (desktop and phone).
- **Every public page** has a slim prompt above the footer ("Got an idea, a problem or a question?" with a Give feedback button). It is hidden on `/feedback` itself and on the application page.
- **Event pages** for past events have a "Were you there?" card whose button opens the form with the event already filled in as context (`/feedback?category=event&about=<event title>`).
- **Footer** and the **Contact** page link to it.
- **Vimi** (the chat assistant) knows about it (below), and its panel says "…or share feedback" with a link.

## Where the messages arrive

In the admin area, at **`/admin/feedback`** ("Feedback" in the sidebar, next to User Queries). Sign in at `/admin` as usual.

- A **number badge on the sidebar item** shows how many messages are unread. It is read once when you open the admin area (not polled), so reload to refresh it; it updates by itself as you mark messages read.
- Tabs filter by status (Inbox, New, Replied, Archived) and a drop-down by category (General, Idea, Problem, Event, Other). The tab counts follow the category you picked.
- **Download CSV** saves the messages currently shown (status tab plus category) as a spreadsheet file for Excel or Google Sheets, including whether the sender agreed to public display, whether it is on the website, and the public reply. Text starting with `=`, `+`, `-` or `@` gets a leading apostrophe so a spreadsheet can never run it as a formula.
- **No email is sent** when someone submits. The site never emails the team or the visitor, so this uses none of the Brevo quota that is reserved for admin sign-in codes. Check the inbox regularly (a few times a week, and after you announce the form).
- Messages live in the MongoDB collection `feedbacks`; questions stay in `queries` (the existing User Queries inbox).

## Replying

**By email (private).** If the visitor left an address, the message has a blue **Reply by email** button. It opens **your own mail app** with a new message already addressed, subject "Re: your feedback to GDG ViMEET" and their words quoted. Write your answer and send it from your own account. Then click **Mark replied** so teammates can see it is handled (the site cannot tell whether you sent it). Without an address you cannot reply personally.

**On the website (public).** Click **Public reply…** on a message, type the reply, and **Publish on the website**. The reply appears under the message, labelled "Reply from the GDG ViMEET team" (your admin name is never shown). Saving a reply also marks the message as replied.

## Showing things on the website

Nothing is public by default. A **feedback message** appears on the Feedback page only when **both** are true:

1. the visitor ticked *"The team may show my feedback on this website"* on the form (unticked by default). The admin page says whether they did, and **Publish is disabled when they did not** (the server refuses it too, even if someone tries to bypass the page);
2. an admin pressed **Publish on the website**.

What the public sees: the message, its category and "About" context, **first name and last initial** (or "A visitor" when no name was given), the date, and your reply. **Never** the email, the full name, the status or who replied.

A **question** (from the chat's "send to the team" button or the question box) appears only after an admin opens **Public answer…** in *User Queries*, **rewrites the question without personal details** (the editor starts from the original, which stays private), writes the answer, and publishes. Visitors are told, where they send a question, that answered questions may be shared without their name.

- **Read before publishing.** Visitors sometimes put an email address or phone number inside the message itself. The editor flags that ("May contain personal details") but never blocks you; for feedback you cannot edit the visitor's words, so if it looks personal, leave it unpublished.
- **Taking something down:** **Remove from the website**, or **Delete** (which also erases the email). The public page is cached for about 30 seconds, so a removal can take up to a minute to disappear for everyone.
- Newest-approved items come first, 10 at a time with "Show more", and visitors can filter to Feedback or Questions.

## Vimi (the chat assistant)

`backend/content/faq.json` has ten entries in a `feedback-and-questions` category (how to give feedback, reporting a problem, whether you get a reply, whether it is public, anonymity, where to see others' feedback, how to ask the team a question, event feedback, "can you send it for me", deleting your feedback), and the "What pages does this website have?" entry now lists the Feedback page. Vimi cites them and shows a **Give feedback** link chip. The answers describe what the code does (opt-in, first name and initial, email never shown, replies not guaranteed), so if you change those rules, update the entries and run `npm run check:faq --workspace=backend`. The FAQ is sent to the model with every question, so ten more entries add a little (about 5%) to what each chat message costs.

## Privacy

- Name and email are **optional**. The email is stored only so the team can reply, is shown only to admins, and is never displayed on the public site.
- Public display is opt-in per message, and re-checked on every read: a message without the visitor's consent can never be returned by the public endpoint, whatever its status.
- **Delete** (with confirmation) removes a message, its email address, and its public copy permanently. Use it when someone asks. Vimi tells visitors to email the team for this.
- The form collects no IP addresses, cookies or analytics. (The rate limiter keeps a visitor's network address in memory only, and forgets it after a day.)
- The public endpoint builds each item from a fixed list of fields and selects only those from the database, so nothing else on a stored message can leak.

## Spam protection

- A hidden field (`hp_check`) that real visitors never fill in: if it is filled, the submission looks successful to the sender and is silently dropped.
- Rate limit: 5 submissions per 10 minutes and 20 per day per network (in memory; resets when the server restarts).
- 16 KB request cap, message 10–2000 characters, strict whitelisting of fields (a client can never set the status, publish, reply or consent on someone else's behalf).
- Spam can never reach the public page, because every public item is approved by an admin.
- It is a plain public form with no CAPTCHA. If spam ever becomes a problem, tell the developer; the honeypot and limits are the first line only.
- The public *read* endpoint has no per-address limit on purpose: behind the Vercel proxy visitors may share one address, so a shared limit could lock everyone out of a plain page. It is bounded instead (page size capped at 20, indexed queries, a 30-second cache, approved items only).

## What it adds

| | |
|---|---|
| Backend | `POST /api/feedback` (public); `GET /api/feedback/public` (public, approved items only); `GET /api/admin/feedback`, `GET /api/admin/feedback/summary` (unread count) and `PATCH/DELETE /api/admin/feedback/:id` (admin only). The existing `PATCH /api/admin/queries/:id` now also accepts the public wording, answer and `published`. Files: `models/Feedback.js`, `routes/feedback.js`, `routes/feedbackPublic.js`, `routes/adminFeedback.js`, `utils/validateFeedback.js`, `utils/publicBoard.js`, `utils/cleanText.js`, `middleware/feedbackRateLimit.js`; new optional fields on `models/Query.js` |
| Frontend | `sections/Feedback.jsx`, `components/feedback/PublicFeedback.jsx`, `components/FeedbackStrip.jsx`, `sections/admin/FeedbackAdmin.jsx`, `sections/admin/PublishPanel.jsx`, `sections/admin/FeedbackNavBadge.jsx`, `lib/feedbackCsv.js`, `lib/personalDetails.js`, services, two routes in `main.jsx`, a menu item and an admin sidebar item, a card on event pages, links in the footer, Contact page and chat panel, a notice in the two question boxes, one sitemap line |
| Needs | **Nothing new**: no environment variables, no packages, no new service. It uses the existing MongoDB and the existing admin login. |

Both new pages are separate lazy chunks; the main bundle grows by about 0.6 kB gzipped (mostly the prompt above the footer).

## Deploying only this

The form needs the **backend to be running** (it posts to `/api/feedback`), so the Railway service must be up first (see the restore steps in `DEPLOY.md` if you have it).

`feedback-only.patch` contains only the feedback changes, made against the last commit on `main`, so it carries none of the Community board or hardening work. To deploy just this, work in a second, clean checkout so your main working folder (with the other uncommitted work) is untouched:

```bash
# from the repo root; this creates a new folder next to it, on a new branch from main
git worktree add -b feedback-form ../GDG_Vimeet_feedback main
cd ../GDG_Vimeet_feedback
git apply ../feedback-only.patch      # adjust the path to where you keep the patch
git status                            # should list only feedback files
npm ci && npm test --workspace=backend && npm run lint --workspace=frontend && npm run build --workspace=frontend
# then commit, push and merge this branch the way you normally deploy
```

Afterwards, in your main working folder: the same feedback files already exist there as untracked or modified files. Before you merge or pull the feedback branch into it, delete or stash those copies (otherwise git refuses to overwrite untracked files), then re-apply your other work on top.

Smoke check after deploying (in PowerShell use `curl.exe`; none of these write any data):

```
curl.exe -i -X POST https://gdg-vimeet.vercel.app/api/feedback -H "Content-Type: application/json" -d "{}"
curl.exe -i https://gdg-vimeet.vercel.app/api/feedback/public
curl.exe -i https://gdg-vimeet.vercel.app/api/admin/feedback
```

Expect **400** ("Please write your feedback."), **200** (`{"items":[],"hasMore":false,"next":null}` until you publish something) and **401**. A 404 means the backend is old or down.

Then try the whole loop once in a browser: send feedback with your own email and the "may show" box ticked, open `/admin/feedback`, write a **Public reply** and **Publish**, check it appears under "Shared by visitors" on `/feedback` (in a private window, since the page is cached for about 30 seconds), then **Remove from the website** and **Delete** the test.

On Railway, set `NIXPACKS_NODE_VERSION=22` (the repo does not pin a Node version, and on Node 18 every MongoDB operation fails).
