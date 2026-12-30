import { describe, expect, test } from 'vitest'
import {
  changedImages,
  checkSameMigrations,
  extraImages,
  migrationSql,
  missingMigrations,
  parseHost,
  parseListing,
} from '../../scripts/server.ts'

const file = (path: string, size = 10, mtime = 100) => ({ path, size, mtime })

describe('parseHost', () => {
  test('accepts user@address and ssh:// addresses', () => {
    expect(parseHost('ubuntu@203.0.113.10')).toBe('ubuntu@203.0.113.10')
    expect(parseHost('ssh://ubuntu@localhost:2222')).toBe(
      'ssh://ubuntu@localhost:2222',
    )
  })

  test.each([undefined, '', '-oProxyCommand=calc', 'host; rm -rf /'])(
    'refuses %s',
    (value) => {
      expect(() => parseHost(value)).toThrow('DEPLOY_HOST')
    },
  )
})

describe('changedImages', () => {
  test('keeps the new, resized and re-dated images only', () => {
    const remote = parseListing(
      '10 100.5000000000 same.webp\n9 100.0 cut short.webp\n10 99.9 older.webp\n',
    )
    const local = ['same.webp', 'cut short.webp', 'older.webp', 'new.webp'].map(
      (path) => file(path),
    )

    expect(changedImages(local, remote).map((f) => f.path)).toEqual([
      'cut short.webp',
      'older.webp',
      'new.webp',
    ])
  })

  test('sends everything to an empty server', () => {
    expect(changedImages([file('a.webp')], parseListing(''))).toHaveLength(1)
  })
})

describe('extraImages', () => {
  test('keeps only the images that are gone here, whatever their size or date', () => {
    const remote = [file('kept.webp', 9, 1), file('cards/cn/P/old name.webp')]

    expect(extraImages([file('kept.webp'), file('new.webp')], remote)).toEqual([
      'cards/cn/P/old name.webp',
    ])
  })

  test('refuses to compare with an empty folder: every image would go', () => {
    expect(() => extraImages([], [file('a.webp')])).toThrow('no image')
  })
})

describe('missingMigrations', () => {
  test('gives those the online database lacks, oldest first', () => {
    expect(missingMigrations(['1_init', '3_c', '2_b'], ['1_init'])).toEqual([
      '2_b',
      '3_c',
    ])
    expect(missingMigrations(['1_init'], ['1_init'])).toEqual([])
  })

  test('leaves an empty database alone: its structure comes with the data', () => {
    expect(missingMigrations(['1_init'], [])).toEqual([])
  })

  test('refuses code older than the online database', () => {
    expect(() => missingMigrations(['1_init'], ['1_init', '2_b'])).toThrow(
      '2_b',
    )
  })
})

describe('checkSameMigrations', () => {
  test('lets the data go to a database of the same structure, or an empty one', () => {
    expect(() => checkSameMigrations(['1', '2'], ['1', '2'])).not.toThrow()
    expect(() => checkSameMigrations(['1', '2'], [])).not.toThrow()
  })

  test.each([
    { here: ['1', '2_new'], online: ['1'] },
    { here: ['1'], online: ['1', '2_new'] },
  ])('names what differs: $here here, $online online', ({ here, online }) => {
    expect(() => checkSameMigrations(here, online)).toThrow('2_new')
  })
})

test('migrationSql runs a migration, then records it with the checksum of Prisma', () => {
  const sql = 'ALTER TABLE "Card" RENAME COLUMN "attribute" TO "attributes";\n'
  const lines = migrationSql('20261228000000_rename_attribute', sql).split('\n')
  expect(lines[0]).toBe(sql.trim())
  expect(lines.join('\n')).toContain(
    "'d6f4aea2cd5e819e01d6c31029de321a626a29a7e9965180e16e9958c12bfdce', '20261228000000_rename_attribute'",
  )
})
