import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { EventResponse } from '../../shared/schemas/card'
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
beforeAll(async () => {
  await loadFixtures(prisma)
  await fetch('/api/admin/cache', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
  })
})
afterAll(() => prisma.$disconnect())

const CS_2023: EventResponse = {
  code: 'CS-2023',
  kind: 'TOURNAMENT',
  name: 'Championship -2023-',
  startDate: '2023-04-01',
  endDate: '2023-12-31',
  state: 'ended',
  location: 'Tokyo',
  cardCount: 1,
  image: '/images/events/CS-2023.webp',
  packs: [
    // A pack visual is given when its file is on disk; a stage of the event has its own
    // dates and state, a plain pack none.
    {
      name: 'Paramount War',
      from: ['-PARAMOUNT WAR- [OP02]'],
      cardCount: 1,
      image: '/images/events/CS-2023-PARAMOUNT-WAR.webp',
      startDate: '2023-04-01',
      endDate: '2023-06-30',
      releasedAt: null,
      state: 'ended',
    },
    {
      name: 'Empty',
      from: ['Nowhere'],
      cardCount: 0,
      image: null,
      startDate: null,
      endDate: null,
      releasedAt: null,
      state: null,
    },
  ],
}

const PP: EventResponse = {
  code: 'PP',
  kind: 'PRODUCT',
  name: 'Promotion Packs',
  startDate: null,
  endDate: null,
  state: null,
  location: null,
  cardCount: 1,
  image: null,
  packs: [
    {
      name: '2022',
      from: ['Included in Promotion Pack 2022'],
      cardCount: 1,
      image: null,
      startDate: null,
      endDate: null,
      releasedAt: '2023-02-17',
      state: null,
    },
  ],
}

describe('GET /api/events', () => {
  it('lists every event with its number of prints and poster', async () => {
    expect(await $fetch<EventResponse[]>('/api/events')).toEqual([CS_2023, PP])
  })

  it('answers one event, 404 for an unknown one, 400 for a malformed code', async () => {
    expect(await $fetch<EventResponse>('/api/events/CS-2023')).toEqual(CS_2023)
    expect((await fetch('/api/events/CS-1999')).status).toBe(404)
    expect((await fetch('/api/events/cs-2023')).status).toBe(400)
  })

  it('lists the prints of an event, which stay in their own set', async () => {
    const list = await $fetch<CardListResponse>('/api/events/CS-2023/cards')
    expect(list.data.map((c) => [c.id, c.set, c.events])).toEqual([
      ['OP02-024', 'OP-02', ['CS-2023']],
    ])
    expect((await fetch('/api/events/CS-1999/cards')).status).toBe(404)
  })

  it('lists the prints of one pack of an event', async () => {
    const pack = await $fetch<CardListResponse>('/api/events/CS-2023/cards', {
      query: { pack: 'Paramount War' },
    })
    expect(pack.data.map((c) => c.id)).toEqual(['OP02-024'])
    const empty = await $fetch<CardListResponse>('/api/events/CS-2023/cards', {
      query: { pack: 'Empty' },
    })
    expect(empty.meta.total).toBe(0)
    expect((await fetch('/api/events/CS-2023/cards?pack=Unknown')).status).toBe(
      400,
    )
  })

  it('filters the catalog by event', async () => {
    const list = await $fetch<CardListResponse>('/api/cards', {
      query: { event: 'CS-2023', set: 'OP-02' },
    })
    expect(list.data.map((c) => c.id)).toEqual(['OP02-024'])
    const other = await $fetch<CardListResponse>('/api/cards', {
      query: { event: 'CS-2023', set: 'OP-01' },
    })
    expect(other.meta.total).toBe(0)
  })

  it('names the championship in full in the breadcrumb trail and the description', async () => {
    const page = await $fetch<string>('/events/CS-2023')
    expect(page).toMatch(
      /<meta name="description" content="Championship 2023: /,
    )
    expect(page).toMatch(/"position":2,"name":"Championship 2023"/)
  })

  it('opens from the page of a card on the tab of its product, even one that names a set', async () => {
    const page = await $fetch<string>('/cards/OP02-024')
    expect(page).toContain('href="/events/CS-2023?pack=Paramount+War"')
  })

  it('serves the event posters, and only them', async () => {
    const image = await fetch('/images/events/CS-2023.webp')
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/webp')
    for (const file of ['CS-2024.webp', 'OP-01.webp', '..%2Fsecret.webp'])
      expect((await fetch(`/images/events/${file}`)).status, file).toBe(404)
  })
})

describe('sitemap', () => {
  it('lists the event pages and the sleeves page', async () => {
    const xml = await $fetch<string>('/sitemap.xml', { responseType: 'text' })
    expect(xml).toMatch(/<loc>http:\/\/[^<]+\/events\/CS-2023<\/loc><lastmod>/)
    expect(xml).toMatch(/<loc>http:\/\/[^<]+\/sleeves<\/loc>/)
  })
})
