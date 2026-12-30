import type { CharacterItem } from '#shared/schemas/character'

/** What a character has, zeros left out, by the key of its label ("character.stats.*"). */
export const characterStats = (character: CharacterItem) =>
  (
    [
      ['cards', character.uniqueCount],
      ['versions', character.cardCount],
      ['don', character.donCount],
      ['sleeves', character.sleeveCount],
    ] as const
  ).filter(([, count]) => count)
