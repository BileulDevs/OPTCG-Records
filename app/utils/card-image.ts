import type { CardItem } from '#shared/schemas/card'

/** Back of a card, by type: red for Leaders, white for DON!!, blue for the deck. */
export function cardBackUrl(type: CardItem['type']): string {
  if (type === 'Leader') return '/images/backs/leader.webp'
  if (type === 'DON') return '/images/backs/don.webp'
  return '/images/backs/deck.webp'
}

/**
 * Address of a print's image, in the folder of its language (EN when not given). The type is
 * null for a banlist card missing from the catalogue. DON!! images keep their own folder.
 */
export function cardImageUrl(card: {
  id: string
  type: CardItem['type'] | null
  language?: string
}): string {
  const lang = (card.language ?? 'EN').toLowerCase()
  return card.type === 'DON'
    ? `/images/don/${lang}/${card.id}`
    : `/images/cards/${lang}/${card.id}.webp`
}
