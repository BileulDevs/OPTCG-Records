import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { SetResponse } from '../../shared/schemas/card'
import type { CardListResponse } from '../../shared/schemas/card-list'
import {
  createTestClient,
  loadFixtures,
  serverEnv,
  TEST_ADMIN_TOKEN,
} from '../db/helpers'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: serverEnv(),
})

const prisma = createTestClient()
const clearApiCache = () =>
  fetch('/api/admin/cache', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
  })
beforeAll(async () => {
  await loadFixtures(prisma)
  // The server already answered the home page on start, caching /api/sets from the
  // database as the last run left it (OP01-006_r1 in ST-11, set below).
  await clearApiCache()
})
afterAll(() => prisma.$disconnect())

describe('GET /api/sets', () => {
  it('lists every set by code with its number of prints and release date', async () => {
    expect(await $fetch<SetResponse[]>('/api/sets')).toEqual([
      {
        code: 'EB-01',
        name: null,
        cardCount: 3,
        releasedCount: 1,
        allCount: 3,
        releasedAt: '2024-05-03',
        image: null,
      },
      {
        code: 'OP-01',
        name: null,
        cardCount: 5,
        releasedCount: 4,
        allCount: 5,
        releasedAt: '2022-12-02',
        image: '/images/sets/OP-01.webp',
      },
      {
        code: 'OP-02',
        name: null,
        cardCount: 2,
        releasedCount: 2,
        allCount: 2,
        releasedAt: '2023-03-10',
        image: null,
      },
      {
        code: 'P',
        name: null,
        cardCount: 1,
        releasedCount: 1,
        allCount: 1,
        releasedAt: null,
        image: '/images/cards/en/P-033.webp',
      },
      {
        code: 'ST-11',
        name: null,
        cardCount: 1,
        releasedCount: 1,
        allCount: 1,
        releasedAt: '2024-02-02',
        image: null,
      },
    ])
  })
})

describe('prints released in another set', () => {
  it('counts them in releasedCount and lists them with includeReleased', async () => {
    // OP01-006_r1 as if it also came out in ST-11.
    await prisma.card.update({
      where: { id: 'OP01-006_r1' },
      data: { releasedIn: ['PRB-01', 'ST-11'] },
    })
    await clearApiCache()
    expect(await $fetch<SetResponse>('/api/sets/ST-11')).toMatchObject({
      cardCount: 1,
      releasedCount: 2,
      allCount: 2,
    })
    const cards = (query: string) =>
      $fetch<CardListResponse>(`/api/sets/ST-11/cards${query}`).then((r) =>
        r.data.map((c) => c.id),
      )
    expect(await cards('')).toEqual(['ST11-005'])
    expect(await cards('?includeReleased=true')).toEqual([
      'ST11-005',
      'OP01-006_r1',
    ])
  })
})

describe('prints of a number that came out elsewhere', () => {
  const cards = (path: string) =>
    $fetch<CardListResponse>(path).then((r) => r.data.map((c) => c.id))

  it('leaves them out of what came out in the set, and lists them with all', async () => {
    // EB01-023_p1 came out in EB-04, EB01-023_p2 in a binder set.
    expect(await cards('/api/sets/EB-01/cards?includeReleased=true')).toEqual([
      'EB01-023',
    ])
    expect(await cards('/api/cards?set=EB-01&includeReleased=true')).toEqual([
      'EB01-023',
    ])
    expect(await cards('/api/sets/EB-01/cards?all=true')).toEqual([
      'EB01-023',
      'EB01-023_p2',
      'EB01-023_p1',
    ])
  })

  it('keeps the promos, a set without a product', async () => {
    expect(await cards('/api/sets/P/cards?includeReleased=true')).toEqual([
      'P-001',
    ])
  })
})

describe('GET /api/sets/:code', () => {
  it('returns one set', async () => {
    expect(await $fetch<SetResponse>('/api/sets/OP-01')).toEqual({
      code: 'OP-01',
      name: null,
      cardCount: 5,
      releasedCount: 4,
      allCount: 5,
      releasedAt: '2022-12-02',
      image: '/images/sets/OP-01.webp',
    })
  })

  it('serves the product image of a set, and nothing else', async () => {
    const image = await fetch('/images/sets/OP-01.webp')
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/webp')
    for (const file of ['OP-02.webp', 'OP-01.png', '..%2Fsecret.webp'])
      expect((await fetch(`/images/sets/${file}`)).status, file).toBe(404)
  })

  it('answers 404 for an unknown set and 400 for a malformed code', async () => {
    expect((await fetch('/api/sets/OP-99')).status).toBe(404)
    expect((await fetch('/api/sets/op01')).status).toBe(400)
  })
})

