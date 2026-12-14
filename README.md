# Punk-Records

The **ONE PIECE Card Game** card archive: every card, every effect, every set, on a website and through a public JSON API.

> A fan project, not affiliated with Bandai, Shueisha, Toei Animation or Eiichiro Oda. ONE PIECE Card Game is a trademark of Bandai; card data and images come from the [official card list](https://en.onepiece-cardgame.com/cardlist/).

## What it does

**The website**

- **Catalog**: every print (base, alternate art, reprints, DON!!), with name search and filters by set, color, type, rarity, attribute, effect, keyword, trait, illustrator, cost and power.
- **Card page**: 3D viewer, stats, structured effects, traits, the products a card comes from, and every version of it.
- **Sets**: boosters, extra boosters, premium boosters, starter decks and promos, with their cards and the products that contain them (double packs, illustration boxes, tins).
- **Banlist**: banned and restricted cards, banned pairs and their history.
- **Sleeves**: a simulator that puts any card in an official sleeve and lets you spin it in 3D.
- **Languages**: English and French interface. The first visit follows the browser language (English otherwise), then the choice is kept in a cookie. Card data stays in English, as printed.

**The API**

REST, read-only, no key or sign-up, open CORS, 120 requests per minute per IP. Described in OpenAPI 3.1 (`/api/openapi.json`), documented at `/api-docs` and testable in Swagger UI (`/api-docs/swagger`).

```sh
curl "http://localhost:3000/api/cards?q=luffy&color=Red&limit=5"
```

Routes, parameters and errors: [docs/api.md](docs/api.md).

## Stack

- [Nuxt 4](https://nuxt.com) (Vue 3, Nitro) with [Tailwind CSS 4](https://tailwindcss.com) and [`@nuxtjs/i18n`](https://i18n.nuxtjs.org)
- [PostgreSQL 17](https://www.postgresql.org) and [Prisma 7](https://www.prisma.io)
- [Zod](https://zod.dev): a single schema validates cards, from the import scripts to the API
- [Vitest](https://vitest.dev) and `@nuxt/test-utils` for tests, ESLint and Prettier for style

## Requirements

- Node.js 24
- Docker (for PostgreSQL), or a reachable PostgreSQL 17
- ffmpeg on the `PATH`, only for `npm run scrape-sleeves`

## Getting started

```sh
npm install
cp .env.example .env          # the defaults match docker-compose.yml
docker compose up -d          # PostgreSQL on port 5432
```

The `data/` folder is not versioned, except for the files kept by hand (corrections, illustrators, banlist, products, sleeves…). First build the card files and fetch the images from the official site:

```sh
npm run scrape -- --all       # official card list pages      → data/raw/scraped/
npm run parse                 # one JSON file per set          → data/parsed/
npm run normalize             # validation, corrections, illustrators → data/normalized/
npm run images                # card images                    → data/images/cards/<lang>/<SET>/
npm run convert-webp          # WebP of the images on disk (ffmpeg) → <id>.webp, 600 px
npm run set-images            # product image of each set      → data/images/sets/
npm run scrape-sleeves        # official sleeves and their art (ffmpeg) → data/sleeves.json
```

Then fill the database in one go:

```sh
npm run seed                  # migrations, cards, banlist, sleeves, products
```

The seed applies the migrations, then loads the cards, the banlist, the sleeves and the products (whose images it downloads), and clears the dev API cache. Every step is idempotent, so it can be run again after a new `npm run normalize`; it stops at the first step that fails. Each step also has its own command (see [Scripts](#scripts)).

Finally:

```sh
npm run dev                   # http://localhost:3000
```

Each step and the data format are described in [docs/card-data.md](docs/card-data.md).

> After an `npm run import` on a running server, API responses stay cached for up to an hour: clear the cache with `DELETE /api/admin/cache` (see [Administration](docs/api.md#administration)). In development, delete `.nuxt/cache/nitro/routes`.

## Scripts

| Command                                                  | Purpose                                                                                                          |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                            | Development server                                                                                               |
| `npm run build`, `npm run preview`                       | Production build and local preview                                                                               |
| `npm run lint`, `npm run format`                         | ESLint, then Prettier on the whole project                                                                       |
| `npm run typecheck`                                      | Type checking (`vue-tsc`)                                                                                        |
| `npm run test`                                           | Unit, database, server, then e2e tests                                                                           |
| `npm run scrape -- --all` / `-- OP-01 ST-01`             | Official card list pages, all or by set                                                                          |
| `npm run parse`, `npm run normalize`                     | HTML pages → JSON per set → validated JSON                                                                       |
| `npm run seed`                                           | Migrations, cards, banlist, sleeves and products into the database, in one go                                    |
| `npm run import`                                         | Database import; a card entered by hand (`MANUAL`) is never overwritten                                          |
| `npm run images` / `-- OP-01`                            | Card images, all or by set                                                                                       |
| `npm run set-images`                                     | Product image of each set                                                                                        |
| `npm run banlist`, `npm run products`, `npm run sleeves` | Load the hand-kept files from `data/`                                                                            |
| `npm run scrape-sleeves`                                 | Official sleeves and their art                                                                                   |
| `npm run convert-don -- <folder>`                        | Convert a DON!! card extraction into `data/don-cards.json`                                                       |
| `npm run export-all` / `-- --images`                     | Database as JSON (one file per set), and a copy of the images with `--images` → `data/exported-data/<yyyymmdd>/` |

## Configuration

Everything is set through environment variables (see [.env.example](.env.example)).

| Variable                                                                                                                                      | Purpose                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                                                                                | The site's PostgreSQL database                                                                     |
| `TEST_DATABASE_URL`                                                                                                                           | Database for the tests, emptied and reloaded on every run                                          |
| `NUXT_PUBLIC_SITE_URL`                                                                                                                        | Public address (canonical URLs, link previews, sitemap); leave empty locally                       |
| `NUXT_ADMIN_TOKEN`                                                                                                                            | Token for the admin API (`/api/admin/*`); when empty, the admin API stays closed                   |
| `NUXT_RATE_LIMIT_MAX`, `NUXT_RATE_LIMIT_ADMIN_MAX`, `NUXT_RATE_LIMIT_WINDOW_SECONDS`                                                          | Rate limiting (120 and 20 requests per 60 s by default)                                            |
| `NUXT_RATE_LIMIT_TRUST_PROXY`                                                                                                                 | `true` behind a proxy or CDN that sets `X-Forwarded-For`                                           |
| `NUXT_IMAGES_DIR`, `NUXT_DON_IMAGES_DIR`, `NUXT_SET_IMAGES_DIR`, `NUXT_EVENT_IMAGES_DIR`, `NUXT_PRODUCT_IMAGES_DIR`, `NUXT_SLEEVE_IMAGES_DIR` | Folders of the served images (under `data/images/` by default); in production, a persistent volume |

In production, the server serves the built JS, CSS and `public/` files already compressed (gzip and brotli). Pages and API responses are not: put a reverse proxy that compresses them (Caddy `encode zstd gzip`, nginx `gzip on`) in front of it.

## Deployment

The [Dockerfile](Dockerfile) builds an image that holds only the built server (`.output`), run as a non-root user on port 3000. It does not apply the migrations nor load the data: both run from a checkout of the repository, before the new image starts.

1. **Build the image**: `docker build -t punk-records .`
2. **Update the database**, from a checkout holding the `data/` folder (see [Getting started](#getting-started)), pointed at the production database:

   ```sh
   DATABASE_URL="postgresql://…" npm run seed   # migrations, then cards, banlist, sleeves, products
   ```

   Only the migrations, for a release that changes the schema but not the data: `DATABASE_URL="postgresql://…" npx prisma migrate deploy`. They are not run when the container starts: several instances starting together would run them at the same time.

3. **Start the container** with `DATABASE_URL`, `NUXT_PUBLIC_SITE_URL`, `NUXT_ADMIN_TOKEN` and, behind a proxy or CDN, `NUXT_RATE_LIMIT_TRUST_PROXY=true` (see [Configuration](#configuration)). Mount the `data/images/` folder of the checkout (cards, sets, products, sleeves) as a persistent volume on `/app/data/images`, as [docker-compose.yml](docker-compose.yml) does (`docker compose --profile app up --build` runs the whole stack locally).
4. **Clear the API cache** if the server was already running during the import: `DELETE /api/admin/cache` (see [Administration](docs/api.md#administration)).

A card already in the database as `MANUAL` is never overwritten by the import. When a correction is removed from `data/corrections.json`, set its print back to `SCRAPED` in the database before importing (for example `OP09-118_p1`, no longer marked as manga art).

## Interface languages

Interface text lives in [`i18n/locales/`](i18n/locales/), one JSON file per language. To add one, create `i18n/locales/<code>.json` with the same keys as `en.json`, then add it to `i18n.locales` in [`nuxt.config.ts`](nuxt.config.ts). A test checks that every language has all the keys and the same placeholders.

## Tests

```sh
docker compose up -d
npx playwright-core install chromium   # once, for the e2e tests
npm run test
```

Four Vitest projects run one after the other: `unit` (pure functions), `db` (end-to-end import), `server` (the real Nuxt server called over HTTP) and `e2e` (smoke journeys in Chromium, each page checked with axe), against a separate test database. Details: [docs/testing.md](docs/testing.md). GitHub Actions runs lint, Prettier, typecheck, tests and the build on every push.

## Project layout

```text
app/          the website (pages, components, composables)
server/       the API and the image routes (Nitro)
shared/       Zod schemas and value lists shared by the site, the API and the scripts
prisma/       schema and migrations
scripts/      fetching, normalizing and importing the data
i18n/         interface translations
data/         fetched data and hand-kept files (partly outside git)
docs/         detailed documentation
test/         unit, database and server tests, with their fixtures
```

## Documentation

The detailed docs are in French.

- [docs/api.md](docs/api.md): the public API and the admin API
- [docs/card-data.md](docs/card-data.md): card format, processing pipeline, manual corrections
- [docs/sources.md](docs/sources.md): data sources and collection choices
- [docs/site.md](docs/site.md): the website and its accessibility
- [docs/testing.md](docs/testing.md): how the tests are organized

## Contributing

Work happens on `dev`: one branch per change, merged into `dev`, then `dev` goes into `main` through a pull request. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `chore:`…).

Found a mistake on a card, want content taken down as a rights holder, or have a suggestion? [Open an issue](https://github.com/BileulDevs/Punk-Records/issues).
