import type { CardItem } from '#shared/schemas/card'

/**
 * The first new cards of the site, from the last prints added and the last base cards, both
 * newest first. A new art of a card counts, another finish of a DON!! does not: the base cards
 * then complete the list.
 */
export function newCards<
  T extends Pick<CardItem, 'id' | 'type' | 'artVariant'>,
>(prints: T[], bases: T[], count: number): T[] {
  const news = prints.filter((c) => c.type !== 'DON' || !c.artVariant)
  const ids = new Set(news.map((c) => c.id))
  return [...news, ...bases.filter((c) => !ids.has(c.id))].slice(0, count)
}
