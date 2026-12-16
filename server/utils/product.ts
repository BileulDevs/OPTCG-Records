import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { ProductResponse } from '#shared/schemas/product'

function productImage(slug: string): string | null {
  const dir = resolve(useRuntimeConfig().productImagesDir)
  return existsSync(join(dir, `${slug}.webp`))
    ? `/images/products/${slug}.webp`
    : null
}

export async function listSetProducts(
  code: string,
): Promise<ProductResponse[]> {
  const rows = await prisma.product.findMany({
    where: { sets: { some: { code } } },
    include: { sets: { select: { code: true }, orderBy: { code: 'asc' } } },
    orderBy: [{ releasedAt: 'desc' }, { slug: 'asc' }],
  })
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    kind: row.kind,
    releasedAt: row.releasedAt?.toISOString().slice(0, 10) ?? null,
    price: row.price,
    contents: row.contents,
    sets: row.sets.map((s) => s.code),
    sourceUrl: row.sourceUrl,
    image: productImage(row.slug),
  }))
}
