# Site

Nuxt pages in [`app/`](../app/), styled with Tailwind CSS v4 (theme in [`app/assets/css/main.css`](../app/assets/css/main.css)). Interface text in English, French and Japanese ([`i18n/locales/`](../i18n/locales/)), card data in English.

| Page                   | Contents                                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `/`                    | Introduction, search, figures                                                                                           |
| `/cards`               | Filterable, paginated list; the URL carries the filters                                                                 |
| `/cards/[code]`        | Page of a print (`?variant=p1`)                                                                                         |
| `/sets`                | Sets by product family, then the events and the collections                                                             |
| `/sets/[code]`         | Cards that came out in a set, paginated; `?all=true` adds the versions of its cards released elsewhere                  |
| `/events/[code]`       | Cards of an event or a collection, one tab per pack (`?pack=`)                                                          |
| `/characters`          | Every character as a tile, those that have the most versions first, 60 per page (`?page=`); `?q=` searches a name       |
| `/characters/a-z`      | The same characters as a list of names, by letter; `?q=` too                                                            |
| `/characters/[name]`   | Leaders, cards (paginated), DON!! and sleeves of a character; its other names lead there (`/characters/zoro`)           |
| `/restrictions`        | Restrictions in force, then the lifted ones                                                                             |
| `/restrictions/blocks` | Block rotation of the Standard Regulation and its exceptions                                                            |
| `/decklist`            | Deck builder and its preview; the URL carries the deck (`?deck=`); pastes a simulator list, makes a picture of the deck |
| `/decklist/check`      | Deck check for Standard or Extra (`?deck=`, `?format=`): outlines what breaks a rule or is too recent                   |
| `/decklist/mine`       | Decks of the visitor, kept in their browser (`localStorage`): to open, copy or delete                                   |
| `/sleeves`             | Sleeve simulator                                                                                                        |
| `/api-docs`            | API documentation, generated from `/api/openapi.json`                                                                   |
| `/api-docs/changelog`  | Past changes of the API, by day                                                                                         |
| `/api-docs/swagger`    | Swagger UI, to try the API                                                                                              |
| `/about`               | Non-affiliation, rights, API terms, personal data                                                                       |

Search and filters are `GET` forms: they also work without JavaScript.

The link preview of a deck shows its Leader and its two strongest cards, never its name, which anyone can write in a link.

The characters are read from the names of the cards, see [card-data.md](card-data.md#characters). The page of a character that has a single card and nothing else is left out of the search engines (`noindex`) and of the sitemap: it repeats the page of that card.

The site can be installed as an app: [`manifest.webmanifest.ts`](../server/routes/manifest.webmanifest.ts) gives the browsers its name, colours and icons ([`public/icons/`](../public/icons/)); an iPhone takes `apple-touch-icon.png` instead. There is no service worker, so it still needs a connection.

## Accessibility

Checked on 2026-12-16 with axe (WCAG 2.1 A and AA rules) on these pages and the error page. One has violations left: `/api-docs/swagger`, inside Swagger UI itself.

- **Contrast**: the text colours are the theme tokens `shell`, `muted` and `faint` on the dark `page` and `raised` backgrounds, with `yolk` as the accent. One exception, on purpose: the white text of the orange `[Blocker]` tag (2.9:1), which matches the printed cards.
- **Keyboard**: "Skip to content" link, visible focus outline (`:focus-visible`, `yolk`) on links, buttons and tiles, `yolk` border on fields; the mobile filters button carries `aria-expanded`.
- **Screen readers**: `lang` set to the interface language, named navigation and forms, each field has its label; tile images have an empty `alt` (the name and number follow as text), the card page image is described.
- **Responsive**: no horizontal scrolling at 320, 375, 768 and 1280 px; filters fold behind a button below 1024 px.
