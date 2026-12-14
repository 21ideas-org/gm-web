# Architecture

Technical reference for the gm_₿ site. For what the project is and how to run it, see the
[README](../README.md).

## Overview

gm_₿ is a static site built with **Astro 7** (`output: 'static'`), deployed to GitHub Pages at
`https://gm.21ideas.org` (custom domain via `public/CNAME`). All routing is file-based under
`src/pages/`, and everything — pages, feeds, sitemaps, OG images — is generated at build time;
there is no server runtime.

Digests are authored by a **separate bot** (not in this repo) that drops a Markdown file into
`src/content/digests/` and pushes; Pages rebuilds and publishes. Keep the content-collection shape
compatible with that bot.

## Naming

- **Wordmark** — `gm_₿` (underscore; canonical). Used for display branding in navigation, the
  footer and inline marks. Page metadata titles do not include the wordmark. The underscore matches
  the site's terminal aesthetic.
- **Editorial / publisher name** — «Доброе утро, биткоинер». Used in machine-read metadata
  (`schema.org` `name`, `og:site_name`, RSS/Yandex feed titles) that engines and feed readers
  display literally, and as the OG card title.
- **Plain identifier** — `gm`. Used wherever a glyph can't go: the `gm.21ideas.org` subdomain, the
  `gm-web` repo, social handles. This is the spoken/searchable name.

`SITE_TITLE` (wordmark) is defined in `src/consts.ts`. `SITE_NAME` (editorial name) and
`SITE_DESCRIPTION` are defined once in the pure ESM module `src/site-identity.mjs`, shared by the
podcast modules and re-exported by `src/consts.ts` for Astro consumers. Avoid the spaced form `gm ₿`.

## Stack