describe('GET /api/sets/:code/cards', () => {
  it('pages the prints of the set', async () => {
    const { data, meta } = await $fetch<CardListResponse>(
      '/api/sets/OP-01/cards?limit=2&page=2',
    )
    expect(meta).toEqual({ page: 2, limit: 2, total: 5 })
    expect(data.map((c) => c.id)).toEqual(['OP01-006', 'OP01-006_r1'])
  })

  it('lists the cards of the set, then the other numbers, then the SP', async () => {
    const releasedIn = (id: string, codes: string[]) =>
      prisma.card.update({ where: { id }, data: { releasedIn: codes } })
    const special = (id: string, rarities: string[]) =>
      prisma.card.update({ where: { id }, data: { specialRarities: rarities } })
    await releasedIn('ST11-005', ['OP-01'])
    await releasedIn('EB01-023_p1', ['OP-01'])
    await releasedIn('EB01-023_p2', ['OP-01'])
    await special('OP01-001_p1', ['SP'])
    await special('EB01-023_p2', ['TR'])
    await clearApiCache()
    const ids = (query: string) =>
      $fetch<CardListResponse>(`/api/sets/OP-01/cards${query}`).then((r) =>
        r.data.map((c) => c.id),
      )
    const expected = [
      'OP01-001',
      'OP01-006',
      'OP01-006_r1',
      'OP01-037',
      'EB01-023_p2',
      'ST11-005',
      'EB01-023_p1',
      'OP01-001_p1',
    ]
    try {
      expect(await ids('?all=true')).toEqual(expected)
      const pages = await Promise.all(
        [1, 2, 3].map((p) => ids(`?all=true&limit=3&page=${p}`)),
      )
      expect(pages.flat()).toEqual(expected)
      // What came out in the set: OP01-006_r1 did in PRB-01. The card list says the same.
      const released = expected.filter((id) => id !== 'OP01-006_r1')
      expect(await ids('?includeReleased=true')).toEqual(released)
      const { data } = await $fetch<CardListResponse>(
        '/api/cards?set=OP-01&includeReleased=true',
      )
      expect(data.map((c) => c.id)).toEqual(released)
      // Another sort is that sort, without groups.
      expect(await ids('?all=true&sort=id')).toEqual(expected.toSorted())
    } finally {
      await loadFixtures(prisma)
      await clearApiCache()
    }
  })

  it('applies the card filters, but not a set parameter', async () => {
    const { data } = await $fetch<CardListResponse>(
      '/api/sets/OP-01/cards?type=Character&variant=none&set=ST-11',
    )
    expect(data.map((c) => c.id)).toEqual(['OP01-006', 'OP01-037'])
  })

  it('answers 404 for an unknown set', async () => {
    expect((await fetch('/api/sets/OP-99/cards')).status).toBe(404)
  })

  it('answers 400 for a malformed code or an invalid filter', async () => {
    for (const path of [
      '/api/sets/op01/cards',
      '/api/sets/OP-01/cards?limit=0',
      '/api/sets/OP-01/cards?color=Pink',
      '/api/sets/OP-01/cards?all=maybe',
    ]) {
      const response = await fetch(path)
      expect(response.status).toBe(400)
      expect((await response.json()).error.code).toBe('BAD_REQUEST')
    }
  })
})

describe('GET /api/health', () => {
  it('answers 200 with no setup detail when the database is reachable', async () => {
    const response = await fetch('/api/health')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ status: 'ok', database: 'ok' })
  })
})

describe('set filter of the page /cards', () => {
  it('lists the sets of a family from the latest to the first', async () => {
    const html = await $fetch<string>('/cards')
    const select = html.split('id="filter-set"')[1]!.split('</select>')[0]!
    expect(
      [...select.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]),
    ).toEqual(['OP-02', 'OP-01', 'EB-01', 'P', 'ST-11'])
  })
})

