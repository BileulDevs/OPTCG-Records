import type { CharacterItem } from './schemas/character'

/** One card and nothing else: its page repeats the page of that card, search engines skip it. */
export const isIndexed = ({
  uniqueCount,
  donCount,
  sleeveCount,
}: CharacterItem): boolean => uniqueCount + donCount + sleeveCount > 1
