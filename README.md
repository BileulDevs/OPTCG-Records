# OPTCG Records

The **ONE PIECE Card Game** card archive: every card, every effect, every set, on a website and through a public JSON API.

> A fan project, not affiliated with Bandai, Shueisha, Toei Animation or Eiichiro Oda. ONE PIECE Card Game is a trademark of Bandai; card data and images come from the [official card list](https://en.onepiece-cardgame.com/cardlist/).

## What it does

**The website**

- **Catalog**: every print (base, alternate art, reprints, DON!!), with name search and filters by set, color, type, rarity, attribute, effect, keyword, trait, illustrator, cost and power.
- **Card page**: 3D viewer, stats, structured effects, traits, the products a card comes from, and every version of it.
- **Sets**: boosters, extra boosters, premium boosters, premium extra boosters, starter decks and promos, each with the cards that came out in it. A switch adds the versions of its cards released elsewhere.
- **Events and collections**: the prizes and packs of each championship season or tournament series, and the promo cards sold in boxes and collections.
- **Characters**: every card, DON!! and sleeve of a character on one page. A card with several names, such as "Ace & Newgate", is on the page of each.
- **Decklist**: a deck builder whose link carries the whole deck. Your decks are kept in your browser, with no account, and can be shared as a picture. A deck check shows the cards that are not legal in Standard or in Extra.
- **Restrictions**: banned and restricted cards, banned pairs and their history, and the block rotation with its exceptions.
- **Sleeves**: a simulator that puts any card in an official sleeve and lets you spin it in 3D.
- **Languages**: English, French and Japanese interface. The first visit follows the browser language (English otherwise), then the choice is kept in a cookie. Card data stays in English, as printed.

**The API**

REST, read-only, no key or sign-up, open CORS, 120 requests per minute per IP. Described in OpenAPI 3.1 (`/api/openapi.json`), documented at `/api-docs` and testable in Swagger UI (`/api-docs/swagger`).

```sh
curl "http://localhost:3000/api/cards?q=luffy&color=Red&limit=5"
```

Routes, parameters and errors: [docs/api.md](docs/api.md).

## Stack

- [Nuxt 4](https://nuxt.com) (Vue 3, Nitro) with [Tailwind CSS 4](https://tailwindcss.com) and [`@nuxtjs/i18n`](https://i18n.nuxtjs.org)
- [PostgreSQL 17](https://www.postgresql.org) and [Prisma 7](https://www.prisma.io)
- [Zod](https://zod.dev): a single schema validates cards, from the seed to the API
- [Vitest](https://vitest.dev) and `@nuxt/test-utils` for tests, ESLint and Prettier for style

## Requirements

- Node.js 24
- Docker (for PostgreSQL), or a reachable PostgreSQL 17

## Getting started

```sh
npm install
cp .env.example .env          # the defaults match docker-compose.yml
docker compose up -d db       # PostgreSQL on port 5432
```

The data lives in the database. Cards are now added by hand; there is no scraping anymore. To fill an empty database, restore an export of `npm run export-all`:

```sh
npm run seed -- data/exported-data/2026-12-26_14-30_database-images   # migrations, then every table and the images of the export
```

The seed reads and checks the whole export first, applies the migrations, then replaces every table with the export's in one transaction (a failed seed leaves the database as it was). It copies the export's `images/` folders into the served image folders, if the export has them, and clears the dev API cache.

Back up regularly: `npm run export-all -- --images` writes the database and the images to `data/exported-data/<yyyy-mm-dd_hh-mm>_database-images/`.

Finally, start the site on http://localhost:3000, one way or the other:

```sh
npm run dev                   # on your computer
docker compose up -d          # or in a container, which then starts with Docker
```

The container also runs `nuxt dev` on the files of this folder, so an edit shows at once. It installs its own packages on the first start, and again after a change of `package-lock.json` (`docker compose restart app`). Its output: `docker compose logs -f app`. Both use port 3000: `docker compose stop app` before `npm run dev`.

The data format is described in [docs/card-data.md](docs/card-data.md).

> After an `npm run seed` on a running server, API responses stay cached for up to an hour: clear the cache with `DELETE /api/admin/cache` (see [Administration](docs/api.md#administration)). In development, delete `.nuxt/cache/nitro/routes`.

## Scripts

| Command                              | Purpose                                                                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                        | Development server                                                                                                                       |
| `npm run build`, `npm run preview`   | Production build and local preview                                                                                                       |
| `npm run lint`, `npm run format`     | ESLint, then Prettier on the whole project                                                                                               |
| `npm run typecheck`                  | Type checking (`vue-tsc`)                                                                                                                |
| `npm run test`                       | Unit, database, server, then e2e tests                                                                                                   |
| `npm run seed -- <export folder>`    | Restore the database (and the images) from an export                                                                                     |
| `npm run export-all` / `-- --images` | Database as JSON (one file per set), and a copy of the images with `--images` → `data/exported-data/<yyyy-mm-dd_hh-mm>_database-images/` |
| `npm run release-dates`              | Work out the release date of every card again, after a change made straight in the database                                              |

## Configuration

Everything is set through environment variables (see [.env.example](.env.example)).

| Variable                                                                                                           | Purpose                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                                                     | The site's PostgreSQL database                                                                                                                  |
| `TEST_DATABASE_URL`                                                                                                | Database for the tests, emptied and reloaded on every run                                                                                       |
| `NUXT_PUBLIC_SITE_NAME`, `NUXT_PUBLIC_REPO_URL`                                                                    | Name of the site (pages, titles, API documentation) and link to its source code                                                                 |
| `NUXT_PUBLIC_SITE_URL`                                                                                             | Public address (canonical URLs, link previews, sitemap): `https://optcgrecords.com` in a production build, the request's address in development |
| `NUXT_ADMIN_TOKEN`                                                                                                 | Token to clear the API cache (`/api/admin/cache`); when empty, the admin API stays closed                                                       |
| `NUXT_RATE_LIMIT_MAX`, `NUXT_RATE_LIMIT_ADMIN_MAX`, `NUXT_RATE_LIMIT_WINDOW_SECONDS`                               | Rate limiting (120 and 20 requests per 60 s by default)                                                                                         |
| `NUXT_RATE_LIMIT_TRUST_PROXY`                                                                                      | `true` behind a proxy or CDN that sets `X-Forwarded-For`                                                                                        |
| `LOG_DIR`                                                                                                          | Folder of `app.log`, the errors and warnings of the server; when empty, they only go to its output                                              |
| `NUXT_IMAGES_DIR`, `NUXT_DON_IMAGES_DIR`, `NUXT_SET_IMAGES_DIR`, `NUXT_EVENT_IMAGES_DIR`, `NUXT_SLEEVE_IMAGES_DIR` | Folders of the served images (under `data/images/` by default); in production, a persistent volume                                              |

In production, the server serves the built JS, CSS and `public/` files already compressed (gzip and brotli). Pages and API responses are not: put a reverse proxy that compresses them (Caddy `encode zstd gzip`, nginx `gzip on`) in front of it.

## Deployment

optcgrecords.com runs on a server updated with `npm run server:deploy` (code) and `npm run server:data` (database and images): see [docs/deployment.md](docs/deployment.md). To host the site in another way:

The [Dockerfile](Dockerfile) builds an image that holds only the built server (`.output`), run as a non-root user on port 3000. It does not apply the migrations nor load the data: both run from a checkout of the repository, before the new image starts.

1. **Build the image**: `docker build -t optcg-records .`
2. **Load the database**, only for a new or lost database, from a checkout holding an export (see [Getting started](#getting-started)), pointed at the production database:

   ```sh
   DATABASE_URL="postgresql://…" npm run seed -- data/exported-data/2026-12-26_14-30_database-images
   ```

   Only the migrations, for a release that changes the schema but not the data: `DATABASE_URL="postgresql://…" npx prisma migrate deploy`, then `npm run release-dates`, which gives the cards their release dates. The migrations are not run when the container starts: several instances starting together would run them at the same time.

3. **Start the container** with `DATABASE_URL`, `NUXT_ADMIN_TOKEN` and, behind a proxy or CDN, `NUXT_RATE_LIMIT_TRUST_PROXY=true` (see [Configuration](#configuration)). Mount the `data/images/` folder of the checkout (cards, DON!!, sets, events, sleeves) as a persistent volume on `/app/data/images`, as [deploy/compose.yml](deploy/compose.yml) does.
4. **Clear the API cache** if the server was already running during the seed: `DELETE /api/admin/cache` (see [Administration](docs/api.md#administration)).

## Interface languages

Interface text lives in [`i18n/locales/`](i18n/locales/), one JSON file per language. To add one, create `i18n/locales/<code>.json` with the same keys as `en.json`, then add it to `i18n.locales` in [`nuxt.config.ts`](nuxt.config.ts). A test checks that every language has all the keys and the same placeholders.

## Tests

```sh
docker compose up -d db
npx playwright-core install chromium   # once, for the e2e tests
npm run test
```

Four Vitest projects run one after the other: `unit` (pure functions), `db` (seed and export), `server` (the real Nuxt server called over HTTP) and `e2e` (smoke journeys in Chromium, each page checked with axe), against a separate test database. Details: [docs/testing.md](docs/testing.md). GitHub Actions runs lint, Prettier, typecheck, tests and the build on every push.

## Project layout

```text
app/          the website (pages, components, composables)
server/       the API and the image routes (Nitro)
shared/       Zod schemas and value lists shared by the site, the API and the scripts
prisma/       schema and migrations
scripts/      export and seed of the data, update of the production server
deploy/       containers and reverse proxy of the production server
i18n/         interface translations
data/         served images and exports (only the set and event images are in git)
docs/         detailed documentation
test/         unit, database, server and e2e tests, with their fixtures
```

## Documentation

- [docs/api.md](docs/api.md): the public API and how to clear its cache
- [docs/card-data.md](docs/card-data.md): card format, export and seed
- [docs/deployment.md](docs/deployment.md): the production server, its installation and its updates
- [docs/site.md](docs/site.md): the website and its accessibility
- [docs/testing.md](docs/testing.md): how the tests are organized

## Contributing

Work happens on `dev`: one branch per change, merged into `dev`, then `dev` goes into `main` through a pull request. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `chore:`…).

Found a mistake on a card, want content taken down as a rights holder, or have a suggestion? [Open an issue](https://github.com/BileulDevs/OPTCG-Records/issues).

## License

The source code is under the [MIT license](LICENSE). It does not cover the card names, texts, artwork, images and videos, which belong to their respective owners.
