# Site

Nuxt pages in [`app/`](../app/), styled with Tailwind CSS v4 (theme in [`app/assets/css/main.css`](../app/assets/css/main.css)). Interface text in English and French ([`i18n/locales/`](../i18n/locales/)), card data in English.

| Page                    | Contents                                                     |
| ----------------------- | ------------------------------------------------------------ |
| `/`                     | Introduction, search, figures                                |
| `/cards`                | Filterable, paginated list; the URL carries the filters      |
| `/cards/[code]`         | Page of a print (`?variant=p1`)                              |
| `/sets`                 | Sets by product family                                       |
| `/sets/[code]`          | Cards of a set, paginated                                    |
| `/sets/[code]/products` | Products containing boosters of the set                      |
| `/events/[code]`        | Cards of an event, one tab per pack                          |
| `/restrictions`         | Restrictions in force, then the lifted ones                  |
| `/restrictions/blocks`  | Block rotation of the Standard Regulation and its exceptions |
| `/sleeves`              | Sleeve simulator                                             |
| `/api-docs`             | API documentation, generated from `/api/openapi.json`        |
| `/api-docs/swagger`     | Swagger UI, to try the API                                   |
| `/about`                | Non-affiliation, rights, API terms, personal data            |

Search and filters are `GET` forms: they also work without JavaScript.

## Accessibility

Checked on 2026-12-16 with axe (WCAG 2.1 A and AA rules) on these pages and the error page. Two pages have violations left: `/sleeves` (the card buttons' labels do not contain their visible text) and `/api-docs/swagger` (inside Swagger UI itself).

- **Contrast**: the text colours are the theme tokens `shell`, `muted` and `faint` on the dark `page` and `raised` backgrounds, with `yolk` as the accent. One exception, on purpose: the white text of the orange `[Blocker]` tag (2.9:1), which matches the printed cards.
- **Keyboard**: "Skip to content" link, visible focus outline (`:focus-visible`, `yolk`) on links, buttons and tiles, `yolk` border on fields; the mobile filters button carries `aria-expanded`.
- **Screen readers**: `lang` set to the interface language, named navigation and forms, each field has its label; tile images have an empty `alt` (the name and number follow as text), the card page image is described.
- **Responsive**: no horizontal scrolling at 375, 768 and 1280 px, nor at 320 px except on `/restrictions`; filters fold behind a button below 1024 px.
