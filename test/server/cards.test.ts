import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { CardListResponse, CardResponse } from '../../shared/schemas/card'
import { readExport } from '../../scripts/seed-data'
import {
  createTestClient,
  FIXTURE_DIR,
  loadFixtures,
  serverEnv,
} from '../db/helpers'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: serverEnv(),
})

const prisma = createTestClient()
beforeAll(() => loadFixtures(prisma))
afterAll(() => prisma.$disconnect())

describe('GET /api/cards/:code', () => {
  it('returns the base print with the variants of its number', async () => {
    const card = await $fetch<CardResponse>('/api/cards/EB01-023')
    expect(card).toMatchObject({
      id: 'EB01-023',
      code: 'EB01-023',
      artVariant: null,
      name: 'Edward Weevil',
      type: 'Character',
      set: 'EB-01',
      variants: ['p1', 'p2'],
    })
    const print = (
      id: string,
      artVariant: string | null,
      specials: string[],
    ) => ({
      id,
      artVariant,
      rarity: 'R',
      specialRarities: specials,
      language: 'EN',
      image: `/images/cards/en/${id}.webp`,
      imageLanguages: [],
      images: {},
    })
    expect(card.prints).toEqual([
      print('EB01-023', null, []),
      print('EB01-023_p1', 'p1', ['SP']),
      print('EB01-023_p2', 'p2', []),
    ])
    expect(card).not.toHaveProperty('setId')
    expect(card).not.toHaveProperty('createdAt')
  })

  it('gives the image of each print in every language it has', async () => {
    const card = await $fetch<CardResponse>('/api/cards/OP01-001')
    expect(card.prints[0]).toMatchObject({
      id: 'OP01-001',
      image: '/images/cards/en/OP01-001.webp',
      imageLanguages: ['EN', 'JP'],
      images: {
        EN: '/images/cards/en/OP01-001.webp',
        JP: '/images/cards/jp/OP01-001.webp',
      },
    })
  })

  it('returns a variant with ?variant=', async () => {
    const card = await $fetch<CardResponse>('/api/cards/OP01-006?variant=r1')
    expect(card).toMatchObject({ id: 'OP01-006_r1', artVariant: 'r1' })
  })

  it('answers 404 for an unknown card or variant', async () => {
    for (const path of [
      '/api/cards/OP01-999',
      '/api/cards/OP01-001?variant=p9',
    ]) {
      const response = await fetch(path)
      expect(response.status).toBe(404)
      expect(await response.json()).toEqual({
        error: {
          code: 'NOT_FOUND',
          message: expect.stringContaining('OP01-'),
          details: null,
        },
      })
    }
  })

  it('answers 400 for a malformed code or variant', async () => {
    for (const path of ['/api/cards/op01-1', '/api/cards/OP01-001?variant=x']) {
      expect((await fetch(path)).status).toBe(400)
    }
  })
})

