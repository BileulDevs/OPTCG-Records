import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { H3Event } from 'h3'
import { z } from 'zod'
import type { Sleeve } from '../generated/prisma/client.ts'
import { SleeveSlugSchema, type SleeveResponse } from '#shared/schemas/sleeve'

function sleeveImage(slug: string): string | null {
  const dir = resolve(useRuntimeConfig().sleeveImagesDir)
  return existsSync(join(dir, `${slug}.webp`))
    ? `/images/sleeves/${slug}.webp`
    : null
}

function toSleeveResponse(row: Sleeve): SleeveResponse {
  return {
    slug: row.slug,
    name: row.name,
    character: row.character,
    releasedAt: row.releasedAt?.toISOString().slice(0, 10) ?? null,
    obtainedFrom: row.obtainedFrom,
    sourceUrl: row.sourceUrl,
    image: sleeveImage(row.slug),
  }
}

export async function listSleeves(): Promise<SleeveResponse[]> {
  const rows = await prisma.sleeve.findMany({
    orderBy: [{ releasedAt: { sort: 'desc', nulls: 'last' } }, { slug: 'asc' }],
  })
  return rows.map(toSleeveResponse)
}

export async function getSleeveOr404(event: H3Event): Promise<SleeveResponse> {
  const { slug } = await getValidatedRouterParams(
    event,
    z.object({ slug: SleeveSlugSchema }).parse,
  )
  const row = await prisma.sleeve.findUnique({ where: { slug } })
  if (!row)
    throw createError({ statusCode: 404, message: `Sleeve ${slug} not found` })
  return toSleeveResponse(row)
}
