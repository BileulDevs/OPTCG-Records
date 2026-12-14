import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { CardInput } from '../../shared/schemas/card'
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
beforeAll(() => loadFixtures(prisma))
afterAll(() => prisma.$disconnect())

const fixtures: CardInput[] = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../fixtures/normalized/OP-01.json', import.meta.url),
    ),
    'utf8',
  ),
)
const otama = fixtures.find((c) => c.code === 'OP01-006' && !c.artVariant)!
/** A print the fixtures lack: Otama's second reprint. */
const newPrint: CardInput = { ...otama, artVariant: 'r2', sourceUrl: null }

const admin = (method: string, path: string, body?: unknown) =>
  fetch(`/api/admin/cards${path}`, {
    method,
    headers: {
      authorization: `Bearer ${TEST_ADMIN_TOKEN}`,
      'content-type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

describe('admin card routes', () => {
  it('refuse every write without the token', async () => {
    for (const [method, path] of [
      ['POST', ''],
      ['PUT', '/OP01-006'],
      ['DELETE', '/OP01-006'],
    ] as const) {
      const response = await fetch(`/api/admin/cards${path}`, {
        method,
        headers: { 'content-type': 'application/json' },
        body: method === 'DELETE' ? undefined : JSON.stringify(otama),
      })
      expect(response.status, method).toBe(401)
    }
    expect(await prisma.card.count()).toBe(12)
  })

  it('creates a print as MANUAL, then refuses it a second time', async () => {
    const response = await admin('POST', '', newPrint)
    expect(response.status).toBe(201)
    expect(response.headers.get('location')).toBe(
      '/api/cards/OP01-006?variant=r2',
    )
    expect(await response.json()).toMatchObject({
      id: 'OP01-006_r2',
      set: 'OP-01',
      source: 'MANUAL',
    })
    const row = await prisma.card.findUniqueOrThrow({
      where: { id: 'OP01-006_r2' },
    })
    expect(row).toMatchObject({ source: 'MANUAL', searchName: 'otama' })

    const again = await admin('POST', '', newPrint)
    expect(again.status).toBe(409)
    expect((await again.json()).error.code).toBe('CONFLICT')
  })

  it('validates the body with the card schema, set included', async () => {
    const { name: _name, ...nameless } = otama
    const invalid = await admin('POST', '', { ...nameless, cost: -1 })
    expect(invalid.status).toBe(400)
    const paths = (await invalid.json()).error.details.map(
      (d: { path: string }) => d.path,
    )
    expect(paths).toEqual(expect.arrayContaining(['name', 'cost']))

    const unknownSet = await admin('POST', '', {
      ...newPrint,
      artVariant: 'r3',
      set: 'OP-99',
    })
    expect(unknownSet.status).toBe(400)
    expect((await unknownSet.json()).error.details).toEqual([
      { path: 'set', message: 'Unknown set OP-99' },
    ])
  })

  it('replaces a print, which becomes MANUAL', async () => {
    const response = await admin('PUT', '/OP01-006', { ...otama, power: 1000 })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      id: 'OP01-006',
      power: 1000,
      source: 'MANUAL',
    })
    expect(
      await prisma.card.findUniqueOrThrow({ where: { id: 'OP01-006' } }),
    ).toMatchObject({ power: 1000, source: 'MANUAL' })
  })

  it('refuses a PUT whose body is another print, or an unknown print', async () => {
    const mismatch = await admin('PUT', '/OP01-006', newPrint)
    expect(mismatch.status).toBe(400)
    expect((await mismatch.json()).error.details[0].path).toBe('code')

    const missing = await admin('PUT', '/OP01-006_r9', {
      ...otama,
      artVariant: 'r9',
    })
    expect(missing.status).toBe(404)
    expect((await admin('PUT', '/bad', otama)).status).toBe(400)
  })

  it('deletes a print once', async () => {
    const response = await admin('DELETE', '/OP01-006_r2')
    expect(response.status).toBe(204)
    expect(
      await prisma.card.findUnique({ where: { id: 'OP01-006_r2' } }),
    ).toBeNull()
    expect((await admin('DELETE', '/OP01-006_r2')).status).toBe(404)
  })
})

describe('admin set routes', () => {
  const sets = (method: string, path: string, body?: unknown) =>
    fetch(`/api/admin/sets${path}`, {
      method,
      headers: {
        authorization: `Bearer ${TEST_ADMIN_TOKEN}`,
        'content-type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  it('refuse every write without the token', async () => {
    for (const [method, path] of [
      ['POST', ''],
      ['PUT', '/OP-01'],
      ['DELETE', '/OP-01'],
    ] as const) {
      const response = await fetch(`/api/admin/sets${path}`, {
        method,
        headers: { 'content-type': 'application/json' },
        body: method === 'DELETE' ? undefined : '{"code":"OP-30","name":null}',
      })
      expect(response.status, method).toBe(401)
    }
  })

  it('creates a set, then refuses it a second time', async () => {
    const body = { code: 'OP-30', name: 'BOOSTER PACK -TEST- [OP-30]' }
    const response = await sets('POST', '', body)
    expect(response.status).toBe(201)
    expect(response.headers.get('location')).toBe('/api/sets/OP-30')
    expect(await response.json()).toEqual({
      ...body,
      cardCount: 0,
      releasedCount: 0,
      productCount: 0,
      releasedAt: null,
      image: null,
    })
    expect((await sets('POST', '', body)).status).toBe(409)
  })

  it('validates the body', async () => {
    const invalid = await sets('POST', '', { code: 'OP30', name: '', extra: 1 })
    expect(invalid.status).toBe(400)
    const paths = (await invalid.json()).error.details.map(
      (d: { path: string }) => d.path,
    )
    expect(paths).toEqual(expect.arrayContaining(['code', 'name']))
  })

  it('renames a set, but not its code', async () => {
    const response = await sets('PUT', '/OP-30', { name: 'Renamed' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      code: 'OP-30',
      name: 'Renamed',
      cardCount: 0,
      releasedCount: 0,
      productCount: 0,
      releasedAt: null,
      image: null,
    })
    expect(
      (await sets('PUT', '/OP-30', { code: 'OP-31', name: 'x' })).status,
    ).toBe(400)
    expect((await sets('PUT', '/OP-99', { name: 'x' })).status).toBe(404)
  })

  it('deletes an empty set only', async () => {
    const full = await sets('DELETE', '/OP-01')
    expect(full.status).toBe(409)
    expect((await full.json()).error.message).toMatch(/still has \d+ cards/)
    expect(await prisma.cardSet.count({ where: { code: 'OP-01' } })).toBe(1)

    expect((await sets('DELETE', '/OP-30')).status).toBe(204)
    expect((await sets('DELETE', '/OP-30')).status).toBe(404)
  })
})

describe('API cache after admin writes', () => {
  const kawamatsu = fixtures.find((c) => c.code === 'OP01-037')!
  const power = async (path: string) => {
    const body = await (await fetch(path)).json()
    return (
      body.data?.find((c: CardInput & { id: string }) => c.id === 'OP01-037') ??
      body
    ).power
  }
  const card = '/api/cards/OP01-037'
  const list = '/api/cards?set=OP-01&limit=50'

  it('serves cached answers until an admin write clears them', async () => {
    expect(await power(card)).toBe(3000)
    expect(await power(list)).toBe(3000)

    // A change made behind the API's back stays hidden by the cache...
    await prisma.card.update({
      where: { id: 'OP01-037' },
      data: { power: 4444 },
    })
    expect(await power(card)).toBe(3000)

    // ...an admin write shows at once, in every cached answer.
    const put = await admin('PUT', '/OP01-037', { ...kawamatsu, power: 5555 })
    expect(put.status).toBe(200)
    expect(await power(card)).toBe(5555)
    expect(await power(list)).toBe(5555)
  })

  it('clears the cache on demand, e.g. after an import', async () => {
    await prisma.card.update({
      where: { id: 'OP01-037' },
      data: { power: 6666 },
    })
    expect(await power(card)).toBe(5555)

    const response = await fetch('/api/admin/cache', {
      method: 'DELETE',
      headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
    })
    expect(response.status).toBe(200)
    expect((await response.json()).cleared).toBeGreaterThan(0)
    expect(await power(card)).toBe(6666)
    expect((await fetch('/api/admin/cache', { method: 'DELETE' })).status).toBe(
      401,
    )
  })
})

describe('DON!! cards', () => {
  const luffyDon = {
    code: 'OP01-DON01',
    artVariant: null,
    name: 'DON!! (Monkey.D.Luffy)',
    type: 'DON',
    rarity: 'STANDARD',
    colors: [],
    cost: null,
    life: null,
    power: null,
    counter: null,
    attribute: [],
    traits: [],
    keywords: [],
    effects: [],
    trigger: null,
    effectText: null,
    block: null,
    imageUrl: null,
    set: 'OP-01',
    obtainedFrom: [],
    sourceUrl: null,
    source: 'MANUAL',
  }
  const ids = async (query: string) =>
    (await (await fetch(`/api/cards?${query}`)).json()).data.map(
      (c: { id: string }) => c.id,
    )

  it('are created like any print, with their versions', async () => {
    for (const card of [
      luffyDon,
      { ...luffyDon, artVariant: 'p1', rarity: 'GOLD' },
      { ...luffyDon, artVariant: 'p2', language: 'JP' },
    ]) {
      expect((await admin('POST', '', card)).status).toBe(201)
    }
  })

  it('come with the cards of their set', async () => {
    const set = await ids('set=OP-01&limit=50')
    expect(set).toEqual(
      expect.arrayContaining(['OP01-001', 'OP01-DON01', 'OP01-DON01_p1']),
    )
    expect(await ids('set=OP-01&type=DON')).toEqual([
      'OP01-DON01',
      'OP01-DON01_p1',
      'OP01-DON01_p2',
    ])
    expect(await ids('type=DON&rarity=GOLD')).toEqual(['OP01-DON01_p1'])
    expect(await ids('q=luffy&type=DON')).toEqual([
      'OP01-DON01',
      'OP01-DON01_p1',
      'OP01-DON01_p2',
    ])
  })

  it('keep every field, empty ones as null or []', async () => {
    const card = await (await fetch('/api/cards/OP01-DON01?variant=p1')).json()
    expect(card).toMatchObject({
      id: 'OP01-DON01_p1',
      type: 'DON',
      rarity: 'GOLD',
      colors: [],
      cost: null,
      power: null,
      effects: [],
      variants: ['p1', 'p2'],
      prints: [
        {
          id: 'OP01-DON01',
          artVariant: null,
          rarity: 'STANDARD',
          language: 'EN',
        },
        {
          id: 'OP01-DON01_p1',
          artVariant: 'p1',
          rarity: 'GOLD',
          language: 'EN',
        },
        {
          id: 'OP01-DON01_p2',
          artVariant: 'p2',
          rarity: 'STANDARD',
          language: 'JP',
        },
      ],
    })
    expect(Object.keys(card)).toContain('counter')
  })

  it('show as DON!! on the site', async () => {
    const page = await (await fetch('/cards/OP01-DON01')).text()
    expect(page).toContain('DON!!')
    expect(page).toContain('Version')
    // The versions show the page's language first; the Japanese print is a language away.
    expect(page).toContain('aria-pressed="true">EN <span')
    expect(page).toContain('aria-pressed="false">JP <span')
    expect(page).toContain('src="/images/don/en/OP01-DON01"')
  })

  it('have their images served as WebP', async () => {
    const image = await fetch('/images/don/en/OP01-DON01')
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/webp')
    for (const path of [
      'en/OP01-DON02',
      'en/OP01-001',
      'jp/OP01-DON01',
      'en/..%2Fpackage.json',
      'OP01-DON01',
    ]) {
      expect((await fetch(`/images/don/${path}`)).status, path).toBe(404)
    }
  })

  // Leave the shared test database as the fixtures made it, for the next test files.
  it('are deleted like any print', async () => {
    for (const id of ['OP01-DON01_p2', 'OP01-DON01_p1', 'OP01-DON01']) {
      expect((await admin('DELETE', `/${id}`)).status).toBe(204)
    }
  })
})