describe('GET /api/cards', () => {
  it('returns the first 20 prints by default, oldest first', async () => {
    const { data, meta } = await $fetch<CardListResponse>('/api/cards')
    expect(meta).toEqual({ page: 1, limit: 20, total: 12 })
    // A promo is among the sets, a print of a product without a date is last.
    expect(data.map((c) => [c.id, c.releasedAt])).toEqual([
      ['OP01-001', '2022-12-02'],
      ['OP01-001_p1', '2022-12-02'],
      ['OP01-006', '2022-12-02'],
      ['OP01-037', '2022-12-02'],
      ['P-001', '2023-01'],
      ['OP02-024', '2023-03-10'],
      ['OP02-068', '2023-03-10'],
      ['ST11-005', '2024-02-02'],
      ['EB01-023', '2024-05-03'],
      ['EB01-023_p1', null],
      ['EB01-023_p2', null],
      ['OP01-006_r1', null],
    ])
    expect(data[0]).toMatchObject({ set: 'OP-01', name: 'Roronoa Zoro' })
    expect(data[0]).not.toHaveProperty('setId')
  })

  it('gives each card its image on the site, and where it comes from', async () => {
    const { data } = await $fetch<CardListResponse>('/api/cards?limit=2')
    expect(data[1]).toMatchObject({
      id: 'OP01-001_p1',
      image: '/images/cards/en/OP01-001_p1.webp',
      sourceImageUrl:
        'https://en.onepiece-cardgame.com/images/cardlist/card/OP01-001_p1.png',
    })
  })

  it('has the fields its OpenAPI document describes, in the same order', async () => {
    const [{ data }, doc] = await Promise.all([
      $fetch<CardListResponse>('/api/cards?limit=1'),
      $fetch<{
        components: { schemas: { Card: { properties: object } } }
      }>('/api/openapi.json'),
    ])
    expect(Object.keys(data[0]!)).toEqual(
      Object.keys(doc.components.schemas.Card.properties),
    )
  })

  it('pages with page and limit', async () => {
    const { data, meta } = await $fetch<CardListResponse>(
      '/api/cards?page=2&limit=5',
    )
    expect(meta).toEqual({ page: 2, limit: 5, total: 12 })
    expect(data.map((c) => c.id)).toEqual([
      'OP02-024',
      'OP02-068',
      'ST11-005',
      'EB01-023',
      'EB01-023_p1',
    ])
  })

  it('returns an empty page past the end', async () => {
    const { data } = await $fetch<CardListResponse>('/api/cards?page=4&limit=5')
    expect(data).toEqual([])
  })

  it('answers 400 for an invalid page or limit', async () => {
    for (const query of [
      'page=0',
      'page=1.5',
      'limit=0',
      'limit=101',
      'limit=abc',
      'timing=whenever',
      'keyword=Flying',
      'includeReleased=maybe',
      'id=Zoro',
      'traitMatch=some',
    ]) {
      expect((await fetch(`/api/cards?${query}`)).status).toBe(400)
    }
  })
})

