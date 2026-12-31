import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { exportTables } from '../../scripts/export-all'
import { readExport } from '../../scripts/seed-data'
import { createTestClient, FIXTURE_DIR, loadFixtures } from './helpers'

const prisma = createTestClient()

afterAll(() => prisma.$disconnect())

describe('seed of the test dataset', () => {
  beforeAll(() =>
    loadFixtures(prisma, {
      banlist: [
        {
          kind: 'BANNED',
          cardCodes: ['OP02-024'],
          effectiveFrom: '2023-12-08',
          liftedAt: '2026-04-01',
        },
      ],
    }),
  )

  it('creates every set and print', async () => {
    const sets = await prisma.cardSet.findMany({ orderBy: { code: 'asc' } })
    expect(sets.map((s) => s.code)).toEqual([
      'EB-01',
      'OP-01',
      'OP-02',
      'P',
      'ST-11',
    ])
    expect(await prisma.card.count()).toBe(12)
    const leader = await prisma.card.findUniqueOrThrow({
      where: { id: 'OP01-001_p1' },
      include: { set: true },
    })
    expect(leader).toMatchObject({
      code: 'OP01-001',
      artVariant: 'p1',
      type: 'Leader',
      life: 5,
      cost: null,
      searchName: 'roronoa zoro',
      set: { code: 'OP-01' },
    })
  })

  it('records the other sets a print came out in', async () => {
    const releasedIn = async (id: string) =>
      (
        await prisma.card.findUniqueOrThrow({
          where: { id },
          select: { releasedIn: true },
        })
      ).releasedIn
    expect(await releasedIn('OP01-006_r1')).toEqual(['PRB-01'])
    // A combined booster counts for both its sets.
    expect(await releasedIn('EB01-023_p1')).toEqual(['EB-04', 'OP-14'])
    expect(await releasedIn('OP01-006')).toEqual([])
  })

  it('records when each print came out', async () => {
    const prints = await prisma.card.findMany({
      select: { id: true, releasedAt: true },
    })
    expect(
      Object.fromEntries(prints.map((p) => [p.id, p.releasedAt])),
    ).toMatchObject({
      'OP01-001': '2022-12-02',
      'OP02-024': '2023-03-10',
      // A promo has the date of its product, here its month alone.
      'P-001': '2023-01',
      // From products without a date.
      'OP01-006_r1': null,
      'EB01-023_p2': null,
    })
  })

  it('refuses a release date that is not a day or a month', async () => {
    for (const releasedAt of ['2023', '2023-13', '2023-01-32', '17/02/2023'])
      await expect(
        prisma.card.update({ where: { id: 'P-001' }, data: { releasedAt } }),
        releasedAt,
      ).rejects.toThrow('Card_releasedAt_check')
  })

  it('links each event to its prints', async () => {
    const event = await prisma.event.findUniqueOrThrow({
      where: { code: 'CS-2023' },
      include: { cards: { select: { id: true } } },
    })
    expect(event.cards.length).toBeGreaterThan(0)
    expect(event.packs).toHaveLength(2)
  })

  it('loads the other tables', async () => {
    expect(await prisma.restriction.findMany()).toMatchObject([
      { kind: 'BANNED', cardCodes: ['OP02-024'], maxCopies: null },
    ])
  })

  it('gives back the same export', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'seed-'))
    try {
      await exportTables(prisma, dir)
      const [again, fixture] = await Promise.all([
        readExport(dir),
        readExport(FIXTURE_DIR),
      ])
      expect(again).toEqual({ ...fixture, banlist: again.banlist })
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('a seed over a changed database', () => {
  beforeAll(async () => {
    await loadFixtures(prisma)
    await prisma.card.update({
      where: { id: 'OP01-001_p1' },
      data: { power: 9999 },
    })
    await prisma.cardSet.create({ data: { code: 'OP-99' } })
    await loadFixtures(prisma)
  })

  it('puts the database back as the export', async () => {
    expect(
      await prisma.card.findUniqueOrThrow({ where: { id: 'OP01-001_p1' } }),
    ).toMatchObject({ power: 5000 })
    expect(
      await prisma.cardSet.findUnique({ where: { code: 'OP-99' } }),
    ).toBeNull()
  })
})

describe('an old export', () => {
  it('loads without events, with the products of the sets, the source of each card, its "attribute" and its "imageUrl"', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'seed-'))
    try {
      await cp(FIXTURE_DIR, dir, { recursive: true })
      await rm(join(dir, 'events.json'))
      await writeFile(join(dir, 'products.json'), '[{ "slug": "dp01" }]')
      // Those exports wrote no event on the cards either, a source since removed, the
      // attributes in the singular, and where the image comes from as "imageUrl".
      for (const name of [
        'OP-02.json',
        'OP-01.json',
        'EB-01.json',
        'P.json',
        'ST-11.json',
      ]) {
        const file = join(dir, name)
        const cards = JSON.parse(await readFile(file, 'utf8')) as {
          attributes: string[]
          sourceImageUrl: string | null
        }[]
        await writeFile(
          file,
          JSON.stringify(
            cards.map(({ attributes, sourceImageUrl, ...c }) => ({
              ...c,
              attribute: attributes,
              imageUrl: sourceImageUrl,
              events: [],
              source: 'MANUAL',
            })),
          ),
        )
      }
      const data = await readExport(dir)
      expect(data.events).toEqual([])
      expect(data.cards.every((c) => c.events.length === 0)).toBe(true)
      const now = await readExport(FIXTURE_DIR)
      const renamed = (cards: typeof now.cards) =>
        cards.map((c) => [c.attributes, c.sourceImageUrl])
      expect(renamed(data.cards)).toEqual(renamed(now.cards))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