describe('pages /sets and /sets/:code', () => {
  const page = async (path: string) =>
    await $fetch<string>(path, { responseType: 'text' })

  it('lists the sets by product family, each linking to its page', async () => {
    const html = await page('/sets')
    const families = [
      'Boosters',
      'Extra Boosters',
      'Promos &amp; rewards',
      'Starter Decks',
    ]
    const positions = families.map((f) => html.indexOf(`>${f}`))
    expect(positions.every((p) => p > 0)).toBe(true)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    expect(html).toContain('href="/sets/OP-01"')
    // What came out in OP-01 (4) and OP-02 (2), as on their tiles: not OP01-006_r1, a PRB-01 card.
    expect(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).toContain(
      'Boosters 2 sets · 6 cards',
    )
  })

  it('pages the prints of a set', async () => {
    const html = await page('/sets/OP-01?limit=50&page=1')
    expect(html).toContain('Roronoa Zoro')
    // The filter link also lists the prints of other numbers released in the set.
    expect(html).toContain('href="/cards?set=OP-01&amp;includeReleased=true"')
    expect(html).not.toContain('Edward Weevil')
  })

  it('shows what came out in the set, and the rest on demand', async () => {
    const reprint = 'href="/cards/OP01-006?variant=r1"'
    const html = await page('/sets/OP-01')
    expect(html).toContain('href="/cards/OP01-006"')
    expect(html).not.toContain(reprint)
    expect(html).toContain('Versions released elsewhere')
    expect(await page('/sets/OP-01?all=true')).toContain(reprint)
    // Nothing else to show: no switch.
    expect(await page('/sets/OP-02')).not.toContain('Versions released')
  })

  it('shows the release date of a set', async () => {
    expect(await page('/sets/OP-01')).toContain('December 2, 2022')
  })

  it('shows the cards of a set that is not out yet as they are revealed', async () => {
    const { id: setId } = await prisma.cardSet.create({
      data: { code: 'OP-98', releasedAt: new Date('2099-01-29') },
    })
    try {
      const announced = await page('/sets/OP-98')
      expect(announced).toContain('No cards revealed yet')
      expect(announced).toContain('Release date: January 29, 2099.')
      expect(announced).not.toContain('No cards match your filters')
      expect(announced).not.toContain('href="/cards?set=OP-98')

      await prisma.card.update({ where: { id: 'OP01-037' }, data: { setId } })
      await clearApiCache()
      const started = await page('/sets/OP-98')
      expect(started).toContain('href="/cards/OP01-037"')
      expect(started).toContain('revealed so far')
      expect(started).not.toContain('No cards revealed yet')
      expect(started).toContain('Release date: January 29, 2099.')
      expect(started).toContain('href="/cards?set=OP-98')
    } finally {
      await loadFixtures(prisma)
      await clearApiCache()
    }
  })

  it('links a card to Cardmarket from the day its set is out', async () => {
    const pageWithSetOut = async (releasedAt: Date | null) => {
      await prisma.cardSet.update({
        where: { code: 'OP-01' },
        data: { releasedAt },
      })
      await clearApiCache()
      return page('/cards/OP01-006?variant=r1')
    }
    try {
      expect(await pageWithSetOut(new Date('2099-01-29'))).not.toContain(
        'cardmarket.com',
      )
      expect(await pageWithSetOut(new Date())).toContain('cardmarket.com')
      expect(await pageWithSetOut(null)).toContain('cardmarket.com')
    } finally {
      await loadFixtures(prisma)
      await clearApiCache()
    }
  })

  it('answers the 404 page for an unknown set', async () => {
    const response = await fetch('/sets/OP-99')
    expect(response.status).toBe(404)
    expect(await response.text()).toContain('Set not found')
  })
})

describe('page /cards/:code asked by the id of a version', () => {
  const ask = (path: string) => fetch(path, { redirect: 'manual' })

  it.each([
    ['/cards/OP01-001_p1', '/cards/OP01-001?variant=p1'],
    ['/cards/OP01-006_r1?lang=fr', '/cards/OP01-006?lang=fr&variant=r1'],
    ['/cards/OP05-119_p1-JP', '/cards/OP05-119?variant=p1-JP'],
    ['/cards/op01-001_P1', '/cards/OP01-001?variant=p1'],
  ])('leads %s to %s', async (path, target) => {
    const response = await ask(path)
    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe(target)
  })

  it('finds a card number in capitals only', async () => {
    expect((await ask('/cards/OP01-001')).status).toBe(200)
    expect((await ask('/cards/op01-001')).status).toBe(404)
    expect((await ask('/cards/OP01-001_x1')).status).toBe(404)
  })
})