describe('GET /api/cards filters and sort', () => {
  const ids = async (query: string) =>
    (await $fetch<CardListResponse>(`/api/cards?${query}`)).data.map(
      (c) => c.id,
    )

  it.each([
    ['set=OP-02,ST-11', ['OP02-024', 'OP02-068', 'ST11-005']],
    // set is the set of the card number; includeReleased is what came out in it instead:
    // OP01-006_r1 came out in PRB-01, so it leaves OP-01.
    ['set=PRB-01', []],
    ['set=PRB-01&includeReleased=true', ['OP01-006_r1']],
    ['set=EB-04&includeReleased=true', ['EB01-023_p1']],
    [
      'set=OP-01,EB-04&includeReleased=true&type=Character',
      ['OP01-006', 'OP01-037', 'EB01-023_p1'],
    ],
    ['set=OP-01&type=Character', ['OP01-006', 'OP01-006_r1', 'OP01-037']],
    ['set=PRB-01&includeReleased=false', []],
    ['type=Leader', ['OP01-001', 'OP01-001_p1']],
    ['type=Event&type=Stage', ['OP02-024', 'OP02-068', 'ST11-005']],
    // Ordinary rarities are an OR…
    ['rarity=P,L', ['OP01-001', 'OP01-001_p1', 'P-001']],
    // …a special one an AND, with the card's rarity (EB01-023 is an R).
    ['rarity=SP', ['EB01-023_p1']],
    ['rarity=SP,R', ['EB01-023_p1']],
    ['rarity=SP,P', []],
    ['rarity=SP,TR', []],
    ['color=Green', ['OP01-037', 'ST11-005']],
    // Any color asked for, since only Leaders have several colors…
    [
      'color=Red,Green',
      [
        'OP01-001',
        'OP01-001_p1',
        'OP01-006',
        'OP01-037',
        'P-001',
        'OP02-024',
        'ST11-005',
        'OP01-006_r1',
      ],
    ],
    // …and every one of them for Leaders once the Leader rarity is picked: no Leader of
    // the dataset is both, while the other rarities keep any of the colors.
    ['rarity=L&color=Red', ['OP01-001', 'OP01-001_p1']],
    ['rarity=L&color=Red,Green', []],
    ['rarity=L,C&color=Red', ['OP01-001', 'OP01-001_p1', 'OP02-024']],
    ['rarity=L,C&color=Red,Green', ['OP01-037', 'OP02-024', 'ST11-005']],
    // The Leader type does the same (the filters offer it, not the L rarity).
    ['type=Leader&color=Red', ['OP01-001', 'OP01-001_p1']],
    ['type=Leader&color=Red,Green', []],
    ['attribute=Special', ['OP01-006', 'P-001', 'OP01-006_r1']],
    // Every attribute asked for, not any of them.
    ['attribute=Special,Strike', ['P-001']],
    ['attribute=Slash,Strike', []],
    ['id=OP01-006_r1,P-001', ['P-001', 'OP01-006_r1']],
    ['trait=land of wano', ['OP01-006', 'OP01-037', 'OP01-006_r1']],
    ['trait=WANO', ['OP01-006', 'OP01-037', 'OP01-006_r1']],
    ['trait=Nobody', []],
    // Every trait asked for, each matched loosely.
    ['trait=wano&trait=akazaya', ['OP01-037']],
    ['trait=straw hat&trait=impel', ['OP02-068']],
    ['trait=straw hat&trait=nobody', []],
    ['trait=akazaya&trait=impel&traitMatch=any', ['OP01-037', 'OP02-068']],
    // A comma is part of a trait or an illustrator name: only repetition makes a list.
    ['trait=straw hat,impel', []],
    ['artist=Studio Co., Ltd.', ['P-001']],
    // A known name means that name only; a part of one, every name containing it.
    ['artist=STUDIO', ['OP02-024']],
    ['artist=studi', ['P-001', 'OP02-024']],
    ['artist=Studio Co.&artist=Nobody', ['P-001']],
    ['artist=test ILLUS', ['P-001']],
    // A print with several illustrators is found by any of them.
    ['artist=second', ['P-001']],
    ['artist=Nobody', []],
    [
      'timing=onPlay',
      ['OP01-006', 'EB01-023', 'EB01-023_p1', 'EB01-023_p2', 'OP01-006_r1'],
    ],
    ['timing=counter,main', ['OP02-068', 'ST11-005']],
    ['timing=trigger', ['OP01-037', 'OP02-024', 'OP02-068', 'ST11-005']],
    ['keyword=Blocker', []],
    ['q=zoro', ['OP01-001', 'OP01-001_p1']],
    ['q=ZÓRO', ['OP01-001', 'OP01-001_p1']],
    ['q=monkey d. luffy', ['P-001']],
    ['q=gum gum', ['OP02-068']],
    ['q=im invincible', ['ST11-005']],
    ['q=a&type=Character&variant=none', ['OP01-006', 'OP01-037', 'EB01-023']],
    ['q=OP01-00', ['OP01-001', 'OP01-001_p1', 'OP01-006', 'OP01-006_r1']],
    ['q=op01-006_r1', ['OP01-006_r1']],
    ['q=p-001', ['P-001']],
    [
      'costMin=3&costMax=4',
      ['ST11-005', 'EB01-023', 'EB01-023_p1', 'EB01-023_p2'],
    ],
    ['costMax=0', ['OP02-068']],
    ['powerMin=6000', ['P-001', 'EB01-023', 'EB01-023_p1', 'EB01-023_p2']],
    ['variant=none&set=EB-01', ['EB01-023']],
    ['variant=r1', ['OP01-006_r1']],
    ['color=Red&type=Character&variant=none', ['OP01-006', 'P-001']],
  ])('%s', async (query, expected) => {
    expect(await ids(query)).toEqual(expected)
  })

  it('counts the filtered cards in meta.total', async () => {
    const { meta } = await $fetch<CardListResponse>(
      '/api/cards?color=Red&limit=2',
    )
    expect(meta).toEqual({ page: 1, limit: 2, total: 6 })
  })

  it('sorts by cost, cards without one last, then by id', async () => {
    expect(await ids('sort=cost&order=desc&variant=none')).toEqual([
      'P-001',
      'EB01-023',
      'ST11-005',
      'OP01-037',
      'OP02-024',
      'OP01-006',
      'OP02-068',
      'OP01-001',
    ])
  })

  it('sorts by name and by set', async () => {
    expect((await ids('sort=name&variant=none')).slice(0, 3)).toEqual([
      'EB01-023',
      'OP02-068',
      'ST11-005',
    ])
    expect((await ids('sort=set&order=desc&variant=none')).slice(0, 2)).toEqual(
      ['ST11-005', 'P-001'],
    )
  })

  it('sorts by release date, newest first, the prints without one still last', async () => {
    expect(await ids('sort=release&order=desc')).toEqual([
      'EB01-023',
      'ST11-005',
      'OP02-024',
      'OP02-068',
      'P-001',
      'OP01-001',
      'OP01-001_p1',
      'OP01-006',
      'OP01-037',
      'OP01-006_r1',
      'EB01-023_p1',
      'EB01-023_p2',
    ])
  })

  it('lists the sets of a same day in the order of the site, the latest of a family first', async () => {
    await prisma.card.updateMany({ data: { releasedAt: '2026-12-18' } })
    const query = 'sort=release&order=desc&variant=none&limit=8'
    const expected = [
      'OP02-024',
      'OP02-068',
      'OP01-001',
      'OP01-006',
      'OP01-037',
      'EB01-023',
      'P-001',
      'ST11-005',
    ]
    expect(await ids(query)).toEqual(expected)
    const page = await ids(
      'sort=release&order=desc&variant=none&limit=3&page=2',
    )
    expect(page).toEqual(expected.slice(3, 6))
    await loadFixtures(prisma)
  })

  it('sorts the promos by date too when only their set is asked', async () => {
    const { cards } = await readExport(FIXTURE_DIR)
    const promo = cards.find(({ code }) => code === 'P-001')!
    const older = { code: 'P-002', obtainedFrom: ['-ROMANCE DAWN- [OP01]'] }
    await loadFixtures(prisma, { cards: [...cards, { ...promo, ...older }] })
    expect(await ids('set=P')).toEqual(['P-002', 'P-001'])
    await loadFixtures(prisma)
  })

  it('sorts by the date a card was added', async () => {
    await prisma.card.update({
      where: { id: 'OP01-037' },
      data: { createdAt: new Date('2100-01-01') },
    })
    const newest = await ids('sort=added&order=desc&variant=none')
    expect(newest[0]).toBe('OP01-037')
    expect((await ids('sort=added&variant=none')).at(-1)).toBe('OP01-037')
  })

  it('sorts by rarity, the special ones above the printed ones, across pages', async () => {
    const rarest = [
      'EB01-023_p1',
      'OP01-001_p1',
      'OP01-001',
      'EB01-023_p2',
      'EB01-023',
      'OP02-068',
      'OP01-006_r1',
      'OP01-006',
      'OP01-037',
      'OP02-024',
      'ST11-005',
      'P-001',
    ]
    const query = 'sort=rarity&order=desc'
    expect(await ids(`${query}&limit=5`)).toEqual(rarest.slice(0, 5))
    expect(await ids(`${query}&limit=5&page=3`)).toEqual(rarest.slice(10))
    expect((await ids(`${query}&firstSet=OP-02`)).slice(0, 3)).toEqual([
      'OP02-068',
      'OP02-024',
      'EB01-023_p1',
    ])
    expect((await ids('sort=rarity'))[0]).toBe('P-001')
  })

  it('puts the cards of a set first, across pages', async () => {
    const query = 'sort=release&order=desc&variant=none&firstSet=OP-01'
    const newest = await ids('sort=release&order=desc&variant=none')
    const inSet = (id: string) => id.startsWith('OP01')
    const expected = [
      ...newest.filter(inSet),
      ...newest.filter((id) => !inSet(id)),
    ]
    expect(await ids(query)).toEqual(expected)
    const pages = await Promise.all(
      expected.map((_, i) => ids(`${query}&limit=2&page=${i + 1}`)),
    )
    expect(pages.flat()).toEqual(expected)
  })

  async function copyCard(from: string, id: string, fields: object) {
    const { effects: _e, ...card } = await prisma.card.findUniqueOrThrow({
      where: { id: from },
    })
    await prisma.card.create({
      data: { ...card, effects: [], ...fields, id, code: id },
    })
    return id
  }

  it('suggests the cards that go with a Leader, down to those their texts look for', async () => {
    const holy = { colors: ['Black'], traits: ['Holy Knights of God'] }
    const sleeptids = { name: 'Sleeptids', traits: ['Elbaph'] }
    const text = '[On Play] Play up to 1 [Sleeptids] from your trash.'
    const added = [
      await copyCard('OP01-001', 'OP01-901', holy),
      await copyCard('EB01-023', 'OP01-902', { ...holy, effectText: text }),
      await copyCard('EB01-023', 'OP01-903', {
        ...sleeptids,
        colors: ['Black'],
      }),
      await copyCard('EB01-023', 'OP01-904', { ...sleeptids, colors: ['Red'] }),
      await copyCard('EB01-023', 'OP01-905', {
        ...holy,
        effectText: '[On Play] If your Leader is [Imu], draw 1 card.',
      }),
    ]
    try {
      expect(await ids('suggestedFor=OP01-901&sort=id')).toEqual([
        'OP01-902',
        'OP01-903',
      ])
      expect(await ids('suggestedFor=OP01-902')).toEqual([])
    } finally {
      await prisma.card.deleteMany({ where: { id: { in: added } } })
    }
  })

  it.each([
    'suggestedFor=luffy',
    'color=Pink',
    'type=leader',
    'set=OP01',
    'costMin=-1',
    'costMin=5&costMax=3',
    'variant=x1',
    'sort=price',
    'order=up',
    'color=',
    'q=!!!',
    'q=a&q=b',
  ])('answers 400 for %s', async (query) => {
    expect((await fetch(`/api/cards?${query}`)).status).toBe(400)
  })
})

