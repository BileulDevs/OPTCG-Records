# Card data

Format fixed on 2026-11-28 from the official English card list. The counts below are those of the database on 2026-12-27: 8,236 prints in 68 sets. The reference schema is `CardInputSchema` in [`shared/schemas/card.ts`](../shared/schemas/card.ts); this document explains its choices.

## Where the data comes from

The database is the source of truth. Cards are no longer fetched from the web: a new card is entered by hand. The data was built from the official English list, TCGplayer, the French, Japanese and Chinese sites, and Cardmarket (DON!!); this document describes what it holds.

```text
npm run export-all [-- --images]    backup of the database (and the images)   data/exported-data/<yyyy-mm-dd_hh-mm>_database[-images]/
npm run seed -- <export folder>     database emptied, then reloaded from an export
```

See [Export and seed](#export-and-seed).

## One entry = one print

A card is identified by `code` + `artVariant`. The same code (for example `OP01-001`) exists in several prints:

| `artVariant` | Meaning                                       | Count |
| ------------ | --------------------------------------------- | ----: |
| `null`       | Base print                                    | 3,301 |
| `p1` … `p12` | Alternate art (parallel)                      | 2,832 |
| `r1`, `r2`…  | Reprint in another product (same card number) | 2,103 |

Variants follow our own numbering: for each card number, the `p` on one side and the `r` on the other are counted 1, 2, 3… without gaps, first the prints of the official list in its order, then those added from outside the list ([Prints outside the list](#prints-outside-the-list)) in theirs. Some prints in another language have their own series (`OP06-118_p1-FR`), see [Prints in other languages](#prints-in-other-languages). The English site skips numbers (`p3` then `p5`) and the images come from several sources: following its numbers no longer makes sense. Every variant has its base print.

A new print takes the next number of its series (`p` or `r`): existing numbers never move. So the numbers tell the prints apart, they do **not** give the release order: `OP01-016_p10` (Jump GIGA, spring 2023) came out before `OP01-016_p9` (EB-05, October 2026). `obtainedFrom` tells where a print comes from, and `releasedAt` when it came out.

The page of a card writes them `V` and `R` in its title, its breadcrumb and the text of its image: `OP01-005_p3` is "OP01-005 V3", `OP01-039_r3` is "OP01-039 R3".

A print can differ from its base:

- **special rarity**: 183 prints are `SP` or `TR` (see `specialRarities`);
- **block icon**: some reprints have another block than their base, including `X`;
- **text layout**: different line breaks (the structured `effects` stay the same).

So the text and stats of a variant are stored per print, not copied from the base.

## In the database

The Prisma model ([`prisma/schema.prisma`](../prisma/schema.prisma)) has these tables:

- **`CardSet`**: one set per code (`OP-01`, `P`, `TR`…), with its product name.
- **`Card`**: one row per print, attached to its set. The fields are those of the Zod schema below; `type` and `colors` are PostgreSQL enums, `effects` is JSON.
- **`Event`**: one event or collection per code (`CS-2024`, `PCC`), linked to its prints (many to many; see [Events](#events)).
- **`Restriction`** ([Banlist](#banlist)) and **`Sleeve`** (the official sleeves of the simulator).

The primary key of a card is its **id** (`id` = `OP01-001`, `OP01-001_p1`), the card number followed by our variant (see above). It can differ from the official site's, which skips numbers and differs by language (the manga Chopper is `EB01-006_p2` in English, `EB01-006_p1` in French). It sits next to `code` and `artVariant`: a unique constraint on `(code, artVariant)` would let two base prints through, since PostgreSQL treats two `null` as different. The `searchName` column serves the `q` search: the name in lower case, without accents or punctuation (`searchKey` in [`shared/search.ts`](../shared/search.ts)). The seed computes it; the API does not return it. There is no `verified` field: it was for reviewing OCR cards, dropped in v1.

## Fields

In the order of the API and the files: the print, the card, its text, what is specific to the print, then the provenance. The API adds `id` first and `image`, the path of the image on the site, before the provenance.

| Field              | Format                                                                                  | Special cases                                                                                                                                                                                                                                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `code`             | `OP01-001`, `P-001`, `OP17-DON01`                                                       | Promos have a number without a set (`P-001`). DON!! have no official number: `<set>-DON<nn>`.                                                                                                                                                                                                                                         |
| `set`              | `OP-01`, `ST-15`, `PRB-01`, `P`, `TR`, `WT100`                                          | Taken from the card number. An OP-01 card reprinted in a PRB stays in `OP-01`.                                                                                                                                                                                                                                                        |
| `type`             | `Leader`, `Character`, `Event`, `Stage`, `DON`, `Trophy`                                | `DON`: DON!! card, entered by hand (see below), shown as "DON!!" on the site. `Trophy`: tournament trophy card (see below).                                                                                                                                                                                                           |
| `colors`           | List, at least one                                                                      | 80 cards have several colours, all Leaders: 77 have two, 3 have six. Empty for a DON!!.                                                                                                                                                                                                                                               |
| `cost`             | Integer ≥ 0                                                                             | Absent (`null`) for Leaders, required otherwise. The official site shows "-" for the Events with cost 0: they are **0**.                                                                                                                                                                                                              |
| `life`             | Integer                                                                                 | Leaders only (the site puts it in the "Cost" box).                                                                                                                                                                                                                                                                                    |
| `power`, `counter` | Integer or `null`                                                                       | No power for Events and Stages; some Characters have no counter.                                                                                                                                                                                                                                                                      |
| `attributes`       | List                                                                                    | `?` is printed on Imu (OP13-079) and Saint Gunko (OP18-065). A few cards have two attributes.                                                                                                                                                                                                                                         |
| `traits`           | List                                                                                    | Original case kept (proper names: `SMILE`, `FILM`).                                                                                                                                                                                                                                                                                   |
| `effectText`       | Official text or `null`                                                                 | `null` for a card without text (vanilla).                                                                                                                                                                                                                                                                                             |
| `effects`          | One entry per ability                                                                   | See below.                                                                                                                                                                                                                                                                                                                            |
| `keywords`         | `Blocker`, `Rush`, `Rush: Character`, `Double Attack`, `Banish`, `Unblockable`          | Permanent keywords only, without their reminder text. A keyword granted by an effect ("gains [Rush]") stays in the effect's text.                                                                                                                                                                                                     |
| `trigger`          | Text or `null`                                                                          | Without the `[Trigger]` prefix.                                                                                                                                                                                                                                                                                                       |
| `rarity`           | `L C UC R SR SEC P`, for a DON!! `STANDARD GOLD FOIL PROMO`, for a trophy card `TROPHY` | Rarity of the card, the same on all its prints: an SP of an SR card is `SR`. A DON!!'s rarity is its version.                                                                                                                                                                                                                         |
| `specialRarities`  | List of `SP TR MANGA TROPHY`, in that order                                             | Rarities of the print on top of the card's (shown "SR / SP"), possibly several (`OP05-119_p5` is SP and Manga). The official list gives `SP CARD` or `TR` as the rarity: those values go here, and the rarity is the base print's. `MANGA` and `TROPHY` (the trophy version of a card) are set by hand. API filter `rarity=SP` (AND). |
| `block`            | `"1"` to `"9"` or `"X"`                                                                 | Text, since some cards show `X`. `null` for a DON!!, a trophy card and the `P-000` and `P-0000` promos.                                                                                                                                                                                                                               |
| `artists`          | List                                                                                    | Illustrators credited on the print, in printed order; empty list while unknown. Read on the cards (see [Illustrators](#illustrators)). API filter `artist` (contains, case-insensitive).                                                                                                                                              |
| `obtainedFrom`     | List of products                                                                        | Where the print came out, never empty; each entry leads to a page (see [Where a print comes from](#where-a-print-comes-from)).                                                                                                                                                                                                        |
| `events`           | Event codes                                                                             | Events the print is a prize or a pack of (`CS-2024`); empty for most. See [Events](#events). API filter `event`.                                                                                                                                                                                                                      |
| `releasedIn`       | Set codes (computed)                                                                    | Sets the print came out in other than the set of its number, read at the end of the `obtainedFrom` products (`[EB-05]`, and both sets of a combined booster `[OP14-EB04]`). Computed when the card is written, not returned by the API: it serves the `includeReleased` filter.                                                       |
| `releasedAt`       | Day, or month alone (computed)                                                          | When the print came out: the earliest date of its `obtainedFrom` products, promos included; `null` if unknown (see [When a print came out](#when-a-print-came-out)).                                                                                                                                                                  |
| `sourceUrl`        | https URL or `null`                                                                     | Link to the card on the official list. The site has no page per card: it is a search by number (`/cardlist/?freewords=OP01-001`), which shows the print and its variants. `null` for a card entered by hand and absent from the site.                                                                                                 |
| `sourceImageUrl`   | Absolute https URL                                                                      | Where the image was found, `null` if unknown. Without the site's `?261124` cache-busting parameter, common to all images.                                                                                                                                                                                                             |

## Characters

No column holds the characters of a card: they are read from its name, by [`server/utils/character-names.ts`](../server/utils/character-names.ts), so a new card joins its characters by itself and a new name makes a new character.

- **Leaders and Characters**: every name of the card counts, "Ace & Newgate" is a card of Portgas.D.Ace and of Edward.Newgate.
- **DON!!**: every known name among the words of its own, "DON!! (Kumamoto 2026 Zoro)" is a DON!! of Roronoa Zoro. Those of the zodiac are left out: their dragon is not Monkey.D.Dragon.
- **Sleeves**: the names of `character`, whole: "Big Mom Pirates" is not Charlotte Linlin.
- **Events and Stages**: none, until `SHOWN_ON` says so.

Two tables complete the names:

- `OTHER_NAMES`: the other names of a character (short name, Wano name, disguise), so that Zoro-Juurou and Sogeking have no page of their own. **A new short name goes there** (a DON!! or a card "… & Ace" that says "Ace" and not "Portgas.D.Ace").
- `SHOWN_ON`: the characters of a card number or a sleeve whose name does not tell them, such as Lucy (Luffy, then Sabo). An Event can be given to a character there.

The result is cached for an hour, like the API responses that use it.

## Structured effects

```json
{
  "timing": "whenAttacking",
  "don": 1,
  "turn": "yours",
  "oncePerTurn": true,
  "text": "K.O. up to 1 of your opponent's Characters with a cost of 3 or less."
}
```

- `timing`: `passive` (no trigger tag: a continuous effect or a trigger written out in words), `onPlay`, `whenAttacking`, `activateMain`, `main`, `counter`, `onKO`, `endOfYourTurn`, `onYourOpponentsAttack`, `onBlock`, `trigger`.
- `don`, `turn` (`yours` / `opponents`) and `oncePerTurn` appear only when they apply.
- The site sometimes runs two abilities together on one line (`…your Leader.[On Your Opponent's Attack] …`): they are split.
- The `•` options of a "Choose one:" and the reminder text of a granted keyword stay in the ability before them.
- A card name in brackets in the text (`[Monkey.D.Luffy]`) is not a tag.

## Trophy cards

The trophy cards given to tournament winners (the Flame-Flame Fruit Coliseum fruit…) are not playable and have no official number. They are entered by hand, with type `Trophy`, rarity `TROPHY` and no stats (no cost, power, counter, trigger or block). They form their own set, `TR` ("Trophy Cards"), numbered `TR-001`, `TR-002`… apart from the promos (the sets page lists it with them, under "Promos & rewards"), so as not to take a number Bandai might later give a promo. The versions of one trophy (one per region) are variants: `TR-001_p1`.

## DON!! cards

The official list has no DON!!. They come from a hand-made extraction of Cardmarket pages. A DON!! in the database:

```json
{
  "code": "PRB01-DON15",
  "artVariant": "p2",
  "name": "DON!! (Lucci)",
  "type": "DON",
  "rarity": "STANDARD",
  "language": "JP",
  "colors": [],
  "cost": null,
  "life": null,
  "power": null,
  "counter": null,
  "attributes": [],
  "traits": [],
  "keywords": [],
  "effects": [{ "timing": "passive", "turn": "yours", "text": "+1000" }],
  "trigger": null,
  "effectText": "Your Turn +1000",
  "block": null,
  "sourceImageUrl": null,
  "set": "PRB-01",
  "obtainedFrom": ["-ONE PIECE CARD THE BEST- [PRB-01]"],
  "sourceUrl": null
}
```

Rules:

- **One card per artwork**: entries with the same name (without "(V.n)") and the same set are the prints of one DON!!, numbered `<set>-DON<nn>` in alphabetical order (`OP17-DON01`…). Its prints are variants: the English one first, then the Japanese and Chinese ones (`PRB01-DON15`, `_p1`, `_p2`). An artwork that exists only in Japanese has its Japanese version as its base.
- **Language** (`language`, a field of every card, `EN` by default): the one printed on the card, `JP` or `CN` when there is no English picture; `FR`, `JP` or `CN` for [prints in other languages](#prints-in-other-languages). The list shows every print, each as a tile (with a language badge when not English); a card's page lists its prints with their version and language.
- **Version** (`rarity`): the base print is `STANDARD` (`PROMO` for promos), its other prints `FOIL` or `GOLD` (gold border). Each of the 30 DON!! of PRB-01 and of PRB-02 has the three. A new version is added to `DON_RARITIES` in [`shared/card-values.ts`](../shared/card-values.ts).
- **Set**: the Cardmarket code (`OP17` → `OP-17`, `PRB01-JP` → `PRB-01`, promos `OPPR`, `STP`, `UP`, `DEMO` → `P`), unless the name cites one (`EB04 - Egghead` → `EB-04`). So `/api/cards?set=OP-17` and `/sets/OP-17` include OP-17's DON!!; `type=DON` isolates them, `rarity=GOLD` filters one version.
- **Name**: `DON!! (<subject>)`, without set codes (`DON!! (Lucci)`); a set DON!! carries the set's name (`DON!! (OP-16)`, `DON!! (Promo)`). The search `q=lucci` finds it.
- **Text**: "Your Turn +1000", as printed (`effectText`, and a structured effect `Your Turn` / `+1000`); "+2000" on `P-DON54`. **Nothing else**: no colour, stat, attribute, trait, keyword, trigger or block; the schema checks it. Every field is still present in the API, empty (`null` or `[]`).
- **Images**: `data/images/don/<lang>/<SET>/<id>.webp` (for example `en/OP01/OP01-DON01.webp`, `jp/OP01/OP01-DON01.webp`), in WebP, served at `/images/don/<lang>/<id>` ([`server/routes/images/don/[lang]/[id].get.ts`](../server/routes/images/don/%5Blang%5D/%5Bid%5D.get.ts)). Their size varies with their source: 251 × 351 from Cardmarket, larger from the others.

## Prints in other languages

Some prints came out in one language only: the French, Japanese and Chinese sites list some that the English list lacks. They are in the database like the other prints, with their language: 49 French, 269 Japanese and 117 Chinese ones, DON!! aside.

- **Id**: `language` tells the language, not the id. Most of these prints follow the common numbering (`OP01-001_p3` is Japanese); the first ones entered carry the language as a suffix (`-FR`, `-JP`, `-CN`). Each site numbers its prints its own way: `OP06-118_p2` is the manga Zoro in English and a TR in French, hence that suffix, which can never meet an English id.
- **The rest** (English name, effect, stats, traits…) follows the base print of the same number. A number that exists only in Japanese (`P-087`, `WTL-001`) has its Japanese print as its base. The print joins the set of its number, and `obtainedFrom` (the English name of the booster it comes out in, Chinese `OPC-11` → `OP-11`) gives `releasedIn`.
- **Images**: 600 px WebP like the others (`OP06-118_p1-FR.webp`).

## Prints outside the list

The English list has no promos (Judge Packs, Regionals, Championship, Illustration Box…), no stamped pre-release cards ("Release Event", "Pre-Release") and lacks some decks. These prints were taken from TCGplayer:

- **Id**: `_r` for the same artwork as an existing print with a stamp or another finish, `_p` for another artwork, numbered after the list's variants.
- **The rest** follows the base print; `artists` and `obtainedFrom` (the TCGplayer product) are their own, `language` is `EN`. The card's link (`sourceUrl`) leads to TCGplayer.
- **Images**: transparent corners, with the rounding of the official images.

A card the list has no print of (a new number, like the Event Pack Vol. 9 promos) is entered in full from its TCGplayer page.

## Events

A championship season is an **event**, not a set: its prizes (regionals, finals, trophies) and its packs (Event Pack, Celebration Pack…) stay in the set of their number (`OP07-109_p6` is in `OP-07`), and are also linked to the event. The other places a promo comes from are events too. Their `kind` gives their group on the sets page:

- `TOURNAMENT`, "Championships & tournaments": what is received by playing or by coming. The championship seasons (`CS-2023`, `CS-2024`, `CS-25-26`, `CS-26-27`, shown by their years, a tab per season or per stage), the tournament and event packs (`TP`, `EP`), the release events (`RE`, `PR`), the store events (`SE`, `JE` in Japan and Asia, `CNE` in China), the conventions and collaborations (`CV`)…
- `PRODUCT`, "Boxes & collections": what is bought. The Premium Card Collections (`PCC`), the anniversary sets (`ANS`), the promotion packs (`PP`), the magazines (`MAG`), the deck sets (`DS`), the tins (`TINS`)…

The sets page shows the championship seasons first, newest first, then the pages with the most cards.

An event has a code (`CS-YYYY` or `CS-YY-YY`, capitals for the others: `TP`, `PCC`), a name (`Championship -25-26-`, in the format of the official names), dates (`startDate`, `endDate`, regional finals included), a location (`location`, absent for a season played in several places), its poster in `data/images/events/` (`/images/events/CS-2024.webp`) and optional `packs`: `{ "name", "from", "image", "startDate", "endDate", "releasedAt", "productDates" }`, one tab per pack on its page, grouping its cards whose `obtainedFrom` cites one of the names in `from`; a stage of the event (a season, an anniversary) has its own visual and dates, which the page header shows while its tab is open; a product has its release day or month (`releasedAt`) instead. When the products of a tab came out on different dates, `productDates` gives the date of each one that is known (`{ "Pirates Party Vol.6": "2024-03" }`); it only serves to date the cards, the API does not return it. Its state (upcoming, ongoing, over) is not stored: the API computes it from the dates. A card is linked to the events it is a prize or a pack of; an added print does not inherit those of its base print.

### Where a print comes from

`obtainedFrom` is free text, with one rule: **every entry leads to a page**. Either it ends with the code of a known set (`-ROMANCE DAWN- [OP01]`), or it is in the `from` of a pack of one of the print's events. A Double Pack does both: `Double Pack Set Vol.13 [OP-18]` opens its own tab, and the code of its boosters puts its DON!! in the OP-18 set too. A vague entry ("Promotion card") is not allowed: the product or the event is looked up first.

An entry can be in several packs: an Event Pack was also given at the regionals. The link of the card page opens the pack with the fewest entries, which says the most ([`event-link.ts`](../app/utils/event-link.ts)).

A product that reprints a card without any change adds its name to `obtainedFrom` of the existing print, not a new print.

### When a print came out

`releasedAt` is the earliest date of the products of the print. It is text: a day (`2023-11-24`), or a month alone (`2023-02`) when the day is not known. The database refuses anything else. A date is written once, with the product or the set, never on a card: [`shared/release-dates.ts`](../shared/release-dates.ts) works it out. The date of a product is the first of these that is known:

1. its own date, in the `productDates` of its tab;
2. the release date of the set it names. A combined booster takes the first one: the `EB04` cards of `-ADVENTURE ON KAMI'S ISLAND- [OP15-EB04]` came out with OP-15, after the EB-04 set;
3. `releasedAt` of its tab;
4. the first day of its tab (`startDate`), or of the event when it has no tab: a prize can be won from that day. It is never before the release of the set of its number, as some seasons started before that set.

A product that is in several tabs takes the earliest date of each step. Between a month alone and a day of that month, the day is kept: it says more.

A product without a known date gives none, and a print whose products are all in that case has `null`: the date of another print of the same number says nothing about it.

One date can change those of hundreds of cards, so they are all worked out again each time. The seed does it. After a change made straight in the database (a card, a set or an event), run `npm run release-dates`.

## Manual corrections

The official list had a few errors, corrected in the database:

| Print         | Error on the site                                       | Correction                     |
| ------------- | ------------------------------------------------------- | ------------------------------ |
| `ST11-005`    | Japanese trait `音楽` (its variants p1 and p2: `Music`) | `traits: ["Music", "FILM"]`    |
| `EB01-023_p1` | 8000 power and 1000 counter, unlike the other prints    | `power: 6000`, `counter: null` |

## Illustrators

The official list does not give the illustrators: they were read on the cards, in printed order. A print without a credit keeps an empty list: that is the case of artwork taken from the manga or the anime (the first Leaders and Characters, many Events and Stages).

## Evolving the format

A new set can bring a new rarity, keyword or effect tag: the schema then rejects the card. Add the value to the lists in [`shared/card-values.ts`](../shared/card-values.ts).

## Banlist

The `Restriction` table holds the official list of restrictions, from the official site's announcements (`sourceUrl` link on each entry), validated by `shared/schemas/restrictions.ts`.

- `kind`: `BANNED` (not allowed in a deck), `RESTRICTED` (at most `maxCopies` copies; no card today) or `PAIR` (the two cards of `cardCodes` cannot be in the same deck). A card linked to several others gives one pair per entry.
- `cardCodes`: card numbers, without a variant suffix: the restriction applies to every print.
- `effectiveFrom`: English (global) date it takes effect; `liftedAt`: date it was lifted, absent while the restriction applies. Lifted entries stay for the history.

## Block rotation

Every April 1, the oldest block leaves the Standard Regulation ([announcement](https://en.onepiece-cardgame.com/topics/013.php)). Nothing is stored: `shared/block-rotation.ts` computes the season from the date, and the rest from the `block` of each print.

- A reprint with an updated block counts for all the prints of its card number: the older ones are legal again. Bandai updates blocks since block 4, so a reprint as block 2 or 3 (the 1st Anniversary Set) does not count, nor does a trophy card.
- A card with a block `X` print, or a character with a `MANGA` (Super Parallel) print, never rotates.

So `block` must be the number **printed on that image**, reprints included. The card list of the official site is not reliable for it: it says 1 for the OP-05 cards, which print 2, and gives a reprint the block of the original card. The result was compared with the [official list of exceptions](https://en.onepiece-cardgame.com/rules/blockicon-card/) on 2026-12-16: same 56 card numbers.

## Test dataset

[`test/fixtures/seed/`](../test/fixtures/seed/) is an export (in the `npm run export-all` format) of 12 real prints over 5 sets, and two events. They cover the special cases:

| Print(s)                  | Case                                |
| ------------------------- | ----------------------------------- |
| `OP01-001`, `OP01-001_p1` | Leader and its parallel variant     |
| `OP01-006`, `OP01-006_r1` | Reprint                             |
| `OP01-037`                | Character with counter and trigger  |
| `OP02-068`                | Event with cost 0 ("-" on the site) |
| `OP02-024`                | Stage                               |
| `EB01-023`, `_p1`, `_p2`  | Variant corrected by hand           |
| `ST11-005`                | Base card corrected by hand         |
| `P-001`                   | Promo, with the date of its product |

The `db` tests ([`test/db/`](../test/db/)) load this dataset into a separate database, `TEST_DATABASE_URL` (see `.env.example`), never the development database: `loadFixtures()` runs the real seed, plus a test's own banlist or sleeves. The database is created and migrated when the tests start; locally, only the Docker container needs to run. CI starts a PostgreSQL service for these tests.

## Images

The official site serves its images with `Cross-Origin-Resource-Policy: same-site`: browsers refuse to show them on another domain. So the site serves its own, without an external service.

- The folder is `NUXT_IMAGES_DIR` (by default `data/images/cards`, ignored by git), sorted by language then set: `<lang>/<SET>/<id>.webp`, for example `en/OP01/OP01-001_p1.webp` or `fr/OP06/OP06-118_p1-FR.webp` (`imageFile` in [`shared/card-values.ts`](../shared/card-values.ts)). A print has one image per language it is known in, listed in `imageLanguages` and `images` by the API; `language` in the database is the one shown first. An image is in WebP (quality 80, ~115 KB), 600 px wide or less when its source is smaller; DON!! keep their size. In production it is a persistent volume: back it up with `npm run export-all -- --images`.
- The site serves only these WebP, at `/images/cards/<lang>/<id>.webp` ([`server/routes/images/cards/[lang]/[file].get.ts`](../server/routes/images/cards/%5Blang%5D/%5Bfile%5D.get.ts)), the language in lower case (`en`, `fr`, `jp`, `cn`), with a 30-day browser cache. A missing image answers 404 and the page shows "Image unavailable".
- The images of the official list carry a "SAMPLE" watermark.
- Sleeves are in `data/images/sleeves`, as 600×838 WebP.

## Export and seed

`npm run export-all` ([`scripts/export-all.ts`](../scripts/export-all.ts)) backs up the database, and the images if asked, to `data/exported-data/<yyyy-mm-dd_hh-mm>_database[-images]/` (ignored by git; `-2`, `-3`… for another export the same minute):

- `cards-data/<SET>.json`: the cards, one list per set, in the `CardInputSchema` format (without the database-only columns: `id`, `setId`, `searchName`, `releasedIn`, `releasedAt`, dates), sorted by id, with the codes of their events.
- `cards-data/sets.json`, `events.json`, `banlist.json`, `sleeves.json`: the other tables, dates as `yyyy-mm-dd`.
- `images/cards`, `don`, `sets`, `events`, `sleeves`, with `npm run export-all -- --images` only: a copy of the server's image folders (`NUXT_IMAGES_DIR`… as in `nuxt.config.ts`, by default `data/images/*`); a missing folder is reported and skipped. With all the images, the export weighs a little under 2 GB.

`npm run seed -- <export folder>` ([`scripts/seed.ts`](../scripts/seed.ts), [`scripts/seed-data.ts`](../scripts/seed-data.ts)) does the reverse, for a new or lost database:

1. reads the whole export and validates it (shared schemas, each print once, every set and event it cites present): an invalid export touches nothing;
2. applies the migrations;
3. empties the `Card`, `CardSet`, `Event`, `Restriction` and `Sleeve` tables, then loads the export's and works out the release date of each card, in a single transaction: on error, the database stays as it was;
4. copies the export's `images/` folders into the server's image folders, if it has any;
5. clears the development API cache.

An export made before 2026-12-15 has no `events.json`: it loads without events. One made before 2026-12-26 also holds the products of the sets, since removed: they are skipped. An export followed by a seed gives back the same database (checked table by table, card ↔ event links included).