describe('page /api-docs', () => {
  it('documents every route from the OpenAPI document, with rules and examples', async () => {
    const html = await $fetch<string>('/api-docs', { responseType: 'text' })
    for (const path of [
      '/api/cards',
      '/api/cards/{code}',
      '/api/sets/{code}/cards',
      '/api/health',
    ]) {
      expect(html).toContain(`>${path}<`)
    }
    expect(html).toContain('href="/api/openapi.json"')
    expect(html).toContain('120 requests per minute')
    expect(html).toContain('A link back to Test site')
    expect(html).toMatch(/curl &quot;http:\/\/[^&]+\/api\/sets&quot;/)
    expect(html).toContain('integer ≥ 1')
  })

  it('lists the past changes of the API on their page, each with its message', async () => {
    const docs = await $fetch<string>('/api-docs', { responseType: 'text' })
    expect(docs).toContain('href="/api-docs/changelog"')

    const html = await $fetch<string>('/api-docs/changelog', {
      responseType: 'text',
    })
    expect(html).toContain('December 28, 2026')
    expect(html).toContain('for Leaders only')
    expect(html.match(/<\/svg> Deleted/g)).toHaveLength(2)
    expect(html).toMatch(/<code[^>]*>allCount<\/code>/)
    expect(html).not.toContain('api.changes.')
  })
})