describe('manga prints', () => {
  it('filters them with rarity=MANGA, keeping their rarity', async () => {
    // OP01-001_p1 as if it had manga art (the mark is a field of the card).
    await prisma.card.update({
      where: { id: 'OP01-001_p1' },
      data: { specialRarities: ['MANGA'] },
    })
    const list = (query: string) =>
      $fetch<CardListResponse>(`/api/cards?${query}`).then((r) =>
        r.data.map((c) => [c.id, c.rarity, c.specialRarities]),
      )
    expect(await list('rarity=MANGA')).toEqual([
      ['OP01-001_p1', 'L', ['MANGA']],
    ])
    // MANGA is an AND with the rarities: the manga prints of one of them.
    expect(await list('rarity=L,MANGA')).toEqual([
      ['OP01-001_p1', 'L', ['MANGA']],
    ])
    expect(await list('rarity=SP,MANGA')).toEqual([])
    expect(await list('rarity=C,MANGA&set=OP-01')).toEqual([])
    // Between rarities it stays an OR (a print has one).
    expect(
      (await list('rarity=L,C&set=OP-01')).map(([, rarity]) => rarity),
    ).toEqual(expect.arrayContaining(['L', 'C']))
  })
})

describe('API errors', () => {
  it('details the invalid parameters of a 400', async () => {
    const response = await fetch('/api/cards?limit=101&color=Pink')
    expect(response.status).toBe(400)
    expect(response.headers.get('content-type')).toContain('application/json')
    const { error } = await response.json()
    expect(error.code).toBe('BAD_REQUEST')
    expect(error.details.map((d: { path: string }) => d.path)).toEqual([
      'limit',
      'color.0',
    ])
  })

  it('answers JSON for an unknown API route or a write method', async () => {
    const unknown = await fetch('/api/nope')
    expect(unknown.status).toBe(404)
    expect((await unknown.json()).error.code).toBe('NOT_FOUND')
    const post = await fetch('/api/cards', { method: 'POST' })
    expect(post.status).toBe(405)
    expect((await post.json()).error.code).toBe('METHOD_NOT_ALLOWED')
  })
})

