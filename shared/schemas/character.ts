// The characters of the game, each with its cards, its DON!! cards and its sleeves.
import type { CardItem, CharacterLink, COLORS } from './card'

/** GET /api/characters: one character. */
export interface CharacterItem extends CharacterLink {
  /** Its other names on cards, DON!! cards and sleeves: "Luffy-Tarou", "Nika". */
  otherNames: string[]
  /** Prints of its cards, variants included; its DON!! cards are counted apart. */
  cardCount: number
  /** Its different cards: card numbers. */
  uniqueCount: number
  /** Prints of its DON!! cards. */
  donCount: number
  sleeveCount: number
  /** Image of its best print, "/images/cards/en/OP05-119_p6.webp". */
  image: string
}

/** GET /api/characters/:name: one character, with what its page shows first. */
export interface CharacterResponse extends CharacterItem {
  /** Prints of its cards in each of its colors; a card of two colors counts in both. */
  colors: { color: (typeof COLORS)[number]; cardCount: number }[]
  /** Release of its first card, a day or its month alone ("2022-12"); null if unknown. */
  firstReleasedAt: string | null
  /** Its best prints, one per card number. */
  highlights: Pick<
    CardItem,
    'id' | 'code' | 'artVariant' | 'name' | 'type' | 'language' | 'image'
  >[]
}
