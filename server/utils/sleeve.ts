import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { H3Event } from 'h3'
import { z } from 'zod'
import type { Sleeve } from '../generated/prisma/client.ts'
import { characterName, highestPrint, type Print } from './sleeve-card.ts'
import { SleeveSlugSchema, type SleeveResponse } from '#shared/schemas/sleeve'
import type { Character } from './character-names.ts'

function sleeveImage(slug: string): string | null {
  const dir = resolve(useRuntimeConfig().sleeveImagesDir)
  return existsSync(join(dir, `${slug}.webp`))
    ? `/images/sleeves/${slug}.webp`
    : null
}

/** The prints of the characters shown on these sleeves. */
async function characterPrints(rows: Sleeve[]): Promise<Print[]> {
  const names = new Set(
    rows.map((row) => characterName(row.character ?? '')).filter(Boolean),
  )
  return prisma.card.findMany({
    where: { OR: [...names].map((name) => ({ name: { startsWith: name } })) },
    select: {
      id: true,
      name: true,
      artVariant: true,
      rarity: true,
      specialRarities: true,
      language: true,
    },
    orderBy: { id: 'asc' },
  })
}

function toSleeveResponse(
  row: Sleeve,
  prints: Print[],
  characters: Character[],
): SleeveResponse {
  return {
    slug: row.slug,
    name: row.name,
    character: row.character,
    characters: charactersWith(characters, 'sleeves', row.slug),
    releasedAt: row.releasedAt?.toISOString().slice(0, 10) ?? null,
    obtainedFrom: row.obtainedFrom,
    sourceUrl: row.sourceUrl,
    image: sleeveImage(row.slug),
    card: highestPrint(characterName(row.character ?? ''), prints),
  }
}

/** Every sleeve, or those of these characters. */
export async function listSleeves(names?: string[]): Promise<SleeveResponse[]> {
  const rows = await prisma.sleeve.findMany({
    where: names && { slug: { in: await ofCharacters(names, 'sleeves') } },
    orderBy: [{ releasedAt: { sort: 'desc', nulls: 'last' } }, { slug: 'asc' }],
  })
  const [prints, characters] = await Promise.all([
    characterPrints(rows),
    allCharacters(),
  ])
  return rows.map((row) => toSleeveResponse(row, prints, characters))
}

export async function getSleeveOr404(event: H3Event): Promise<SleeveResponse> {
  const { slug } = await getValidatedRouterParams(
    event,
    z.object({ slug: SleeveSlugSchema }).parse,
  )
  const row = await prisma.sleeve.findUnique({ where: { slug } })
  if (!row)
    throw createError({ statusCode: 404, message: `Sleeve ${slug} not found` })
  return toSleeveResponse(
    row,
    await characterPrints([row]),
    await allCharacters(),
  )
}