describe('API cache and CORS headers', () => {
  it('caches responses with Cache-Control and ETag, answering 304 when unchanged', async () => {
    const first = await fetch('/api/cards/OP01-001')
    // Shared caches keep it an hour; browsers revalidate every time (max-age=0).
    expect(first.headers.get('cache-control')).toBe(
      'max-age=0, s-maxage=3600, stale-while-revalidate',
    )
    const etag = first.headers.get('etag')
    expect(etag).toBeTruthy()
    const again = await fetch('/api/cards/OP01-001', {
      headers: { 'If-None-Match': etag! },
    })
    expect(again.status).toBe(304)
    // A 304 must not make the browser's copy fresh again.
    expect(again.headers.get('cache-control')).toBe('max-age=0, s-maxage=3600')
  })

  it('never caches an error', async () => {
    const response = await fetch('/api/cards/OP01-999')
    expect(response.headers.get('cache-control')).toBeNull()
    expect(response.headers.get('etag')).toBeNull()
  })

  it('opens /api to any origin, preflight included, but not the pages', async () => {
    const api = await fetch('/api/sets', {
      headers: { Origin: 'https://example.com' },
    })
    expect(api.headers.get('access-control-allow-origin')).toBe('*')
    const preflight = await fetch('/api/cards', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://example.com',
        'Access-Control-Request-Method': 'GET',
      },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('access-control-allow-origin')).toBe('*')
    const page = await fetch('/', {
      headers: { Origin: 'https://example.com' },
    })
    expect(page.headers.get('access-control-allow-origin')).toBeNull()
  })
})

