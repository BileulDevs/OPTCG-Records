import { readdirSync } from 'node:fs'
import { sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { openApiDocument } from '../../server/utils/openapi'

type Json = Record<string, unknown>
const doc = openApiDocument('https://api.example.com', 'Test site') as Json & {
  paths: Record<string, Record<string, Json>>
  components: { schemas: Json }
}

/** OpenAPI path of each GET route file under server/api: [code] → {code}. */
function routePaths(): string[] {
  const root = fileURLToPath(new URL('../../server/api', import.meta.url))
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  return files
    .filter((f) => f.endsWith('.get.ts'))
    .map((f) =>
      `/api/${f.split(sep).join('/')}`
        .replace(/\.get\.ts$/, '')
        .replace(/\/index$/, '')
        .replace(/\[(\w+)\]/g, '{$1}'),
    )
    .sort()
}

describe('openApiDocument', () => {
  it('describes every public route, and only those', () => {
    expect(Object.keys(doc.paths).sort()).toEqual(routePaths())
  })

  it('gives each operation a curl example against the serving host', () => {
    for (const [path, item] of Object.entries(doc.paths)) {
      const [sample] = item.get!['x-codeSamples'] as { source: string }[]
      expect(sample!.source).toMatch(
        /^curl "https:\/\/api\.example\.com\/api\//,
      )
      expect(sample!.source, path).toContain(path.split('{')[0])
    }
  })

  it('resolves every $ref to a component schema', () => {
    const refs = JSON.stringify(doc).match(/#\/components\/schemas\/\w+/g)!
    for (const ref of new Set(refs)) {
      expect(doc.components.schemas).toHaveProperty(ref.split('/').pop()!)
    }
  })

  it('takes the card fields from the shared schema', () => {
    const card = doc.components.schemas.Card as { required: string[] }
    expect(card.required).toEqual(
      expect.arrayContaining(['id', 'code', 'artVariant', 'effects', 'set']),
    )
  })
})

describe('route groups', () => {
  it('puts every route in one of the declared groups', () => {
    const declared = (doc.tags as { name: string }[]).map((t) => t.name)
    expect(declared).toEqual([
      'Cards',
      'Characters',
      'Traits',
      'Artists',
      'Sets',
      'Events',
      'Restrictions',
      'Sleeves',
      'Service',
    ])
    for (const [path, item] of Object.entries(doc.paths)) {
      const tags = item.get?.tags as string[] | undefined
      expect(tags, path).toHaveLength(1)
      expect(declared, path).toContain(tags![0])
    }
  })
})

describe('operation ids', () => {
  it('gives every route a unique id, used by Swagger UI deep links', () => {
    const ids = Object.values(doc.paths).map((item) => item.get?.operationId)
    expect(
      ids.every((id) => typeof id === 'string' && /^[a-z]\w*$/i.test(id)),
    ).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
