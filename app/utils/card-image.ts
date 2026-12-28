import type { CardItem } from '#shared/schemas/card'

/** Back of a card, by type: red for Leaders, white for DON!!, blue for the deck. */
export function cardBackUrl(type: CardItem['type']): string {
  if (type === 'Leader') return '/images/backs/leader.webp'
  if (type === 'DON') return '/images/backs/don.webp'
  return '/images/backs/deck.webp'
}

export { cardImageUrl } from '#shared/card-values'