describe('GET /api/openapi.json', () => {
  it('serves the OpenAPI document with the card fields the API returns', async () => {
    const doc = await $fetch<{
      openapi: string
      components: { schemas: { CardDetail: { required: string[] } } }
    }>('/api/openapi.json')
    expect(doc.openapi).toBe('3.1.0')
    const card = await $fetch<Record<string, unknown>>('/api/cards/OP01-001')
    expect(Object.keys(card).sort()).toEqual(
      [...doc.components.schemas.CardDetail.required].sort(),
    )
  })
})

describe('page /cards', () => {
  const page = async (query: string) =>
    await $fetch<string>(`/cards${query}`, { responseType: 'text' })

  it('renders the filtered prints from the URL, filters checked', async () => {
    const html = await page('?color=Green&variant=none')
    expect(html).toContain('Kawamatsu')
    expect(html).toContain('I&#39;m invincible')
    expect(html).not.toContain('Roronoa Zoro')
    expect(html).toMatch(/value="Green"[^>]*checked|checked[^>]*value="Green"/)
  })

  it('lists the last cards added first, unless a sort or a set is asked', async () => {
    await prisma.card.update({
      where: { id: 'OP01-037' },
      data: { createdAt: new Date('2100-01-02') },
    })
    const first = async (query: string) =>
      (await page(query)).match(/href="\/cards\/([A-Z0-9]+-\d+)/)?.[1]
    expect(await first('')).toBe('OP01-037')
    expect(await first('?sort=release')).toBe('OP01-001')
    expect(await first('?set=OP-01')).toBe('OP01-001')
  })

  it('pages the results', async () => {
    const html = await page('?sort=release&limit=5&page=2')
    expect(html).toContain('Page 2 of 3')
    // By release date, page 1 is OP-01 and the promo, and page 2 opens on OP-02.
    expect(html).toContain('OP02-')
    expect(html).not.toContain('OP01-006_r1')
  })

  it('shows an empty state and an invalid filter', async () => {
    expect(await page('?q=zzzz')).toContain('No cards match your filters')
    const invalid = await page('?color=Pink')
    expect(invalid).toContain('Some filters aren’t valid')
    expect(invalid).toContain('color.0')
  })
})

describe('page /cards/:code', () => {
  it('shows the print with its effect, trigger, stats, variants and links', async () => {
    const html = await $fetch<string>('/cards/ST11-005', {
      responseType: 'text',
    })
    expect(html).toContain('I&#39;m invincible')
    expect(html).toContain('Set up to 1 of your [Uta] Leader as active.')
    expect(html).toContain('Trigger')
    expect(html).toContain('Music')
    expect(html).toContain('href="/sets/ST-11"')
    expect(html).toContain(
      'href="https://en.onepiece-cardgame.com/cardlist/?freewords=ST11-005"',
    )
    expect(html).not.toMatch(/<img[^>]*onepiece-cardgame/)
  })

  it('searches Cardmarket for the card number, without the variant', async () => {
    const search = (language: string, code: string) =>
      `href="https://www.cardmarket.com/${language}/OnePiece/Products/Search?category=-1&amp;searchString=${code}&amp;searchMode=v2"`
    const english = await $fetch<string>('/cards/OP01-006?variant=r1', {
      responseType: 'text',
    })
    expect(english).toContain(search('en', 'OP01-006'))
    const french = await $fetch<string>('/cards/OP01-006', {
      responseType: 'text',
      headers: { cookie: 'i18n_locale=fr' },
    })
    expect(french).toContain(search('fr', 'OP01-006'))
  })

  it('links a product to its set only when the set exists', async () => {
    // "-ONE PIECE CARD THE BEST- [PRB-01]": PRB-01 is no set of the dataset, like a gift
    // collection [GC-01] on the real list; the product stays text.
    const html = await $fetch<string>('/cards/OP01-006?variant=r1', {
      responseType: 'text',
    })
    expect(html).toContain('-ONE PIECE CARD THE BEST- [PRB-01]')
    expect(html).not.toContain('href="/sets/PRB-01"')
  })

  it('shows a variant and marks it among the prints', async () => {
    const html = await $fetch<string>('/cards/OP01-001?variant=p1', {
      responseType: 'text',
    })
    expect(html).toContain('OP01-001_p1')
    expect(html).toMatch(/<li[^>]*aria-current="page"[^>]*>OP01-001 V1</)
    expect(html).toContain('alt="Roronoa Zoro (OP01-001 V1)"')
    expect(html).toContain('DON!! x1')
  })

  it('shows the image of another language with ?lang=, one thumbnail per language', async () => {
    const html = await $fetch<string>('/cards/OP01-001?lang=jp', {
      responseType: 'text',
    })
    expect(html).toMatch(
      /<img[^>]*src="\/images\/cards\/jp\/OP01-001\.webp"[^>]*alt="Roronoa Zoro/,
    )
    expect(html).toContain('href="/cards/OP01-001?lang=jp"')
  })

  it('answers the 404 page for an unknown card, variant or code', async () => {
    for (const path of [
      '/cards/OP01-999',
      '/cards/OP01-001?variant=p9',
      '/cards/bad',
    ]) {
      const response = await fetch(path)
      expect(response.status).toBe(404)
      expect(await response.text()).toContain('Card not found')
    }
  })
})

describe('card images', () => {
  it('serves the WebP with a long cache', async () => {
    const response = await fetch('/images/cards/en/OP01-001.webp')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/webp')
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=2592000',
    )
  })

  it('answers a HEAD request like a GET one, without the body', async () => {
    for (const [path, status] of [
      ['/images/cards/en/OP01-001.webp', 200],
      ['/images/cards/en/OP01-006.webp', 404],
      ['/api/cards/OP01-001', 200],
      ['/cards/OP01-001', 200],
    ] as const) {
      const response = await fetch(path, { method: 'HEAD' })
      expect(response.status, path).toBe(status)
      expect(await response.text(), path).toBe('')
    }
  })

  it('answers 404 for a missing image, another language or a name outside the id format', async () => {
    for (const path of [
      'en/OP01-006.webp',
      'en/OP01-001.png',
      'en/..%2F..%2Fpackage.json',
      'en/op01-001.webp',
      'fr/OP01-001.webp',
      'EN/OP01-001.webp',
      'xx/OP01-001.webp',
      '..%2Fen/OP01-001.webp',
      'OP01-001.webp',
    ]) {
      expect((await fetch(`/images/cards/${path}`)).status, path).toBe(404)
    }
  })

  it('shows the images in the tiles and on the card page', async () => {
    const list = await $fetch<string>('/cards?set=OP-01', {
      responseType: 'text',
    })
    const tileImage = list.match(
      /<img[^>]*src="\/images\/cards\/en\/OP01-001_p1\.webp"[^>]*>/,
    )?.[0]
    // Tile images are decorative: the name and number follow as text.
    expect(tileImage).toContain('alt=""')
    const page = await $fetch<string>('/cards/OP01-001', {
      responseType: 'text',
    })
    expect(page).toMatch(/<img[^>]*src="\/images\/cards\/en\/OP01-001\.webp"/)
  })
})

