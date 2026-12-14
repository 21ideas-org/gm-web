# gm_₿

[![Русский](https://img.shields.io/badge/lang-Русский-blue)](README.md)
[![Deploy](https://github.com/21ideas-org/gm-web/actions/workflows/deploy.yml/badge.svg)](https://github.com/21ideas-org/gm-web/actions/workflows/deploy.yml)
[![Site](https://img.shields.io/website?url=https%3A%2F%2Fgm.21ideas.org&label=gm.21ideas.org&up_color=orange)](https://gm.21ideas.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![gm_₿ home page](docs/main.png)

> **Bitcoin only, signal only — no noise, no shitcoins.**

**gm_₿** — *«Доброе утро, биткоинер»* ("Good morning, Bitcoiner") — a daily, Russian-language,
Bitcoin-only news digest. Every morning, a short summary of the last 24 hours that matters:
the network, mining, Lightning, regulation, institutions. No altcoins, no pumps, no noise.

The site lives at [gm.21ideas.org](https://gm.21ideas.org) and is part of the
[21ideas](https://21ideas.org) ecosystem.

The independent English reading edition lives at `/en/`. The 21ideas podcast at `/podcast.xml`
combines the show's archive, daily audio digests, published audiobook chapters and
[standalone releases](src/data/podcast/releases.json) such as stream recordings. The `/listen/`
page plays daily audio digests only. See the [podcast architecture](docs/ARCHITECTURE.md#podcast-feed-podcastxml)
for rules on published files and episode identities.

Digests are produced by a **separate bot** (not in this repo): it writes a Markdown file into
`src/content/digests/`, commits, and pushes — GitHub Pages then rebuilds and publishes the site,
and the bot announces the URL to Telegram/Discord.

## Subscribe

- **Telegram** — [@bitcoin21ideas](https://t.me/bitcoin21ideas)
- **RSS** — [gm.21ideas.org/rss.xml](https://gm.21ideas.org/rss.xml)

## Architecture

The tech stack, routing, theming, OG-card generation, and SEO machinery are documented separately —
see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Getting started

Use Node 22.19.0 or later in the Node 22 line, or Node 24 or later. Local setup with `nvm` and CI use
Node 22 from [`.nvmrc`](.nvmrc). The tests need Python 3 and the offline link check needs `lychee`.

```sh
git clone https://github.com/21ideas-org/gm-web.git
cd gm-web
nvm install
nvm use
npm ci
npm run dev        # dev server at localhost:4321
```

## Commands

| Command           | Action                            |
| :---------------- | :-------------------------------- |
| `npm ci`          | Install dependencies from the lockfile |
| `npm run dev`     | Dev server at `localhost:4321`    |
| `npm test`        | Run the test suite                |
| `npm run build`   | Production build to `./dist/`     |
| `npm run preview` | Preview the production build      |
| `npm run check`   | Type-check (`astro check`)        |

### Checking both EN visibility modes

English pages are available by direct URL in both modes. By default they have `noindex`, Russian
navigation hides them, sitemaps omit them, and `/en/rss.xml` is empty. Only the exact value `true`
enables public discovery and includes eligible editions in the feed. Check navigation, metadata,
sitemaps and RSS in both local builds. Use `npm run preview` after each build to inspect its output.

```sh
npm test
npm run check
EN_EDITION_PUBLIC=false npm run build
lychee --no-progress --offline --root-dir "$PWD/dist" 'dist/**/*.html'
EN_EDITION_PUBLIC=true npm run build
lychee --no-progress --offline --root-dir "$PWD/dist" 'dist/**/*.html'
```

These commands write to `dist/`. Publication runs through the [deploy workflow](.github/workflows/deploy.yml).

## Content

### `digests`

Files in `src/content/digests/*.md`, conventionally named `YYYY-MM-DD.md`. Frontmatter:

```yaml
title: "Доброе утро, биткоинер — 5 июня 2025"   # used for <title>, the digest index, and RSS
description: "<teaser>"        # teaser → RSS + the bot's Telegram/Discord announcement
pubDate: 2025-06-05            # publish date; the OG cover dates the news to pubDate − 1 day
draft: false                  # optional (default false); drafts are excluded at build time
tags: [сеть, lightning]       # optional, used as RSS categories
```

> The OG cover uses a **fixed** brand title ("Доброе утро, биткоинер") and a date-stamped subtitle
> derived from `pubDate`; it does not render the `title` frontmatter.

English issues live in `src/content/digests-en/`. See the [English reading edition](docs/ARCHITECTURE.md#english-reading-edition)
for publication and date pairing rules.

### `projects`

Files in `src/content/projects/*.md` power the 21ideas ecosystem section: `name`, `description`,
`status` (`LIVE` | `WIP` | `ARCHIVED`), optional `url`, `stack`, `featured`, `order`.

## Deployment

Static build deployed to GitHub Pages on push to `main` (see `.github/workflows/`), served from
the custom domain in `public/CNAME` (`gm.21ideas.org`).

The “Today in history” section loads events from the public Bitcoin Calendar API once per language
per build, using `/public/v2/events?lang=ru` or `lang=en` and the
`bitcoin-calendar.public-events.v2` schema. The stored `url_path` links to each event in the matching
language. For local testing, override the endpoint with `HISTORY_API_URL` (English requests set
`lang=en`) or use `HISTORY_API_URL_EN` for a separate English endpoint. No API key is required.
If the API is unavailable or returns an incompatible schema, the build continues without that
language’s history section; the reason appears in a `[history] fetch …` log line.

## Contributing

Report factual errors in published digests in an issue. The audio player requires the digest
file to match the checksum recorded for the episode. Open a pull request for site improvements
such as markup, accessibility, performance or SEO.

## License

- **Code** — [MIT](LICENSE).
- **Digest content** — © the gm_₿ project; not covered by the code license.
