/** A deck kept in the browser of the visitor. */
export interface KeptDeck {
  /** As its address holds it: encodeDeck(). */
  deck: string
  name: string
  /** Print id of its Leader. */
  leader: string | null
  /** Its cards, without the Leader. */
  total: number
}
export type DeckAddress = Partial<Pick<KeptDeck, 'deck' | 'name'>>

/** A deck is known by its address alone: no number to carry from one page to the next. */
export const isSameDeck = (a: DeckAddress, b: DeckAddress): boolean =>
  a.deck === b.deck && (a.name ?? '') === (b.name ?? '')

export function withoutDeck(decks: KeptDeck[], gone: DeckAddress): KeptDeck[] {
  const at = decks.findIndex((deck) => isSameDeck(deck, gone))
  return decks.filter((_, i) => i !== at)
}

/** The latest first: this deck, in place of what it was before its change. */
export const keepDeck = (
  decks: KeptDeck[],
  deck: KeptDeck,
  before: DeckAddress = {},
): KeptDeck[] => [deck, ...withoutDeck(decks, before)]

const isKeptDeck = (value: unknown): value is KeptDeck => {
  const { deck, name, leader, total } = (value ?? {}) as Partial<KeptDeck>
  return (
    typeof deck === 'string' &&
    deck !== '' &&
    typeof name === 'string' &&
    (leader === null || typeof leader === 'string') &&
    typeof total === 'number'
  )
}

/** What the browser holds, which anything can have changed: only what reads as a deck. */
export function readDecks(stored: string | null): KeptDeck[] {
  try {
    const decks: unknown = JSON.parse(stored ?? '[]')
    return Array.isArray(decks) ? decks.filter(isKeptDeck) : []
  } catch {
    return []
  }
}
