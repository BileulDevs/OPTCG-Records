// GET /sitemap.xml: the site pages, every set, event, character and print with its picture (about
// 9,000 URLs, well under the 50,000 a sitemap may hold). Built from the database, then cached
// (nuxt.config.ts).
// Not /api-docs/swagger nor /decklist/mine: their content is only rendered in the browser.
import { cardImageUrl } from '#shared/card-values'
import { isIndexed } from '#shared/character'

const PAGES = [
  '/',
  '/cards',
  '/sets',
  '/characters',
  '/characters/a-z',
  '/decklist',
  '/decklist/check',
  '/sleeves',
  '/restrictions',
  '/restrictions/blocks',
  '/api-docs',
  '/api-docs/changelog',
  '/about',
]

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export default defineEventHandler(async (event) => {
  const site = siteUrl(event)
  const [sets, events, characters, cards] = await Promise.all([
    prisma.cardSet.findMany({
      select: { code: true, updatedAt: true },
      orderBy: { code: 'asc' },
    }),
    prisma.event.findMany({
      select: { code: true, updatedAt: true },
      orderBy: { code: 'asc' },
    }),
    allCharacters(),
    prisma.card.findMany({
      select: {
        id: true,
        code: true,
        artVariant: true,
        type: true,
        language: true,
        updatedAt: true,
      },
      orderBy: { id: 'asc' },
    }),
  ])
  const byCode = Map.groupBy(cards, ({ code }) => code)
  const lastChange = (codes: string[]) =>
    codes
      .flatMap((code) => byCode.get(code) ?? [])
      .map(({ updatedAt }) => updatedAt)
      .sort((a, b) => Number(b) - Number(a))[0] ?? null
  const entries: { path: string; updatedAt: Date | null; image?: string }[] = [
    ...PAGES.map((path) => ({ path, updatedAt: null })),
    ...sets.map((s) => ({
      path: `/sets/${s.code}`,
      updatedAt: s.updatedAt,
    })),
    ...events.map((e) => ({
      path: `/events/${e.code}`,
      updatedAt: e.updatedAt,
    })),
    ...characters.filter(isIndexed).map((c) => ({
      path: `/characters/${c.slug}`,
      updatedAt: lastChange(c.codes),
      image: c.image,
    })),
    ...cards.map((c) => ({
      path: `/cards/${c.code}${c.artVariant ? `?variant=${c.artVariant}` : ''}`,
      updatedAt: c.updatedAt,
      image: cardImageUrl(c),
    })),
  ]
  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...entries.map(
      ({ path, updatedAt, image }) =>
        `<url><loc>${escape(site + path)}</loc>${
          updatedAt
            ? `<lastmod>${updatedAt.toISOString().slice(0, 10)}</lastmod>`
            : ''
        }${
          image
            ? `<image:image><image:loc>${escape(site + image)}</image:loc></image:image>`
            : ''
        }</url>`,
    ),
    '</urlset>',
    '',
  ].join('\n')
})
