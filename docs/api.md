# API

Public read-only API, under `/api` (no version number). The fields of a card are described in [card-data.md](card-data.md).

## OpenAPI

The OpenAPI 3.1 description of every public route is served at [`/api/openapi.json`](http://localhost:3000/api/openapi.json): parameters, responses, errors and one `curl` example per route (`x-codeSamples`, read by Scalar, Redoc or Swagger UI). It is built in [`server/utils/openapi.ts`](../server/utils/openapi.ts): the card schema and the value lists (types, colours, rarities…) come from the shared Zod schemas, and a test checks that it describes every route of `server/api`. The examples use the host that serves the document; so this route is not cached.

Examples:

```sh
curl "http://localhost:3000/api/cards?color=Red&type=Leader&variant=none"
curl "http://localhost:3000/api/cards?q=luffy&sort=power&order=desc&limit=5"
curl "http://localhost:3000/api/cards/OP01-001?variant=p1"
curl "http://localhost:3000/api/sets"
curl "http://localhost:3000/api/sets/OP-01/cards?costMin=8"
```

The page `/api-docs/changelog` lists the past changes of the API, for those who already use it. A change that they can notice (a field, a parameter, a route, what a list holds) gets its line in [`changelog.vue`](../app/pages/api-docs/changelog.vue), on the day it goes online, and its message in each language.

## Cache and CORS

`/api` responses are cached by the server (`swr` rule of `routeRules` in [`nuxt.config.ts`](../nuxt.config.ts)):

- `Cache-Control: s-maxage=3600, stale-while-revalidate`: a response is served for an hour, then still served while it is recomputed in the background. After an `npm run seed`, which writes to the database without going through the server, call `DELETE /api/admin/cache` (otherwise the new data shows up within an hour at most).
- `ETag` and `Last-Modified`: a request with `If-None-Match` gets a `304` if the response has not changed.
- Each URL is cached separately, parameters included. An error is never cached.

CORS is open to every origin on `/api` only (`Access-Control-Allow-Origin: *`, `OPTIONS` preflight answered with 204); the site's pages do not send these headers.

Response times measured on 2026-11-28 on a local production build (full database, 30 requests per case, curl):

| Request                        | Uncached (median) | Cached (median) |
| ------------------------------ | ----------------: | --------------: |
| `/api/cards?limit=100`         |           10.6 ms |          1.6 ms |
| `/api/cards?q=luffy&color=Red` |            9.4 ms |          1.2 ms |
| `/api/cards/OP01-001`          |            3.1 ms |          1.0 ms |
| `/api/sets`                    |            2.7 ms |          1.0 ms |

## Rate limiting

Requests are counted per IP address, over a fixed one-minute window ([`server/middleware/1.rate-limit.ts`](../server/middleware/1.rate-limit.ts)):

| Path            | Default limit                        |
| --------------- | ------------------------------------ |
| `/api/**`       | 120 requests/minute                  |
| `/api/admin/**` | 20 requests/minute, separate counter |

- Each response carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` (seconds before the window ends). Responses served from the cache count too.
- Beyond the limit: `429` (`RATE_LIMITED`) with `Retry-After` in seconds.
- The calls the server makes to itself while rendering a page (`useFetch` in SSR) are not counted: they have no IP address. Under `nuxt dev`, no request has one (the development proxy hides it): the limit only applies to builds.
- The counters are in memory: they hold for a single server process and reset on restart. With several instances, a shared store will be needed.

Settings (`runtimeConfig.rateLimit`): `NUXT_RATE_LIMIT_MAX`, `NUXT_RATE_LIMIT_ADMIN_MAX`, `NUXT_RATE_LIMIT_WINDOW_SECONDS`. By default the IP is the connection's; `NUXT_RATE_LIMIT_TRUST_PROXY=true` reads it from `X-Forwarded-For`, to enable only behind a proxy or CDN that sets this header (otherwise a client can change IP at will). Only the last entry counts, the one the proxy adds: the earlier ones come from the client. This assumes a single proxy in front of the application.

## Administration

The public API is read-only. One route needs the admin token: `DELETE /api/admin/cache` clears every cached API response and answers `{ "cleared": <number of entries> }`. It is for after a write to the database made without the server, such as an `npm run seed`:

```sh
npm run seed -- data/exported-data/2026-12-26_14-30_database-images && curl -X DELETE -H "Authorization: Bearer $NUXT_ADMIN_TOKEN" http://localhost:3000/api/admin/cache
```

- The whole cache is cleared, not only one card's entries: a card appears on its page, in filtered lists, in its set and in the set counters. The cache is in memory, one per server process, and holds 64 MB at most: beyond, the responses read the longest ago leave it.
- The token is `NUXT_ADMIN_TOKEN` (`runtimeConfig.adminToken`, server side only, never sent to the browser); when empty, the admin API stays closed.
- Without a valid token: `401` (`UNAUTHORIZED`) with `WWW-Authenticate: Bearer`. The comparison runs in constant time, on SHA-256 digests, so the response time gives nothing away about the token.
- The admin rate limit (20 requests per minute) applies before the token check, which slows down guessing; responses are never cached.

## Errors

Every API error returns JSON in the same format:

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Invalid request parameters",
    "details": [
      { "path": "limit", "message": "Too big: expected number to be <=100" }
    ]
  }
}
```

| Status | `code`               | Case                                                                                          |
| -----: | -------------------- | --------------------------------------------------------------------------------------------- |
|    401 | `UNAUTHORIZED`       | Admin token missing or invalid (`/api/admin`)                                                 |
|    400 | `BAD_REQUEST`        | Invalid parameter; `details` lists each parameter at fault (`path` and `message`)             |
|    404 | `NOT_FOUND`          | Unknown card, variant, set, event, character or sleeve, or a `/api` route that does not exist |
|    405 | `METHOD_NOT_ALLOWED` | A method other than `GET`: the public API is read-only                                        |
|    429 | `RATE_LIMITED`       | Too many requests                                                                             |
|    500 | `INTERNAL_ERROR`     | Server error; the message is always "Internal server error", the cause stays in the logs      |

`details` is `null` except for a 400. The `ApiErrorBody` type is in [`shared/schemas/error.ts`](../shared/schemas/error.ts).

## `GET /api/cards/:code`

One print by its card number: the base print by default, or a variant with `?variant=`.

| Request                          | Response                         |
| -------------------------------- | -------------------------------- |
| `/api/cards/OP01-001`            | Base print `OP01-001`            |
| `/api/cards/OP01-001?variant=p1` | Alternate art `OP01-001_p1`      |
| `/api/cards/OP01-006?variant=r1` | Reprint `OP01-006_r1`            |
| `/api/cards/OP01-999`            | 404, unknown card                |
| `/api/cards/OP01-001?variant=p9` | 404, unknown variant             |
| `/api/cards/op01-1`              | 400, malformed number or variant |

The response has the card's fields (`set` is the set code), plus:

- `id`: id of the print (`OP01-001_p1`);
- `releasedAt`: when the print came out, the earliest date of its products (`obtainedFrom`): a day (`2023-11-24`), or its month alone (`2023-02`) when the day is not known; `null` if unknown (see [card-data.md](card-data.md#when-a-print-came-out));
- `image`: path of its image on the site, in its language (`/images/cards/en/OP01-001.webp`, `/images/don/en/OP01-DON01` for a DON!!). To show it elsewhere, put the address of the site before it. It is built from the id and the language, without looking at the disk;
- `sourceImageUrl`: where that image comes from, `null` when unknown. Browsers refuse to show those of the official site on another one (see [card-data.md](card-data.md#images));
- `variants`: variants of the same number, without the base print (`["p1", "p2"]`). Their numbers are our own and do not follow the release order: a `p4` can have come out before a `p2` (see [card-data.md](card-data.md));
- `characters`: the characters it shows, each with its `slug` and `name` (two for "Ace & Newgate"), an empty list for a card that shows none (see [`GET /api/characters`](#get-apicharacters));
- `prints`: every print of the number, base first, with `id`, `artVariant`, `rarity`, `specialRarities`, `language`, `image`, `imageLanguages` (the languages it has an image in) and `images` (the path of each: `{ "EN": "/images/cards/en/OP01-001.webp", "JP": "/images/cards/jp/OP01-001.webp" }`).

`id`, `releasedAt`, `image` and `sourceImageUrl` are also on every card of the lists.

The `CardResponse` type is in [`shared/schemas/card.ts`](../shared/schemas/card.ts).

## `GET /api/cards`

Every print (bases and variants), page by page, from the oldest to the newest, those without a release date last. A variant that came out later than its base print is further in the list.

| Parameter | Default | Values                |
| --------- | ------: | --------------------- |
| `page`    |       1 | Integer ≥ 1           |
| `limit`   |      20 | Integer from 1 to 100 |

```json
{
  "data": [
    { "id": "OP01-001", "code": "OP01-001", "artVariant": null, "…": "…" }
  ],
  "meta": { "page": 1, "limit": 20, "total": 8236 }
}
```

- Each item has the format of `/api/cards/:code`, without `variants`, `characters` nor `prints`.
- A page past the end returns `data: []`.
- An invalid value (`page=0`, `limit=101`, `limit=abc`) returns a 400 error (see [Errors](#errors)).

### Filters

All optional, combined with each other (AND) and with pagination; `meta.total` counts the filtered cards. A list is written `a,b` or by repeating the parameter (`color=Red&color=Green`); for `trait` and `artist`, only by repeating the parameter, since a comma is part of the name (`artist=Aidle Co., Ltd.`): for `attribute` and `trait`, the card must have every value (AND); for `color`, at least one, except for Leaders when rarity `L` is asked for (see `color`); for the others, at least one (OR).

| Parameter              | Example                   | Rule                                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `q`                    | `q=monkey d luffy`        | Search in the name, ignoring case, accents and punctuation (`Monkey.D.Luffy`, `Don’t` → `dont`), or the start of the id (`q=OP01-006`: the card and its variants, `q=op01`: the whole set)                                                                                                                                                     |
| `set`                  | `set=OP-01,ST-11`         | Set codes of the card number (`OP17-109_p1` is in OP-17)                                                                                                                                                                                                                                                                                       |
| `id`                   | `id=OP01-006,OP01-006_p1` | These prints only                                                                                                                                                                                                                                                                                                                              |
| `includeReleased`      | `includeReleased=true`    | With `set`: what came out in those sets: adds the prints of other numbers released in them, like the SP and reprints of an extra or premium booster (`OP17-109_p1` in EB-05), and leaves out the promos, prizes and later reprints of their numbers. `P`, `TR` and `WT100`, which have no product, keep their numbers released in no other set |
| `event`                | `event=CS-2024`           | Event codes: prizes and packs of a championship season (`CS-2024`) or a tournament series (`TP`), promos sold in boxes (`GC`); list of events: [`GET /api/events`](#get-apievents)                                                                                                                                                             |
| `type`                 | `type=Leader`             | `Leader`, `Character`, `Event`, `Stage`, `DON`, `Trophy`                                                                                                                                                                                                                                                                                       |
| `rarity`               | `rarity=SR,SEC`           | Rarities of the schema, and special rarities (`SP`, `TR`, `MANGA`, `TROPHY`) a print has on top of its card's. Ordinary rarities are an OR; special ones an AND, among themselves and with the others: `rarity=SR,SP` gives the SP of SR cards                                                                                                 |
| `color`                | `color=Red,Green`         | At least one of these colours. With type `Leader` in `type` (or rarity `L` in `rarity`), Leaders, the only multicolour cards, must have them all: `type=Leader,Character&color=Red,Green` gives the red and green Leaders, and the red or green Characters. A Leader is recognised by its type, whatever its rarity                            |
| `attribute`            | `attribute=Slash`         | All these attributes (AND): `Slash,Strike` gives the cards that have both                                                                                                                                                                                                                                                                      |
| `trait`                | `trait=Straw Hat Crew`    | All these traits, each matched as a trait containing the text, case-insensitive; list of traits: [`GET /api/traits`](#get-apitraits-and-get-apiartists)                                                                                                                                                                                        |
| `traitMatch`           | `traitMatch=any`          | With `trait`: `any` for the cards with at least one of the traits, `all` (default) for those with every one                                                                                                                                                                                                                                    |
| `suggestedFor`         | `suggestedFor=OP18-060`   | Cards of the colours of this Leader that share one of its traits (or one its text names), and those that its text or theirs looks for by name (above 5 of one name, only those of the set of the card that names it). Cards whose effects all ask for another Leader are left out. Empty when it is not a Leader                               |
| `character`            | `character=Luffy,Nami`    | Cards and DON!! of at least one of these characters, by slug (`monkey-d-luffy`) or by any name (`Luffy`, `Luffy-Tarou`), ignoring case and punctuation; with `type=DON`, their DON!! only. List of characters: [`GET /api/characters`](#get-apicharacters)                                                                                     |
| `artist`               | `artist=Oda`              | An illustrator of the card whose name contains this text, case-insensitive                                                                                                                                                                                                                                                                     |
| `timing`               | `timing=onPlay`           | At least one effect with one of these timings (`onPlay`, `whenAttacking`, `activateMain`, `counter`…); `trigger` includes the card's [Trigger]                                                                                                                                                                                                 |
| `keyword`              | `keyword=Blocker`         | At least one of these permanent keywords (`Blocker`, `Rush`, `Double Attack`…)                                                                                                                                                                                                                                                                 |
| `costMin`, `costMax`   | `costMin=3&costMax=5`     | Inclusive bounds; cards without a cost (Leaders) are excluded as soon as a bound is given                                                                                                                                                                                                                                                      |
| `powerMin`, `powerMax` | `powerMin=6000`           | Same for power                                                                                                                                                                                                                                                                                                                                 |
| `variant`              | `variant=none`            | `none`: base prints only; `p1`, `r1`…: that variant                                                                                                                                                                                                                                                                                            |

### Sorting

- `sort`: `release` (default), `added`, `rarity`, `id`, `name`, `cost`, `power` or `set`; `order`: `asc` (default) or `desc`. `release` sorts by the `releasedAt` of each print, promos included, then by number; with `desc`, the sets of a same day come in the order of the site (OP, EB, PRB, PEB, P, WT100, TR, ST), the latest of each family first (ST-38 before ST-37); a month alone comes before the days of that month, and the prints without a date come last in both orders. With a single `set` other than `P`, `TR` and `WT100`, whose prints did not come out together, `release` lists its cards by number, then the other numbers released in it (TR, reprints), then the SP. `added` sorts by the date the print was added to the site: `sort=added&order=desc&variant=none` gives the latest new cards. `rarity` goes from the most common to the rarest, a special rarity counting before the printed one: the DON!! cards (`STANDARD`, `PROMO`, `FOIL`, `GOLD`), then `P`, `C`, `UC`, `R`, `L`, `SR`, `SEC`, `SP`, `TR`, `MANGA` and `TROPHY`. `sort=rarity&order=desc` gives the rarest first and, within a rarity, the English prints first, then the highest variant numbers. `id` sorts by number, alphabetically (EB01 before OP01). `firstSet=OP-05` puts the cards of that set before all the others, each part in the order asked for.
- Ties are broken by `id`, so pages stay stable.
- With `cost` or `power`, cards without a value go to the end of the list.

An unknown value (`color=Pink`, `sort=price`) or inverted bounds (`costMin=5&costMax=3`) return 400. So does a list of more than 100 values.

## `GET /api/sets`

Every set, sorted by code, without pagination:

```json
[
  {
    "code": "EB-01",
    "name": "EXTRA BOOSTER -MEMORIAL COLLECTION- [EB-01]",
    "cardCount": 142,
    "releasedCount": 80,
    "allCount": 142,
    "releasedAt": "2024-05-03",
    "image": "/images/sets/EB-01.webp"
  }
]
```

- `name`: product name on the official list, `null` if unknown;
- `cardCount`: number of prints in the set, variants included. A card belongs to the set of its number (see [card-data.md](card-data.md));
- `releasedCount`: prints that came out in the set, the new artworks and reprints of other numbers included, without the promos, prizes and later reprints of its numbers (what `includeReleased=true` lists);
- `allCount`: prints of `cardCount` and `releasedCount` together (what `all=true` lists on `/api/sets/:code/cards`);
- `releasedAt`: English release date (`YYYY-MM-DD`), taken from the official site's product list; `null` if unknown (promos);
- `image`: path of the product image (`/images/sets/EB-01.webp`), taken from the official site's product list. Promos and trophy cards, which have no product, use the image of one of their cards (`/images/cards/en/P-033.webp`, `/images/cards/en/TR-001.webp`); `null` if there is none.

## `GET /api/sets/:code`

One set in the same format, for example `/api/sets/OP-01`. 404 if the set does not exist, 400 if the code is malformed.

## `GET /api/sets/:code/cards`

The prints of a set, with the pagination, filters, search and sorting of `GET /api/cards` (a `set` parameter is ignored). `includeReleased=true` keeps what came out in the set; `all=true` lists every print of its numbers, wherever it came out, plus those of other numbers released in it. 404 if the set does not exist.

## `GET /api/events`

The events (championship seasons, tournament series, and the collections promos are sold in: `CS-2024`, `TP`, `PCC`), sorted by code, without pagination:

```json
[
  {
    "code": "CS-26-27",
    "kind": "TOURNAMENT",
    "name": "Championship -26-27-",
    "startDate": "2026-03-21",
    "endDate": "2027-01-31",
    "state": "ongoing",
    "location": null,
    "cardCount": 120,
    "image": "/images/events/CS-26-27.webp",
    "packs": [
      {
        "name": "Season 1",
        "from": ["CS 26-27 Regionals Season 1", "Event Pack Vol.8", "…"],
        "cardCount": 84,
        "image": "/images/events/CS-26-27-S1.webp",
        "startDate": "2026-03-21",
        "endDate": "2026-09-19",
        "releasedAt": null,
        "state": "ended"
      },
      {
        "name": "Season 2",
        "from": ["CS 26-27 Regionals Season 2 Top 8", "Event Pack Vol.9", "…"],
        "cardCount": 71,
        "image": "/images/events/CS-26-27.webp",
        "startDate": "2026-08-01",
        "endDate": "2027-01-31",
        "releasedAt": null,
        "state": "ongoing"
      }
    ]
  }
]
```

- `kind`: `TOURNAMENT` for what is received by playing or by coming, `PRODUCT` for a box or a collection that is bought;
- `startDate`, `endDate`: first and last day (`YYYY-MM-DD`, inclusive), regional finals included; `null` while unknown;
- `state`: `upcoming`, `ongoing` (from `startDate` to `endDate` inclusive) or `ended`, computed on the day of the request, never stored; `null` if a date is missing;
- `location`: where the event takes place; `null` for a season played in several places;
- `cardCount`: prints linked to the event, variants included. They stay in the set of their number (see [card-data.md](card-data.md#events));
- `image`: path of the official poster; `null` if missing;
- `packs`: its packs, shown as tabs on its page; empty for an event shown as one block. `from` lists the `obtainedFrom` values of its prints, `releasedAt` is the release day (or month, `2024-06`) of a pack that is a product, `null` otherwise. A stage of the event (a season, an anniversary) has its own `image`, `startDate`, `endDate` and `state`, shown in the page header when its tab is open; they are `null` for a plain pack.

`GET /api/events/:code` returns one event in the same format (404 if it does not exist, 400 if the code is malformed); `GET /api/events/:code/cards` its prints, with the pagination, filters, search and sorting of `GET /api/cards` (an `event` parameter is ignored); `pack=<name>` keeps only the prints of one of its packs (400 for a pack it does not have).

## `GET /api/characters`

The characters that have a card, sorted by name, without pagination:

```json
[
  {
    "slug": "monkey-d-luffy",
    "name": "Monkey.D.Luffy",
    "otherNames": ["Lucy", "Luffy-Tarou", "Gear 5", "Nika", "Snakeman"],
    "cardCount": 382,
    "uniqueCount": 105,
    "donCount": 30,
    "sleeveCount": 18,
    "image": "/images/cards/en/OP05-119_p6.webp"
  }
]
```

- `otherNames`: its other names on cards, DON!! cards and sleeves, without its short name (`Luffy`);
- `cardCount`: prints of its cards, variants included; `uniqueCount`: its different cards (card numbers); `donCount`: prints of its DON!! cards, counted apart;
- `image`: picture of its best print.

A card with several names (`Ace & Newgate`) counts for each of its characters. The characters are read from the names, see [card-data.md](card-data.md#characters).

`GET /api/characters/:name` returns one character, by its slug or by any of its names (`luffy`); 404 if no card has that name. The response adds:

- `colors`: prints of its cards in each of its colours; a card of two colours counts in both;
- `firstReleasedAt`: `releasedAt` of its first card, promos included, still to come for a character that is not out yet; `null` if unknown;
- `highlights`: its five best prints, one per card number (`id`, `code`, `artVariant`, `name`, `type`, `language`, `image`): those it is alone on, in English when there is one, then by rarity (Manga, TR, SP, SEC…).

Its cards and its DON!! are in `/api/cards?character=<slug>`, its sleeves in `/api/sleeves?character=<slug>`.

## `GET /api/sleeves`

The official sleeves, newest first, without pagination; `character=Luffy,Nami` keeps those of at least one of these characters, as on `/api/cards`:

```json
[
  {
    "slug": "sleeve047-loki",
    "name": "OFFICIAL CARD SLEEVES 17 – Loki",
    "character": "Loki",
    "characters": [{ "slug": "loki", "name": "Loki" }],
    "releasedAt": "2026-12-18",
    "obtainedFrom": ["OFFICIAL CARD SLEEVES 17"],
    "sourceUrl": "https://en.onepiece-cardgame.com/products/sleeve047.html",
    "image": "/images/sleeves/sleeve047-loki.webp",
    "card": "OP17-119_p3"
  }
]
```

`character` is who or what the art shows, as text; `characters` the characters it names, empty for a crew, a fruit or a pattern. `card` is the id of the highest print of the character, the one the simulator shows first; `null` if no card has that name.

`GET /api/sleeves/:slug` returns one sleeve in the same format; 404 if it does not exist.

## `GET /api/traits` and `GET /api/artists`

Every trait printed on a card, and every credited illustrator, without duplicates, sorted ignoring case. They feed suggestions for the `trait` and `artist` filters (a few hundred names, without pagination).

```json
["FILM", "Fish-Man", "Impel Down", "Land of Wano", "…"]
```

## `GET /api/restrictions/banlist`

The official list of restrictions, without pagination: those in force first, newest to oldest, then the lifted ones, for the history. A restriction applies to every print of its card numbers.

```json
[
  {
    "kind": "PAIR",
    "cards": [
      {
        "code": "EB05-001",
        "name": "Jewelry Bonney",
        "type": "Character",
        "colors": ["Red"],
        "image": "/images/cards/en/EB05-001.webp"
      },
      {
        "code": "OP13-001",
        "name": "Monkey.D.Luffy",
        "type": "Leader",
        "colors": ["Red", "Green"],
        "image": "/images/cards/en/OP13-001.webp"
      }
    ],
    "maxCopies": null,
    "effectiveFrom": "2026-11-27",
    "liftedAt": null,
    "sourceUrl": "https://en.onepiece-cardgame.com/news/restriction-2611.html"
  }
]
```

- `kind`: `BANNED` (not allowed in a deck), `RESTRICTED` (at most `maxCopies` copies) or `PAIR` (the two cards cannot be in the same deck);
- `cards`: the card, or both cards of a pair, described by their base print; `name` and `type` are `null` for a number missing from the database;
- `effectiveFrom`: English date it takes effect (`YYYY-MM-DD`); `liftedAt`: date it was lifted, `null` while the restriction applies;
- `sourceUrl`: official announcement.

See [card-data.md](card-data.md#banlist).

## `GET /api/restrictions/blocks`

The block rotation of the Standard Regulation: the current season, the blocks and their sets, and the cards that stay legal once their block has left. Everything is computed from the date and the block printed on each card.

```json
{
  "season": {
    "from": "2026-04-01",
    "until": "2027-03-31",
    "blocks": [2, 3, 4, 5]
  },
  "blocks": [
    {
      "block": 1,
      "allowedUntil": "2026-03-31",
      "sets": ["OP-01", "OP-02", "…"]
    }
  ],
  "exceptions": [
    {
      "code": "OP01-016",
      "name": "Nami",
      "type": "Character",
      "colors": ["Red"],
      "image": "/images/cards/en/OP01-016.webp",
      "block": "1",
      "treatedAs": "X"
    }
  ]
}
```

- `season.blocks`: block numbers allowed, on top of `X`;
- `blocks`: every block up to this season, its last day and its sets (without the reprint sets, which mix several blocks);
- `exceptions`: every print of the card number is legal; `block` is the oldest block it prints, `treatedAs` the block it counts as: `X` never rotates, a number leaves with that block.

See [card-data.md](card-data.md#block-rotation).

## `GET /api/health`

For monitoring and automatic restarts: `200` `{ "status": "ok", "database": "ok" }` if the application and the database respond, `503` `{ "status": "error", "database": "unreachable" }` if the database does not respond within 2 seconds. The loss of the database is written to the application log with its cause (see [deployment.md](deployment.md#application-log)), never to the response. This route is not cached (`Cache-Control: no-store`) but counts toward the rate limit.