describe('SEO', () => {
  const html = async (path: string) =>
    await $fetch<string>(path, { responseType: 'text' })
  const meta = (page: string, key: string) =>
    page.match(
      new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`),
    )?.[1]

  it('gives a card page its title, description, canonical URL and Open Graph tags', async () => {
    const page = await html('/cards/OP01-001?variant=p1&color=Red')
    expect(page).toContain(
      '<title>Roronoa Zoro (OP01-001 V1) · Test site</title>',
    )
    expect(meta(page, 'description')).toMatch(
      /^Roronoa Zoro \(OP01-001 V1\), a Red Leader from the OP-01 set\./,
    )
    expect(meta(page, 'og:title')).toBe('Roronoa Zoro (OP01-001 V1)')
    expect(meta(page, 'og:image')).toMatch(
      /^http:\/\/[^"]+\/images\/cards\/en\/OP01-001_p1\.webp$/,
    )
    // The default image's size must not be claimed for the card image.
    expect(meta(page, 'og:image:width')).toBeUndefined()
    expect(meta(page, 'twitter:card')).toBe('summary_large_image')
    expect(page).toMatch(
      /<link rel="canonical" href="http:\/\/site\.test\/cards\/OP01-001\?variant=p1">/,
    )
  })

  it('names a reprint R and a base card by its number alone', async () => {
    expect(meta(await html('/cards/OP01-006?variant=r1'), 'og:title')).toMatch(
      / \(OP01-006 R1\)$/,
    )
    expect(meta(await html('/cards/OP01-006'), 'og:title')).toMatch(
      / \(OP01-006\)$/,
    )
  })

  it('gives an address that ends with a slash the canonical URL without it', async () => {
    for (const [path, canonical] of [
      ['/cards/OP01-001/', '/cards/OP01-001'],
      ['/sets/', '/sets'],
      ['/', '/'],
    ] as const)
      expect(await html(path), path).toContain(
        `<link rel="canonical" href="http://site.test${canonical}">`,
      )
  })

  it('gives the pages without an image of their own the default link preview', async () => {
    const page = await html('/')
    expect(meta(page, 'og:image')).toMatch(/^http:\/\/[^"]+\/og\.jpg\?v=\d+$/)
    expect(meta(page, 'og:image:width')).toBe('1200')
    expect(meta(page, 'og:image:height')).toBe('630')
    expect(meta(page, 'og:image:alt')).toMatch(/^Test site: /)
    expect(meta(page, 'twitter:card')).toBe('summary_large_image')
    const image = await fetch('/og.jpg?v=2')
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/jpeg')
  })

  it('shares a decklist by its cards, never by its name', async () => {
    const page = await html(
      '/decklist?deck=OP01-001.4x006~P-001&name=Zoro,+Nami',
    )
    expect(page).toContain('<title>Decklist · Test site</title>')
    expect(meta(page, 'og:title')).toBe('Decklist')
    expect(meta(page, 'og:description')).not.toMatch(/Zoro|Nami|×/)
    expect(meta(page, 'og:image')).toBe(
      'http://site.test/images/decklist.jpg?cards=OP01-001,P-001,OP01-006',
    )
    expect(meta(page, 'og:image:width')).toBe('1200')
    expect(meta(await html('/decklist?deck=OP01-001.4x006'), 'og:image')).toBe(
      'http://site.test/images/decklist.jpg',
    )
  })

  it('draws the cards of a decklist on its link preview', async () => {
    const image = async (query: string) => {
      const response = await fetch(`/images/decklist.jpg${query}`)
      expect(response.status, query).toBe(200)
      expect(response.headers.get('content-type')).toBe('image/jpeg')
      return Buffer.from(await response.arrayBuffer())
    }
    const plain = await image('')
    const drawn = await image('?cards=OP01-001,P-033,OP01-001')
    expect(drawn.equals(plain)).toBe(false)
    // Too few cards, one without a picture, not a card, and the names of older links.
    for (const query of [
      '?cards=OP01-001,P-033',
      '?cards=OP01-001,P-033,OP01-999',
      '?cards=OP01-001,P-033,../en/OP01/OP01-001',
      '?name=Zoro',
    ])
      expect((await image(query)).equals(plain), query).toBe(true)
  })

  it('describes the site and the breadcrumb trails as JSON-LD', async () => {
    const jsonLd = (page: string) =>
      [
        ...page.matchAll(
          /<script type="application\/ld\+json"[^>]*>([^<]*)<\/script>/g,
        ),
      ].map((m) => JSON.parse(m[1]!))

    const [site] = jsonLd(await html('/'))
    expect(site['@type']).toBe('WebSite')
    expect(site.potentialAction.target.urlTemplate).toMatch(
      /^http:\/\/[^"]+\/cards\?q=\{search_term_string\}$/,
    )

    const [trail] = jsonLd(await html('/cards/OP01-001?variant=p1'))
    expect(trail['@type']).toBe('BreadcrumbList')
    expect(trail.itemListElement.map((i: { name: string }) => i.name)).toEqual([
      'Catalog',
      'OP-01',
      'OP01-001 V1',
    ])
    expect(trail.itemListElement[1].item).toMatch(/\/sets\/OP-01$/)
    // The current page is the last item and carries no link.
    expect(trail.itemListElement[2].item).toBeUndefined()
  })

  it('keeps only the first page of the card list in search engines', async () => {
    expect(meta(await html('/cards?page=2&limit=5'), 'robots')).toBe(
      'noindex, follow',
    )
    expect(meta(await html('/cards'), 'robots')).toBeUndefined()
  })

  it('gives every page a title and a description', async () => {
    for (const [path, title] of [
      ['/', 'All ONE PIECE Card Game Cards · Test site'],
      ['/cards', 'ONE PIECE Card Game Card List · Test site'],
      [
        '/cards?page=2&limit=5',
        'ONE PIECE Card Game Card List (Page 2) · Test site',
      ],
      ['/sets', 'Sets · Test site'],
      ['/sets/OP-01', 'OP-01 · Set · Test site'],
      ['/characters', 'ONE PIECE Card Game Characters · Test site'],
      [
        '/characters/a-z',
        'ONE PIECE Card Game Characters from A to Z · Test site',
      ],
      ['/restrictions', 'Banlist · Test site'],
      ['/restrictions/blocks', 'Block rotation · Test site'],
      ['/decklist/check', 'Check a deck · Test site'],
      ['/decklist/mine', 'My decks · Test site'],
      ['/api-docs', 'API documentation · Test site'],
      ['/api-docs/changelog', 'API changelog · Test site'],
    ] as const) {
      const page = await html(path)
      expect(page, path).toContain(`<title>${title}</title>`)
      expect(meta(page, 'description')?.length, path).toBeGreaterThan(40)
    }
  })

  it('lists the pages, sets, events and prints in the sitemap', async () => {
    const xml = await html('/sitemap.xml')
    expect(xml).toMatch(/^<\?xml/)
    // 13 site pages (with the two of the characters, of the restrictions and of the decklist,
    // without Swagger UI), 5 sets, 2 events, 12 prints; no character: each has a single card here.
    expect(xml.match(/<url>/g)).toHaveLength(13 + 5 + 2 + 12)
    expect(xml).toContain('/api-docs/changelog</loc>')
    expect(xml).not.toContain('/api-docs/swagger')
    expect(xml).toMatch(/<loc>http:\/\/[^<]+\/restrictions<\/loc>/)
    expect(xml).toMatch(
      /<loc>http:\/\/[^<]+\/cards\/OP01-006\?variant=r1<\/loc>/,
    )
    expect(xml).toMatch(/<loc>http:\/\/[^<]+\/sets\/ST-11<\/loc>/)
  })

  it('gives search engines the picture of each print, and its name', async () => {
    const xml = await html('/sitemap.xml')
    expect(xml.match(/<image:loc>/g)).toHaveLength(12)
    expect(xml).toMatch(
      /\/cards\/OP01-006\?variant=r1<\/loc><lastmod>[^<]+<\/lastmod><image:image><image:loc>http:\/\/[^<]+\/images\/cards\/en\/OP01-006_r1\.webp<\/image:loc><\/image:image><\/url>/,
    )
    expect(await html('/cards/OP01-001?variant=p1')).toMatch(
      /<img[^>]*src="\/images\/cards\/en\/OP01-001_p1\.webp" alt="Roronoa Zoro \(OP01-001 V1\)"/,
    )
  })

  it('points robots.txt to the sitemap and away from the API', async () => {
    const robots = await html('/robots.txt')
    expect(robots).toContain('Disallow: /api/')
    expect(robots).toMatch(/Sitemap: http:\/\/site\.test\/sitemap\.xml/)
  })

  it('can be installed as an app: a manifest on every page, with its icons', async () => {
    for (const path of ['/', '/decklist']) {
      expect(await html(path), path).toMatch(
        /<link rel="manifest" href="\/manifest\.webmanifest"/,
      )
    }
    const response = await fetch('/manifest.webmanifest')
    expect(response.headers.get('content-type')).toMatch(
      /^application\/manifest\+json/,
    )
    const manifest = await response.json()
    expect(manifest).toMatchObject({
      name: 'Test site',
      start_url: '/',
      display: 'standalone',
    })
    // Chrome asks for an icon of 192 px and one of 512 px.
    expect(manifest.icons).toHaveLength(3)
    for (const { src, sizes } of manifest.icons) {
      const icon = await fetch(src)
      expect(icon.headers.get('content-type'), src).toBe('image/png')
      const { width, height } = await sharp(await icon.arrayBuffer()).metadata()
      expect(`${width}x${height}`, src).toBe(sizes)
    }
  })

  it('says in security.txt where to report a flaw, and until when', async () => {
    const response = await fetch('/.well-known/security.txt')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toMatch(/^text\/plain/)
    const text = await response.text()
    expect(text).toMatch(/^Contact: https:\/\//m)
    expect(text).toMatch(/^Expires: \d{4}-\d\d-\d\dT00:00:00Z$/m)
  })
})

describe('admin API authentication', () => {
  const call = (authorization?: string) =>
    fetch('/api/admin/cards', {
      headers: authorization ? { authorization } : {},
    })

  it('answers 401 without a valid token', async () => {
    for (const header of [
      undefined,
      'Bearer wrong',
      TEST_ADMIN_TOKEN,
      `Basic ${TEST_ADMIN_TOKEN}`,
    ]) {
      const response = await call(header)
      expect(response.status, header).toBe(401)
      expect(response.headers.get('www-authenticate')).toBe('Bearer')
      expect((await response.json()).error.code).toBe('UNAUTHORIZED')
    }
  })

  it('lets a valid token through, and never caches the answer', async () => {
    // No such admin route: getting past the check reaches the API 404.
    const allowed = await call(`Bearer ${TEST_ADMIN_TOKEN}`)
    expect(allowed.status).toBe(404)
    expect((await call()).status).toBe(401)
  })

  it('clears the cache of the API', async () => {
    const setName = async () =>
      (await $fetch<SetResponse>('/api/sets/OP-01')).name
    const before = await setName()
    const rename = (name: string | null) =>
      prisma.cardSet.update({ where: { code: 'OP-01' }, data: { name } })
    await rename('Renamed')
    expect(await setName()).toBe(before)

    const response = await clearApiCache()
    expect(response.status).toBe(200)
    expect((await response.json()).cleared).toBeGreaterThan(0)
    expect(await setName()).toBe('Renamed')

    await rename(before)
    await clearApiCache()
    const refused = await fetch('/api/admin/cache', { method: 'DELETE' })
    expect(refused.status).toBe(401)
  })

  it('has no route to write cards or sets', async () => {
    for (const path of ['cards', 'sets']) {
      const response = await fetch(`/api/admin/${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
      })
      expect([404, 405], path).toContain(response.status)
    }
  })

  it('never sends the token to the browser', async () => {
    for (const path of ['/', '/cards', '/api-docs']) {
      const html = await $fetch<string>(path, { responseType: 'text' })
      expect(html, path).not.toContain(TEST_ADMIN_TOKEN)
      expect(html, path).not.toContain('adminToken')
    }
  })
})
