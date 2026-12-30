# Tests

```sh
docker compose up -d db   # PostgreSQL, test database included
npx playwright-core install chromium   # once, for the e2e tests
npm run test           # unit, then db, then server, then e2e
```

`TEST_DATABASE_URL` must be set (see `.env.example`). The test database is created and migrated at startup, then emptied and reloaded by the seed with the dataset of [`test/fixtures/seed/`](../test/fixtures/seed/) (12 prints, 5 sets; see [card-data.md](card-data.md#test-dataset)). It is never the development database: the helpers refuse to run if both URLs are the same.

## Vitest projects

| Project  | Folder         | What it tests                                                                                                                                                                                                                                                  |
| -------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unit`   | `test/unit/`   | Pure functions: schemas, export, block rotation, search, translations, errors, OpenAPI                                                                                                                                                                         |
| `db`     | `test/db/`     | Seed and export against the test database (every table, round trip, old exports without events)                                                                                                                                                                |
| `server` | `test/server/` | The real Nuxt server (production build) on the test database, called over HTTP                                                                                                                                                                                 |
| `e2e`    | `test/e2e/`    | Smoke journeys in Chromium (home, filters, card page, set page and its switch, characters, sleeves, deck builder, API documentation, banned pairs and deck check on a small screen, 404), each page run through axe (serious or critical WCAG A/AA violations) |

The projects run one after the other, and the `db`, `server` and `e2e` files one at a time, since they share the test database. In CI, a PostgreSQL service provides this database ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)).

## Routes covered by the `server` tests

| Route                                 | Nominal | 400 | 404 | 429 |
| ------------------------------------- | :-----: | :-: | :-: | :-: |
| `GET /api/cards`                      |    ✓    |  ✓  |     |     |
| `GET /api/cards/:code`                |    ✓    |  ✓  |  ✓  |     |
| `GET /api/sets`                       |    ✓    |     |     |  ✓  |
| `GET /api/sets/:code`                 |    ✓    |  ✓  |  ✓  |     |
| `GET /api/sets/:code/cards`           |    ✓    |  ✓  |  ✓  |     |
| `GET /api/events`                     |    ✓    |     |     |     |
| `GET /api/events/:code`               |    ✓    |  ✓  |  ✓  |     |
| `GET /api/events/:code/cards`         |    ✓    |  ✓  |  ✓  |     |
| `GET /api/characters`                 |    ✓    |     |     |     |
| `GET /api/characters/:name`           |    ✓    |     |  ✓  |     |
| `GET /api/restrictions/banlist`       |    ✓    |     |     |     |
| `GET /api/restrictions/blocks`        |    ✓    |     |     |     |
| `GET /api/sleeves`                    |    ✓    |     |     |     |
| `GET /api/sleeves/:slug`              |    ✓    |  ✓  |  ✓  |     |
| `GET /api/traits`, `GET /api/artists` |    ✓    |     |     |     |
| `GET /api/openapi.json`               |    ✓    |     |     |     |
| `GET /api/health`                     |    ✓    |     |     |     |
| Unknown `/api` route                  |         |     |  ✓  |     |

The only admin route, `DELETE /api/admin/cache`, is tested in [`sets.test.ts`](../test/server/sets.test.ts).

The 429 is tested on one route (with limits lowered to 3 and 2 requests): the counter is shared by all of `/api`, and the other routes go through the same middleware. `/api/health` is also tested with an unreachable database (503, without the cause). The `server` tests also check the error format, the 405, the cache headers (`ETag`, 304) and CORS.