- **[Astro 7](https://astro.build)** — static site generator (`output: 'static'`)
- **@astrojs/markdown-remark** — supplies `rehypeHeadingIds` to the Markdown pipeline (digests are
  plain Markdown content collections; the heading-anchor and tag plugins build on its heading ids).
  A direct dependency because Astro 7 no longer hoists it
- **@astrojs/sitemap** — sitemap at `/sitemap-index.xml` (per-URL `lastmod`; tag hubs are covered
  by a separate `/tags-sitemap.xml` instead)
- **@astrojs/rss** — full-content RSS feed at `/rss.xml`
- **markdown-it + sanitize-html** — render digest Markdown to HTML for the RSS and Yandex feeds
- **Shiki** — syntax highlighting via custom dual themes that swap on dark/light toggle
- **Satori + @resvg/resvg-js** — 1200×630 Open Graph cards prerendered at build time (`src/lib/og.ts`)

## Routing

`/` · `/listen` · `/digests` · `/digests/[year]/[month]` · `/digests/[slug]` · `/projects` · `/about` · `/support` · `/tags` · `/tags/[tag]` ·
`/rss.xml` · `/podcast.xml` (only once the show is configured) · `/sitemap-index.xml` · `/news-sitemap.xml` · `/yandex-news.xml` · `/tags-sitemap.xml`
· `/og/*.png` · `robots.txt`.

## Layouts & components

- **`Base.astro`** — root HTML shell: inline theme script → `BaseHead` → `Masthead` (with `Nav`) →
  `<slot>` → `Footer`.
- **`Masthead.astro`** — compact sun-logo home link, theme/language controls and navigation.
  Theme and language controls stay in the imprint, above `Nav` and the large editorial name. `Nav` keeps every destination
  in one horizontally scrollable row, with edge hints and automatic positioning of the active link.
  All inner pages use a compact masthead: imprint → navigation, followed directly by page content.
  Edition date and published block height appear only in the homepage's fresh-issue context.
  The large editorial name and large sun stamp appear only on the homepage. Digest pages continue with
  the digest title and scrollable topic chips.
- **`SunStamp.astro` / `sun-stamp.mjs`** — shared sun mark with eight rays and the original
  [Bitboy symbol SVG from Bitcoin Design](https://bitcoin.design/assets/images/guide/getting-started/visual-language/bitcoin-symbol.svg),
  retaining its built-in 14° clockwise rotation. The symbol and its edge are protected from the
  print-wear filter. Two vector print treatments (solid ink and hatched engraving) share
  the geometry; the homepage uses solid ink, placed to the right of the title at every width.
  Ink colors adapt to light and dark paper. The imprint uses a 32px version linked to the
  current language's homepage; unique SVG IDs keep it independent of the large homepage mark.
  Inner pages contain no hero or large stamp.
  **`npm run generate:favicons`** regenerates the matching SVG, PNG, ICO and Apple touch icons.
  The SVG adapts its ink to the browser's color scheme; tiny raster fallbacks omit wear for clarity.
  Android icons (192px and 512px) use the same ink stamp. Transparent 512px exports of both treatments
  are saved in `public/sun-stamp-ink-512x512.png` and `public/sun-stamp-engraved-512x512.png`.
  `ShortWordmark.astro` reuses the original Bitcoin path in the inline `gm_₿` name on About,
  avoiding font-dependent currency glyphs.
- **`digest-statistics.mjs`** — reads the published RU or EN network snapshot for the homepage and
  fresh-issue block height, with stable metric keys independent of translated labels.
  Both homepages lead with the edition description, without extracting individual news stories.
  The English homepage keeps `GM, bitcoiner` on one line and labels the issue with a month-first date.
- **`NetworkStats.astro` / `network-stats.mjs`** — progressively enhances the homepage snapshot
  with public mempool.space prices, tip height, three-day hashrate and recommended fees. Refreshes
  every minute while visible. If a source fails, it tries the other Mempool instance (`mempool.space`
  or `mempool.emzy.de`) and prefers the last successful source for the rest of the page visit.
  If both fail, it backs off and retains the last valid snapshot. The `live`
  indicator appears only after all four responses validate. Both homepages share this component,
  with localized labels, number formatting, fee units and update/error text. With JavaScript disabled
  or the API unavailable, the published snapshot remains readable; archived edition bodies remain unchanged.
- **`Post.astro`** — wraps `Base`, adds the post header (title + clickable topic chips), the
  «Сегодня в истории» rubric (`History.astro`) + prev/next nav.
  Visible breadcrumbs and the repeated numeric date are omitted;
  the `BreadcrumbList` structured data remains in the page metadata.
- **`ArchivePage.astro` / `archive-months.mjs`** — the full archive and static monthly pages share
  one list layout. Only months with published editions generate `/digests/YYYY/MM/` or
  `/en/digests/YYYY/MM/`. `ArchiveMonthNav.astro` renders the same horizontally scrollable month row
  below the total edition count and after the last issue, newest month first, with an all-editions
  link. Each row reuses the navigation edge hints and active-link
  positioning. Current UTC-year labels omit the year; other years append two digits (e.g. `январь 26`).
  Monthly titles always include the full year. Language switches pair only existing counterpart
  months and otherwise return to the other archive; reciprocal metadata follows the same rule.
- **`AboutPage.astro`** — localized FAQ arrays drive both the visible questions and FAQPage JSON-LD.
  English questions focus on coverage, original sources, archive navigation and free access.

## Content collections (`src/content.config.ts`)

- **`digests`** — `glob` over `src/content/digests/*.md`. Fields: `title`, `description`, `pubDate`,
  `draft` (default `false`, filtered at query time), `tags` (default `[]`, the digest's topic slugs
  in section order). Filenames `YYYY-MM-DD.md`.
- **`projects`** — the 21ideas ecosystem section: `name`, `description`, `status`
  (`LIVE | WIP | ARCHIVED`), optional `url`, `stack`, `featured`, `order`.
  Optional `repo` and `org` distinguish source repositories from GitHub organizations.
  An optional `en` object supplies the English description and, when needed, name and destination URL.
  `localizedProjects()` shares one ordered list between each homepage selection and projects page.
  Featured projects are 21ideas.org, Bitcoin Calendar and Security Watcher, in that order.
  The Telegram project stays in the full Russian list; entries without English copy and Telegram
  channel links are omitted from English project cards.

Draft posts are excluded at the collection-query level, not the file level.

## Theme

Follows the system preference. CSS `:root` holds the dark tokens; `:root[data-theme="light"]` the
light tokens. An inline `<script>` in `Base.astro` resolves the theme before first paint, with the
precedence: explicit toggle (`localStorage.theme`) → system (`prefers-color-scheme`) → light
fallback. Styling is plain CSS only (no framework), all in `src/styles/global.css`; custom
properties (`--accent`, `--green`, `--muted`, …) are the design-token system. The newsprint texture
is a local SVG under `public/textures/`; IBM Plex Serif supplies display type, IBM Plex Sans the
reading text and interface, and JetBrains Mono the captions and technical data. All browser fonts
are self-hosted WOFF2 files under `src/assets/fonts/web/`, with licenses and provenance beside them.
`src/styles/fonts.css` defines Latin and Cyrillic subsets with `font-display: swap`; Astro emits
hashed asset URLs for caching. `BaseHead` preloads the regular Sans Latin subset and, on Russian
pages, the Cyrillic subset. There are no Google Fonts requests at runtime.

## Code blocks & syntax highlighting

Shiki dual themes live in `src/themes/shiki-gm.mjs` (`gm-dark` / `gm-light`), wired in
`astro.config.mjs`. `src/plugins/rehype-code-copy.mjs` wraps each Markdown `<pre>` in a `.code-wrap`
with a language label + copy button; the delegated click handler lives at the bottom of `Post.astro`.

## OG images

1200×630 PNGs prerendered via Satori + `@resvg/resvg-js`; template in `src/lib/og.ts` (plain object
trees, no JSX). JetBrains Mono is vendored under `src/assets/fonts/`. The card is light-themed
regardless of site theme. Two endpoints: `src/pages/og/[...slug].png.ts` (per digest, fixed brand
title + date-stamped subtitle) and `src/pages/og/default.png.ts` (fallback).

## SEO & discoverability

- **Meta** — `BaseHead.astro` emits `robots` (`max-image-preview:large`…), `og:locale`,
  `og:site_name`, `og:type` (`article` on digests), `article:*`, and the public Yandex verification
  token.
- **Structured data** — JSON-LD `@graph` built in `src/lib/schema.ts`: `NewsMediaOrganization` +
  `WebSite` site-wide, `NewsArticle` + `BreadcrumbList` per digest.
- **Sitemap** — `@astrojs/sitemap` with per-URL `lastmod`/`changefreq`/`priority`; `/tags` pages
  are kept out of the main sitemap and covered by the dedicated `/tags-sitemap.xml` instead.
  (Use `ChangeFreqEnum`, not bare strings — bare strings fail `npm run check`.)
- **Topic hubs** — `/tags` (index) + `/tags/[tag]` (per-article hubs). Built at build time by
  parsing each digest's heading tree (`src/lib/tags.ts`): every `#### ` headline inherits its
  enclosing `## ` topic, mapped to a stable slug via a ten-topic registry; hub rows deep-link to
  the headline's anchor inside its digest. The same registry drives the topic chips on each digest
  and the frontmatter `tags` the bot writes (which feed RSS `<category>`). Hubs below an
  item floor render `noindex, follow` and stay out of `/tags-sitemap.xml`; qualifying hubs are
  listed there with `lastmod` = newest item.
- **News feeds** — Google News sitemap at `/news-sitemap.xml` (rolling 48-hour window) and a Yandex
  fresh-content RSS feed at `/yandex-news.xml` (full `<yandex:full-text>`). Both render digest
  Markdown to HTML via `markdown-it` + `sanitize-html`.
- **RSS** — `/rss.xml` carries full `<content:encoded>`, `<language>ru-ru</language>`, and a self
  `atom:link`. Both main text feeds (`/rss.xml` and `/en/rss.xml`) include up to 60 eligible
  editions, newest first. The oldest items are dropped whole until the serialized UTF-8 XML is
  within 90% of the consumer limit (4 MiB for Russian, 1 MiB for English, rounded down to bytes).
  The build fails if the latest edition alone exceeds its budget or the Russian feed cannot keep
  the latest edition plus 14 earlier editions (all eligible editions if fewer than 15 exist).
  The site archives retain every eligible edition. To roll back, revert the feed truncation
  change on the latest `main` and rebuild with all editions added since the change.
  The separate audio-only `/podcast.xml` is described under **Podcast feed**.
- **IndexNow** — an `indexnow` job in `.github/workflows/deploy.yml` pings the shared
  `api.indexnow.org` endpoint (Yandex + Bing) for new/changed digests after each deploy. The key
  file in `public/` is public by protocol design — not a secret. Google does not participate; it
  relies on the news sitemap instead.

## «Сегодня в истории» (this day in Bitcoin history)

Every digest ends with a collapsible list of historical Bitcoin events whose anniversary matches the
digest's `pubDate` (`src/components/History.astro`). It is a pure function of the date — no bot
involvement — so every past digest picks it up on the next build.

- **Source** — the deployed public Bitcoin Calendar API,
  `https://api.bitcoin-calendar.org/public/v2/events?lang=ru` or `lang=en`, matching the digest locale (no key, no secret). The loader
  `src/lib/history.mjs` fetches the event data **at build time only, in Node**.
  `HISTORY_API_URL` overrides the endpoint for local/test runs;
  English requests set `lang=en` on that URL, unless `HISTORY_API_URL_EN` supplies a dedicated endpoint.
- **One request per locale per build** — a module-level memoized promise for each locale is shared by its prerendered digest
  pages: 8-second timeout per attempt, at most one retry after 1 second (transient failures only:
  timeout, network error, 5xx/429), so at most two physical requests per locale per build.
- **Validation & ordering** — the response must be `{ schema, database: { rows }, events: [...] }`
  with `schema` exactly `bitcoin-calendar.public-events.v2` (the versioned public contract). Rows are
  grouped by month-day, the leading emoji prefix is stripped from titles, and same-day events are
  ordered by full historical date ascending. `references` and `media` are kept in the in-memory event
  model as `string[]`, passed through exactly as the API stores them (no trimming, URL parsing, or
  filtering). Sources are available on the Calendar event page.
  The loader also preserves the stored `url_path` string, or `null` when absent or of the wrong type.
- **Event button** — below the description, inside the same accordion item, the event has one
  «Открыть в Биткоин календаре» button using the existing `.cta-btn` style. The pure helper
  `src/lib/history-event.mjs` splits description paragraphs and builds a permalink under
  `https://bitcoin-calendar.org/{locale}/events/`. English editions use “Today in history” and
  “Open in Bitcoin Calendar” with English event titles and descriptions. It validates `url_path` as `/<date>/<slug>/` with a real
  calendar date and a single slug segment, rejecting whitespace-padded slugs, dot segments,
  backslashes and control characters. Date and slug are encoded separately. The path is never
  reconstructed from the title or historical `date`: the stored path's date may differ. Missing or
  invalid paths omit only the button, preserving the event's title and description.
- **Event illustration** — `src/lib/history-image.mjs` selects the first HTTPS PNG, JPEG or WebP from
  `haven.bitcoin-calendar.org`, `21ideas.org` or `media.21ideas.org` on the standard port. The
  browser fetches it once when the reader opens the event, with redirects blocked and credentials
  and referrer omitted. It appears after the description once its type and decoding are confirmed.
  Reduced motion limits illustrations to JPEG. If loading fails, the event still shows its text
  and any Calendar link.
- **Fail-soft, never fatal** — digest pages share the bot's publish build, so nothing here can fail
  the build. Degradation is layered: a malformed optional field (references/media that isn't an
  array) becomes `[]` and a non-string element inside one is dropped; a non-string `url_path` becomes
  `null`. The event is kept; an invalid row (bad date, blank title/description) is skipped alone;
  `database.rows` differing from `events.length` is reported as `rows_mismatch` while every valid event
  still renders. A timeout, network error, non-2xx, non-JSON body, or schema mismatch makes the whole
  source unavailable, and every digest **silently omits the section** — no reader-facing error text.
- **Diagnostics** — exactly one `[history] fetch <ok|degraded|unavailable> …` line on stderr per
  locale per build, carrying only fixed reason codes and counts (never upstream error text). There is no public
  status route and no Actions annotation.
- **Recovery** — the site is static, so an outage is baked into the pages built during it. Recovery
  is simply the next successful build (e.g. the next digest push or a manual re-run of the deploy
  workflow); every digest regains the section then.
- **Rollout** — deploy Calendar API v2 and expose `/public/v2/events` through the public proxy/cache
  with the same protections as v1 before releasing this gm-web consumer. Verify an unauthenticated
  200 response, the v2 schema and populated `url_path` fields at the public origin. V1 remains
  available to existing consumers; deploying gm-web before v2 is available would omit the history
  section during builds.

History used to be read from a committed SQLite file (`src/data/events_ru.db` via `better-sqlite3`,
the project's only native dependency). Both were removed when the loader moved to the API.

## Audio edition (digest player)

A digest page shows a compact native audio player (`src/components/AudioPlayer.astro`, rendered by
`Post.astro` under the header) only when a valid sidecar exists for it. Pages without one are
unchanged. MP3s are never committed, fetched or read by the build; they live on a separate audio
host (`https://audio.21ideas.org`, the 21ideas box). The site itself stays on GitHub Pages at
`https://gm.21ideas.org`; its DNS, pages and feed URLs do not change.

- **Sidecar** — `src/data/audio/{episodeId}.json` (outside the content collection, so the digest
  Markdown/schema the bot writes is untouched). v1 fields: `version` (1), `episodeId`
  (`YYYY-MM-DD`, must equal the file name and an existing `src/content/digests/{episodeId}.md`),
  `guid` (exactly `gm-audio:{episodeId}`), `publishedAt` (UTC `…T…Z`), `coveredDate` (real date
  before the episode), `digestSha256` (sha256 of the digest file's **original bytes**),
  `mediaVersion` (positive integer: which file of that day the URL names), `url`, `mimeType`
  (`audio/mpeg`), `byteLength` (positive integer), `durationSeconds` (positive), `sha256` (MP3
  hash, 64 lowercase hex — integrity metadata, not part of the file name). Unknown extra fields are
  ignored.
- **Trusted URL** — must be exactly `https://audio.21ideas.org/podcasts/{episodeId}.mp3` when
  `mediaVersion` is 1, or `…/podcasts/{episodeId}-v{mediaVersion}.mp3` for a later distinct take of
  the same day (`-v2`, `-v3`, … — no zero padding, no `-v1`). The date is the episode (publication)
  date, never the covered day. `AUDIO_MEDIA_ORIGIN` in `src/lib/audio.mjs` is the trusted origin (the
  configured value must be a bare HTTPS origin). Other origins (including `gm.21ideas.org`),
  ports/schemes, credentials, queries, fragments, traversal, encoded/variant paths, a version that
  disagrees with the URL, and the superseded `/podcasts/{episodeId}/{sha256}.mp3` layout are
  rejected. A guid/URL/hash shared by two records rejects both.
- **Immutable files, immutable sidecars** — each published MP3 URL is immutable on the audio host;
  a new distinct take gets a new `-vN` name rather than overwriting one. That naming rule does
  **not** make published sidecars or digests replaceable: both stay create-only, and there is no
  automatic re-generation or back-fill of an already published day.
- **One loader** — `src/lib/audio.mjs`: `loadAudioEpisodes()` (pure, injectable dirs/origin/log),
  memoized `audioEpisodes()` (`Map<episodeId, AudioEpisode>`) and `audioForDigest(id)`. The
  podcast feed consumes the same map, looked up by published (non-draft) digest ids.
- **Fail-soft** — a missing directory is silent; an invalid, orphaned, unreadable or mismatched
  sidecar is skipped with `[audio] skip <file>: <reason>` plus one `[audio] sidecars ok=N skipped=M`
  line on stderr. It never fails the build.
- **Player** — `<audio controls preload="none">` with an accessible label, duration
  (`<time datetime="PT…">`) and a direct MP3 download link with its size (the `download` attribute is
  only a hint on the cross-origin audio host; the readable date file name is what users get). Offline tests:
  `node --test scripts/audio.test.mjs` (also part of `npm test`).

## Podcast feed (`/podcast.xml`)

New audiobook chapters use the reviewed `src/data/podcast/books.json` catalog and the pure
`src/lib/podcast-books.mjs` validator/renderer. Only explicitly published chapters at or before
the route’s build-time cutoff enter the existing feed. Each has its own artwork and Lightning
Address split; daily and frozen archive items are preserved. See
[`podcast/book-series.md`](podcast/book-series.md) for media placement and release steps.

The channel continues the existing **21ideas** podcast; its identity is independent of the daily
digest brand. `src/data/podcast/21ideas-archive.json` is a frozen import of the historical Anchor
episodes. `src/lib/podcast-archive.mjs` validates and renders that archive; the feed merges it with
new sidecar-backed digest episodes, newest first. Original GUIDs, enclosure types/lengths,
dates, descriptions and iTunes episode metadata are retained. `src/data/podcast/21ideas-media.json`
is a complete verified GUID-keyed mapping to self-hosted archive files; only enclosure URLs change.
The original source URLs stay in the frozen snapshot. Missing, duplicate, mismatched or untrusted
mappings fail explicitly. Historical audio is not subject to the new digest loader's duration limits. Duplicate archive or
archive/digest identities fail the build rather than silently lose episodes. Migration steps and
server route and migration checks are in `docs/podcast/21ideas-migration.md`.

A separate RSS 2.0 + iTunes feed of the audio episodes; `/rss.xml` stays the full-text feed and is
unchanged. Builder: `src/lib/podcast.mjs` (pure, deterministic); route: `src/pages/[feed].xml.js`.

- **Episodes** — published (non-draft) digests whose own validated episode is in the shared
  `audioEpisodes()` map (all sidecar validation, URL trust and guid/URL/hash de-duplication stay in
  `src/lib/audio.mjs`). Drafts, digests without audio, and orphan/invalid/mismatched/conflicting
  records never produce an item. Newest first by `publishedAt`. Per item: `guid` (`gm-audio:{id}`,
  `isPermaLink="false"`; never derived from the MP3 file name or version), RFC 822 `pubDate` from the
  sidecar's UTC `publishedAt`, `enclosure` (sidecar `url` — `…/podcasts/{id}.mp3` or `…-vN.mp3` —
  `byteLength`, `mimeType`), `itunes:duration` (whole measured seconds), the digest
  title, and the canonical digest `link`.
- **Show notes** — built in code from the publication-card fields, in this order:
  `Доброе утро, биткоинер — {date}`, using the `formatRuDate` label (with year — the spoken no-year rule is
  speech-only), the digest `description` (the bot's capitalized Telegram/cover teaser, verbatim),
  `Текстовая версия со ссылками на источники:` plus `https://gm.21ideas.org/digests/{id}/`, and `Поддержите создание «Доброе утро, биткоинер»:
  https://gm.21ideas.org/support/`. Both URLs come from `siteOrigin` in the config, never from digest
  text; no exchange link. `<description>` is plain text with blank-line paragraphs;
  `<content:encoded>` is the HTML variant whose links show the full URL as their text. All text is
  XML-escaped and XML-illegal characters are dropped.
- **Show config** — `PODCAST_SHOW` in `src/lib/podcast-config.mjs`: `siteOrigin` (bare HTTPS
  origin), `title`, `description`, `language`, `author`, `ownerName`, `ownerEmail` (ownership
  contact), `category` (Apple category text), `imageUrl` (HTTPS `.jpg`/`.png`, square 1400–3000 px —
  not the 1200×630 `/og/` card). `ownerEmail` uses the operator-approved public project contact. The existing
  3000×3000 show cover is served from `/podcasts/21ideas-cover.jpg`; optional `episodeImageUrl`
  supplies `/podcasts/gm-bitcoiner-sun-stamp-light-v1.png` for daily digest episodes only.
  `npm run generate:podcast-cover` exports the shared `sunStampSvg('ink')` vector at 3000×3000
  with an opaque light-theme background and ink colors from `src/styles/global.css`. A new
  artwork version uses a new filename and config URL so directory caches can detect it.
  Historical episode artwork is preserved. An invalid configured episode cover suppresses feed publication.
  Optional `guid` preserves the verified existing Podcast Index UUIDv5 across hosting moves;
  invalid configured GUIDs also suppress publication. The Podcast Namespace funding tag points to
  `/support/`. `archiveValue` defines the archive default at 95/4/1; `archiveValueOverrides` preserves
  the original 74/21/4/1 split only for the twelve book GUIDs;
  `dailyLightningAddress` overrides them per daily episode with one Coinos recipient at 100%.
  Invalid payment config suppresses publication. Payment routing and compatibility limits are
  documented in `docs/podcast/21ideas-migration.md`.
- **Unadvertised until complete** — `podcastShowStatus()` lists missing/untrusted fields. While any
  is missing, `getStaticPaths()` returns no path, so the build emits **no** `/podcast.xml`, and
  `BaseHead.astro` omits the feed's `<link rel="alternate">`. Text builds are unaffected. Once
  complete, the feed is built and advertised automatically; validate the first live feed with
  platform tooling. Directory submission (Apple Podcasts, Spotify) is a separate human step.
- **Tests** — `node --test scripts/podcast.test.mjs` (also part of `npm test`): byte-exact fixture
  `scripts/__fixtures__/podcast/feed.xml`, excluded-record cases, GUID/order stability, hostile
  text, show-note contract, and complete production/fixture configurations and invalid-identity guards. Archive tests in
  `scripts/podcast-archive.test.mjs` cover historical metadata preservation and identity collisions.

## Donations & finances

The `/support` page (`src/pages/support.astro` + `src/lib/finances.ts`) renders the project's
per-month running cost against donations, from `FINANCES_START` (`src/consts.ts`). `finances.ts` runs
at build time, is memoized, and is **fail-soft** — a missing or malformed input degrades to an
empty/partial model and never throws, because the page shares the daily digest-publish build. Money
is kept as integer sats + USD cents until display.

Donations come from two committed, build-time sources under `src/data/` (read via `fs`, so they are
never served), merged in `readDonations()`:

- **`donations-ledger.json`** — the programmatic ledger, refreshed **manually via a local CLI**
  (`scripts/update-donations-ledger.mjs`), not by CI or any bot. It pulls received-payment history
  from Coinos, self-computes net sats + USD value, and records each donation projected down to
  exactly `{id, ts, sats, usdCents, rail}` — hash-only, free of any donor PII, with timestamps
  stored as a UTC date only (never an exact time), since the repo is public. Append-only, with a
  strict projection guard, a cumulative sanity gate, and an offline unit-test suite (`npm test`, run
  on pull requests). Only **USD** payments are recorded.
- **`donations-manual.json`** — a small, hand-curated, display-only ledger for donations the
  programmatic updater can't represent (e.g. donations to a personal lightning address, or receipts
  predating the account's switch to USD, converted by hand). Same entry shape; never read by the
  updater or its gates.

## Build & deploy

`npm run build` → static output in `dist/`. Pushing to `main` triggers
`.github/workflows/deploy.yml` (build → lychee internal-link check → deploy to GitHub Pages), then
the `indexnow` job. CI gates that every change must pass: `npm ci`, `npm run check`, `npm run
build`, and the lychee internal-link check.

## Listening page

`/listen/` is the permanent audio landing page; `/digests/{episodeId}/` remains the canonical
episode URL. It reuses `audioEpisodes()` and the progressively enhanced custom `AudioPlayer.astro`,
showing all published digests with matching validated audio as newest-first cards. Each card has
a date without terminal prefixes, a player, a bulleted list of verified show links and a text/source button.
Stable `episode-{episodeId}` fragments resolve to cards; clicking a date copies its full URL without
scrolling, with success/error feedback and the address bar as the clipboard-failure fallback.
No media is fetched at build time; every player keeps `preload="none"`. Missing audio renders a
usable text-digest fallback.

`src/lib/listen-state.ts` shares the page state with navigation, the homepage audio action, and
the compact digest subscription block. Subscription actions require `podcastShowStatus()` from
the podcast RSS implementation to accept the show identity and at least one published playable
episode; a newer text-only digest does not hide them. `/rss.xml` remains the text feed.

`src/lib/podcast-apps.mjs` owns the typed app registry: Fountain, Spotify, Apple Podcasts and
Boost Me Bitch, each configured with the existing 21ideas show URL. Only safe HTTPS show URLs
render; homepages are rejected except Boost Me Bitch's `/?podcast={uuid}` show format on its own
host. Show links are independent of RSS readiness; episode-specific external URLs are deferred.
Fountain and Boost Me Bitch have inline Tabler Bolt badges with a Lightning-capability tooltip on
hover, focus and tap. These describe the app, not our payment setup; Fountain support copy still
requires explicitly verified payments. YouTube is deferred. `PodcastApps.astro` shares these links
between the landing page and digest pages.
`PodcastFeed.astro` provides text/audio RSS copy actions styled like the homepage subscription
buttons; failed copying reveals a selectable URL, and success/failure is announced accessibly.

## English reading edition

The English text surface shares the existing shell, pages and post layout through explicit
`locale: 'ru' | 'en'` inputs. The default remains Russian. Routes are `/en/`, `/en/digests/`,
`/en/digests/{YYYY-MM-DD}/`, `/en/about/`, `/en/projects/` and `/en/support/`, plus the supporting `/en/404/` error page. Untranslated promotions,
Russian audio/podcast subscriptions are omitted from English pages. Calendar history uses the
English API data and English event links in the shared accordion component.
The support page uses the same donation addresses and finance model/ledger as Russian; it does
not create a second payment configuration or split project costs by edition.

- **Collection** — `src/content/digests-en/`, separate from `src/content/digests/`, with the same
  `title`, `description`, `pubDate`, `draft` (default false) and `tags` (default []) schema. It can
  be empty. Approved publication files must be named `YYYY-MM-DD.md` at the collection root.
  `english-drafts/` is unpublished source material and is never consumed or promoted by this site.
- **Eligibility** — the shared `eligibleEdition()` predicate in `src/lib/editions.mjs` requires
  `draft === false`, a date-only ID representing a real calendar date, and a valid `pubDate` whose
  UTC calendar date matches the ID. Nested IDs, suffixes, unknown identities and mismatched dates
  are excluded from listings, routes and pairing. RU readers/feeds use the same predicate;
  existing correctly named published Russian editions retain their URLs and behavior. A malformed
  required frontmatter field still follows Astro's existing schema-validation behavior.
- **Topics** — `src/lib/topics-en.ts` maps the ten existing slugs to the English display names
  from `gm-bitcoiner/lib/topics.js` (`TOPIC_EN`). Chips are derived from the English H2 headings,
  as in Russian, and render as wrapping links to `/en/tags/{slug}/`. English hubs use the same
  positional story anchor formula with an independent English heading lookup and content index. The heading plugin recognizes both topic languages and retains the
  same `<slug>` / `<slug>-<n>` anchor contract and plugin order. Unknown frontmatter tags remain
  tolerated rather than enum-constrained.
- **Dates and switching** — all dates use UTC calendar fields, including English month names.
  The language link on an edition points to the other collection's actually eligible edition of
  the same date. Without one it says `Russian archive` / `English archive` and opens that archive.
  Home, archive, about, projects and support pair by route; untranslated Russian routes switch to English
  home. There are no inferred counterpart URLs.
- **Private preview flag** — `EN_EDITION_PUBLIC` is an optional, non-secret build flag. Only the
  exact string `true` enables it; missing, empty, false or malformed values default to false.
  Example local public fixture build: `EN_EDITION_PUBLIC=true npm run build`. The existing reusable
  build workflow passes `${{ vars.EN_EDITION_PUBLIC }}` from an optional repository variable.
  This implementation does not set that variable. With the default false, English pages are built
  and usable by direct URL but render `noindex, follow`, and Russian chrome does not advertise
  them. This is an indexing/promotion gate, not access control. English pages always offer the
  Russian language link.
- **English discovery** — `/en/rss.xml` is the English text feed (`en-US`, full sanitized
  HTML, original source links, canonical `/en/digests/{date}/` item URLs). Private builds produce
  an empty feed with no autodiscovery or subscription promotion. Public builds include only
  eligible published English editions. Russian `/rss.xml`, Yandex RSS, `llms.txt` and podcast
  identity stay Russian. English future publication timestamps are excluded by
  `eligibleEnglishEdition()` from pages, pairing, hubs, feed and per-edition OG routes; this does
  not change the Russian publication predicate.
- **Delayed Nostr requests** can use `https://gm.21ideas.org/en/rss/YYYY-MM-DD.xml`, such as
  `https://gm.21ideas.org/en/rss/2026-12-12.xml`. On public builds, each eligible UTC edition
  date has a single-item RSS document using the main feed's item format and canonical URL.
  Historical editions outside the main feed's recent window are also available here.
  The build rejects encoded XML over 1 MiB. Lookup URLs are omitted from discovery and are
  unavailable on private builds and for dates without an eligible edition.
- **Topic indexing** — `/en/tags/` and all ten `/en/tags/{slug}/` routes use the existing immutable
  topic slugs. Unknown English H2 headings reset the current topic and warn without assigning
  subsequent stories to the preceding hub; unknown frontmatter tags remain valid. The five-story
  indexing floor applies independently to each locale. Thin hubs remain usable but `noindex,
  follow` and absent from `/tags-sitemap.xml`. That sitemap includes a locale's topic index only
  once at least one of its hubs qualifies. English hubs never link to Russian stories.
- **Cards and structured metadata** — `/og/en/default.png` and `/og/en/{date}.png` are separate
  1200×630 assets; per-edition cards use the English edition title, teaser and UTC English date.
  English cards have no Telegram promotion. English pages emit `en_US` Open Graph locale,
  `GM, bitcoiner` publisher/site names, English WebSite/NewsArticle nodes, canonical English URLs
  and English breadcrumbs. The existing Russian cards/metadata stay Russian.
- **Language alternates** — public builds emit reciprocal `ru`/`en` head links for paired home,
  archive, about, projects, support and topic index pages; editions require actually eligible counterparts.
  Hub alternates require both locale hubs to clear the indexing floor. Missing, draft, future,
  untranslated and error pages have no fabricated alternate. Private builds omit all metadata
  alternates, including advertisements from Russian pages. The visible language switch still
  offers direct preview navigation and a labelled archive fallback for unpaired editions.
- **Sitemaps** — public builds add eligible English reading pages to the main sitemap, qualifying
  English hubs to the tag sitemap, and last-48-hour English editions to the shared Google News
  sitemap with English publication name/language and actual publication timestamps. Private
  builds omit English from all three. Thin hubs and the English error page never enter the main
  sitemap. External API availability remains fail-soft rather than a publishing gate.
- **Change notifications** — `scripts/indexnow-urls.mjs` prepares only actually built eligible
  changed edition URLs and affected home/archive URLs, with exact public-flag gating for English.
  It performs no network calls. The reusable build workflow exports these URLs to the existing
  post-deploy IndexNow job. English submissions require the exact public flag; private, draft,
  future and absent output pages are excluded. The notification job runs only after deployment
  succeeds and does not turn an IndexNow failure into a site build failure.

Offline regression tests (`scripts/english-reading.test.mjs`, `scripts/english-build.test.mjs`)
cover guards, paired/missing switching, UTC dates, English chrome/labels and shared donation data.
Full-page builds use a small temporary synthetic EN/RU collection, a frozen discovery clock and
localhost Calendar fixture. XML validation uses Python 3's standard library;
no public English copies, live editorial/TTS calls or production API requests are involved.
`GM_EN_KEEP_FIXTURE=true node --test scripts/english-build.test.mjs` retains the synthetic build
and prints its path for local visual/keyboard inspection; ordinary `npm test` cleans it up.

GitHub Pages serves one shared static `404.html` for missing URLs. Its early client script
redirects missing `/en` and `/en/*` paths to the built `/en/404/` page, with a loop guard for that
fallback. The original missing request receives the hosting 404 status; the English fallback is a
200 response with `noindex, follow` even when the edition is public. This is client localization,
not a localized server 404. With JavaScript disabled, the shared Russian 404 remains. Only the
missing pathname is forwarded (no original query string), and it is displayed with `textContent`.
