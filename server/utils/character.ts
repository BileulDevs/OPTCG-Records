import type { H3Event } from 'h3'
import type { Prisma } from '../generated/prisma/client.ts'
import { COLORS } from '#shared/card-values'
import type { CharacterLink, Language } from '#shared/schemas/card'
import type {
  CharacterItem,
  CharacterResponse,
} from '#shared/schemas/character'
import {
  type Character,
  findCharacter,
  groupByCharacter,
} from './character-names.ts'
import { byRank, type Print } from './sleeve-card.ts'

/** As long as the API answers made from it (nuxt.config.ts). */
const CACHE_SECONDS = 3600

/** How many of its cards a character puts forward. */
const HIGHLIGHTS = 5

const PRINT_SELECT = {
  id: true,
  code: true,
  artVariant: true,
  name: true,
  type: true,
  language: true,
  rarity: true,
  specialRarities: true,
} satisfies Prisma.CardSelect

/** The best print of each card number: alone on the card, then in English, then the highest. */
function bestPrints<P extends Print & { code: string }>(prints: P[]): P[] {
  const isShared = (print: P) => Number(print.name.includes('&'))
  const isForeign = (print: P) => Number(print.language !== 'EN')
  const sorted = prints.toSorted(
    (a, b) =>
      isShared(a) - isShared(b) || isForeign(a) - isForeign(b) || byRank(a, b),
  )
  return [...Map.groupBy(sorted, ({ code }) => code).values()].map(
    ([best]) => best!,
  )
}

/** Every character, by name. Most API routes read it: kept in the cache they share. */
export const allCharacters = defineCachedFunction(
  async (): Promise<(Character & CharacterItem)[]> => {
    const [prints, sleeves] = await Promise.all([
      prisma.card.findMany({ select: PRINT_SELECT, orderBy: { id: 'asc' } }),
      prisma.sleeve.findMany({ select: { slug: true, character: true } }),
    ])
    const byCode = Map.groupBy(prints, ({ code }) => code)
    const cards = [...byCode.values()].map(([base]) => base!)
    return groupByCharacter(cards, sleeves).map((character) => {
      const own = character.codes.flatMap((code) => byCode.get(code)!)
      const played = own.filter(({ type }) => type !== 'DON')
      const best = bestPrints(played)
      const { id, language } = best[0]!
      return {
        ...character,
        cardCount: played.length,
        uniqueCount: best.length,
        donCount: own.length - played.length,
        sleeveCount: character.sleeves.length,
        image: cardImage(id, language),
      }
    })
  },
  { name: 'characters', maxAge: CACHE_SECONDS },
)

const toCharacterItem = ({
  codes: _codes,
  sleeves: _sleeves,
  ...item
}: Character & CharacterItem): CharacterItem => item

export const listCharacters = async (): Promise<CharacterItem[]> =>
  (await allCharacters()).map(toCharacterItem)

export async function getCharacterOr404(
  event: H3Event,
): Promise<CharacterResponse> {
  const name = getRouterParam(event, 'name', { decode: true })!
  const character = findCharacter(await allCharacters(), name)
  if (!character) {
    throw createError({
      statusCode: 404,
      message: `Character ${name} not found`,
    })
  }
  const prints = await prisma.card.findMany({
    where: { code: { in: character.codes }, type: { not: 'DON' } },
    select: {
      ...PRINT_SELECT,
      colors: true,
      set: { select: { releasedAt: true } },
    },
    orderBy: { id: 'asc' },
  })
  const releases = prints
    .flatMap(({ set }) => set.releasedAt?.toISOString().slice(0, 10) ?? [])
    .sort()
  return {
    ...toCharacterItem(character),
    colors: COLORS.map((color) => ({
      color,
      cardCount: prints.filter((p) => p.colors.includes(color)).length,
    })).filter(({ cardCount }) => cardCount),
    firstReleasedAt: releases[0] ?? null,
    highlights: bestPrints(prints)
      .slice(0, HIGHLIGHTS)
      .map(({ id, code, artVariant, name, type, language }) => ({
        id,
        code,
        artVariant,
        name,
        type,
        language: language as Language,
        image: cardImage(id, language),
      })),
  }
}

/** The card numbers or the sleeves of these characters; an unknown one has none. */
export async function ofCharacters(
  names: string[],
  kind: 'codes' | 'sleeves',
): Promise<string[]> {
  const characters = await allCharacters()
  return names.flatMap((name) => findCharacter(characters, name)?.[kind] ?? [])
}

/** The characters of a card number or of a sleeve, to link to their pages. */
export const charactersWith = (
  characters: Character[],
  kind: 'codes' | 'sleeves',
  value: string,
): CharacterLink[] =>
  characters
    .filter((character) => character[kind].includes(value))
    .map(({ slug, name }) => ({ slug, name }))
