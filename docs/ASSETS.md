# Assets

Everything under `frontend/public/` is served as-is at the site root (`/events/...`, `/images/...`). About **15 MB** in total (measured with `frontend/scripts/find-unused-assets.mjs`).

## Directory structure

```
frontend/public/
  events/
    cloud-campaign/          12 photos  → Google Cloud Study Jams Campaign (slug cloud-study-jams)
    git-github-workshop/     15 photos  → Git & GitHub Workshop, 2025-26
    git-github-workshop-2026/ 12 photos → Git & GitHub Workshop, 7 Oct 2026
    jamming-session/         11 photos
    nirmaan-webathon/        15 photos  → Nirmaan — an 8 Hour Webathon
    manifest.json            list of photo files per event (no code in this repo reads it — purpose unconfirmed)
  images/
    gdg-symbol.png           320×320 logo symbol (nav, footer, admin) — 12 KB
    gdg-vishwaniketan-2-5d-mark.svg   source artwork the hero mark was drawn from
    gdg-vishwaniketan-logo-1192x394.svg   full lockup (see "Obsolete")
  fonts/                     Inter + JetBrains Mono (latin, variable woff2) and their OFL licences
  vimi/pfp-96.webp           chat assistant avatar (96×96, 2 KB)
  favicon.svg, robots.txt, sitemap.xml
```

Event photo **folder names do not always equal the event slug** (`cloud-campaign` ↔ `cloud-study-jams`); the mapping is the `gallery: galleryPaths('<folder>', n)` call in `frontend/src/data/events.js`.

## How photos are served

Every event photo `n.webp` (≤ 1600 px wide, metadata stripped) has two derived copies: `n-960.webp` and `n-480.webp`. `components/ui/Photo.jsx` builds

```
src = n-960.webp
srcset = n-480.webp 480w, n-960.webp 960w, n.webp 1600w
```

so a phone downloads roughly the size it displays (for example `cloud-campaign/10`: 19 KB at 480 w, 56 KB at 960 w, 215 KB for the original). Always pass an accurate `sizes` (CSS `sizes` syntax) for the layout. Photos use `loading="lazy"` and `decoding="async"` by default; the 16 : 9 / 4 : 3 containers reserve space, so there is no layout shift.

## Adding an event's photos

1. Put the photos in `frontend/public/events/<folder>/1.webp, 2.webp, …` (about 1600 px wide).
2. From `frontend/` run `node scripts/make-image-variants.mjs` — it writes the `-480`/`-960` copies and drops metadata (EXIF/GPS). Needs the `sharp` dev dependency (installed with `npm ci`).
3. Add or edit the event in `frontend/src/data/events.js` (`gallery: galleryPaths('<folder>', <count>)` plus one `photoAlts` line per photo).
4. Add `/events/<slug>` to `frontend/public/sitemap.xml`.

## Where the important images are used

| Asset | Used by |
|---|---|
| `events/cloud-campaign/1, 6, 9, 7` | Story photo collage at the end of the scroll story (`data/story.js` → `studyJams.photos`); inline 2×2 grid on phones |
| `events/cloud-campaign/10` | "Cloud Study Jams" story chapter (team unpacking goodies) |
| `events/cloud-campaign/11` | "4th college to complete the Jams" chapter (the goodies kit) |
| `events/*/…` (selection in `MOMENTS`) | Home "Moments" grid, lightbox |
| `events/<folder>/<cover>` | Event cards and event pages |
| `images/gdg-symbol.png` | Nav / footer / admin wordmark (`site.brand.logo`) |
| `vimi/pfp-96.webp` | Chat header (`site.chatbot.avatar`, shown at 36 px) |

The story photo chapters read their picture **and its alt text** from `data/events.js` by `[event slug, photo number]` (`storyCopy` in `data/story.js`), so they cannot drift from the Events page.

## Alt-text conventions

- Informative image: describe what is happening, in one sentence, no "image of". These live in `photoAlts` in `data/events.js`.
- Decorative image: `alt=""`. The story photo cards are decorative **because a visible caption** (the same sentence) sits beneath them — do not write the text twice for screen readers.
- Never describe a person by guessed identity; describe the action ("a participant receives a goodies bag").

## Image guidelines

- Prefer WebP; photographs ≤ 1600 px wide, then run the variant script. Do not commit multi-megabyte originals.
- Crop with `object-fit: cover` and a sensible `object-position` (the story cards use `50% 35%` so faces and banners are not cut off); check that banners/text in the photo survive the crop.
- Local files only — no hot-linked remote images.
- Never use stock or invented photos for events. A missing photo is documented here, not replaced.

## Obsolete / candidates for removal (verify before deleting)

| File | Why |
|---|---|
| `images/gdg-vishwaniketan-logo-1192x394.svg` (704 KB) | A PNG embedded as base64 in an SVG. `site.brand.lockup` is `null`, so nothing renders it; the `index.html` preload that fetched it on every home visit was removed. Safe to delete once confirmed |
| `vimi/pfp.png` (589 KB, 735×725) | Replaced by `pfp-96.webp`; no longer referenced |
| `images/gdg-vishwaniketan-2-5d-mark.svg` | Only mentioned in a comment of `DiamondMark.jsx`; the mark is drawn in code |

`node scripts/find-unused-assets.mjs` lists files not mentioned by name in `src/` or `index.html`. **It reports every event photo as "unused" because they are referenced through a template (`galleryPaths`)** — treat its output as candidates to check by hand.

## Missing assets and open items

- **Open Graph image** (1200×630): `index.html` has a TODO — no `og:image` has been supplied.
- **Event dates**: several events have `date: null`, so pages show the tenure ("2025-26") instead of a date.
- **Team and faculty photos**: the people pages show initials avatars; the API model has an `image` field but the admin form does not expose it.
- **Favicon**: a neutral four-colour motif; a purpose-made square mark has not been supplied.
