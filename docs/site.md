# Site

Nuxt pages in [`app/`](../app/), styled with Tailwind CSS v4 (theme in [`app/assets/css/main.css`](../app/assets/css/main.css)). Interface text in English and French ([`i18n/locales/`](../i18n/locales/)), card data in English.

| Page                   | Contents                                                     |
| ---------------------- | ------------------------------------------------------------ |
| `/`                    | Introduction, search, figures                                |
| `/cards`               | Filterable, paginated list; the URL carries the filters      |
| `/cards/[code]`        | Page of a print (`?variant=p1`)                              |
| `/sets`                | Sets by product family                                       |
| `/sets/[code]`         | Cards of a set, paginated                                    |
| `/events/[code]`       | Cards of an event, one tab per pack                          |
| `/restrictions`        | Restrictions in force, then the lifted ones                  |
| `/restrictions/blocks` | Block rotation of the Standard Regulation and its exceptions |
| `/sleeves`             | Sleeve simulator                                             |
| `/api-docs`            | API documentation, generated from `/api/openapi.json`        |
| `/about`               | Non-affiliation, rights, API terms, personal data            |

Search and filters are `GET` forms: they also work without JavaScript.

## Accessibility

Checked on 2026-11-29 on these pages, the error page and the open filter panel:

- **Contrast**: every visible text was compared with its real background (semi-transparent backgrounds included) using the WCAG ratio; all reach AA (4.5:1, or 3:1 for large text). The lightest grey used for text is `slate-400`; `slate-500` is too pale on these backgrounds (3.7:1).
- **Keyboard**: "Skip to content" link, visible focus outline (`:focus-visible`, cyan) on links, buttons and tiles, cyan border on fields; the mobile filters button carries `aria-expanded`.
- **Screen readers**: `lang` set to the interface language, named navigation and forms, each field has its label; tile images have an empty `alt` (the name and number follow as text), the card page image is described.
- **Responsive**: no horizontal scrolling at 320, 375, 768 px and on desktop; filters fold behind a button below 768 px.