describe('filters of the page /cards', () => {
  it.each([
    { query: '?sort=name&order=desc', chosen: ['name', 'desc'] },
    { query: '?sort=name', chosen: ['name'] },
    { query: '?set=OP-01', chosen: ['release'] },
    { query: '', chosen: ['added', 'desc'] },
  ])(
    'shows the choices of /cards$query before the page is hydrated',
    async ({ query, chosen }) => {
      const html = await $fetch<string>(`/cards${query}`)
      const form = html.split('id="filter-sort"')[1]!.split('</form>')[0]!
      expect(
        [...form.matchAll(/<option value="([^"]*)" selected/g)].map(
          (m) => m[1],
        ),
      ).toEqual(chosen)
    },
  )
})

describe('GET /api/traits and /api/artists', () => {
  it('lists every trait once, sorted ignoring case', async () => {
    expect(await $fetch<string[]>('/api/traits')).toEqual([
      'FILM',
      'Fish-Man',
      'Impel Down',
      'Land of Wano',
      'Music',
      'Straw Hat Crew',
      'Supernovas',
      'The Akazaya Nine',
      'The Seven Warlords of the Sea',
      'Whitebeard Pirates',
    ])
  })

  it('lists every illustrator once, sorted', async () => {
    expect(await $fetch<string[]>('/api/artists')).toEqual([
      'Second Studio Co., Ltd.',
      'Studio',
      'Test Illustrator',
    ])
  })
})
