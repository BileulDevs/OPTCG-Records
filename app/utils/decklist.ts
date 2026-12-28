import { ATTRIBUTES, MAX_LIMIT, PRINT_ID, RARITIES } from '#shared/card-values'
import type { CardItem } from '#shared/schemas/card'

/** Cards of a full deck, without its Leader. */
export const DECK_SIZE = 50
const MAX_COPIES = 4
/** Distinct prints of a list, with or without a Leader: what one API request can load. */
export const MAX_ENTRIES = MAX_LIMIT

/** What the picker offers: cards sharing a trait of the Leader, every card, or the Leaders. */
export type DeckScope = 'suggested' | 'all' | 'leaders'

/** One print of the deck, with its number of copies. */
export interface DeckEntry {
  id: string
  count: number
}

/** The same, once its card is known. */
export interface DeckLine {
  card: CardItem
  count: number
}

/**
 * A deck as a query value, kept short and readable: prints grouped by set, "~" between the
 * sets, "." between the prints, "4x" before the number when there are several copies.
 * "OP01-001.4x016~ST01-2x012_p1". None of these characters is escaped in a URL.
 */
export function encodeDeck(entries: DeckEntry[]): string {
  const bySet = Map.groupBy(
    entries.toSorted((a, b) => a.id.localeCompare(b.id, 'en')),
    ({ id }) => id.slice(0, id.indexOf('-')),
  )
  return [...bySet]
    .map(([set, prints]) => {
      const numbers = prints.map(
        ({ id, count }) =>
          `${count > 1 ? `${count}x` : ''}${id.slice(set.length + 1)}`,
      )
      return `${set}-${numbers.join('.')}`
    })
    .join('~')
}

/** The deck of a link; what is not a print id, or not a card to play, is left out. */
export function decodeDeck(value: string, max = DECK_SIZE): DeckEntry[] {
  const counts = new Map<string, number>()
  for (const group of value.split('~')) {
    const dash = group.indexOf('-')
    if (dash < 1) continue
    for (const print of group.slice(dash + 1).split('.')) {
      const [, copies, number] = /^(?:(\d{1,2})x)?(.+)$/.exec(print) ?? []
      const id = `${group.slice(0, dash)}-${number}`
      if (!PRINT_ID.test(id) || id.includes('-DON')) continue
      const count = (counts.get(id) ?? 0) + Number(copies ?? 1)
      if (count > 0) counts.set(id, Math.min(count, max))
    }
  }
  return [...counts].slice(0, MAX_ENTRIES).map(([id, count]) => ({ id, count }))
}

/** Copies of a card number a deck may hold: 4, unless the card itself allows any number. */
export function maxCopies(card: Pick<CardItem, 'effectText'>): number {
  return card.effectText?.includes('any number of this card in your deck')
    ? DECK_SIZE
    : MAX_COPIES
}

const DECK_TYPES = ['Character', 'Event', 'Stage']
const TYPE_ORDER = ['Leader', ...DECK_TYPES]

/** Characters, Events then Stages, each by cost. */
export function sortLines(lines: DeckLine[]): DeckLine[] {
  return lines.toSorted(
    (a, b) =>
      TYPE_ORDER.indexOf(a.card.type) - TYPE_ORDER.indexOf(b.card.type) ||
      (a.card.cost ?? 0) - (b.card.cost ?? 0) ||
      a.card.id.localeCompare(b.card.id, 'en'),
  )
}

const PREVIEW_CARDS = 3

/**
 * The cards of the link preview, the middle one first: the Leader, if any, then the strongest
 * cards, each number once. None for a deck that has fewer than three.
 */
export function previewCards(
  leader: CardItem | null,
  lines: DeckLine[],
): string[] {
  const strongest = lines
    .map((line) => line.card)
    .toSorted(
      (a, b) =>
        (b.power ?? -1) - (a.power ?? -1) ||
        (b.cost ?? 0) - (a.cost ?? 0) ||
        // An alternate art before the base one.
        b.id.localeCompare(a.id, 'en'),
    )
  const cards = [...(leader ? [leader] : []), ...strongest]
  const shown = cards
    .filter((card, i) => cards.findIndex((c) => c.code === card.code) === i)
    .slice(0, PREVIEW_CARDS)
  return shown.length === PREVIEW_CARDS ? shown.map((card) => card.id) : []
}

/**
 * The deck for the simulator, one card number per line ("4xOP01-016"), the Leader first. Its
 * prints do not matter there: the alternate arts are counted with the base one.
 */
export function exportDeck(leader: CardItem | null, lines: DeckLine[]): string {
  const counts = new Map<string, number>(leader ? [[leader.code, 1]] : [])
  for (const { card, count } of lines)
    counts.set(card.code, (counts.get(card.code) ?? 0) + count)
  return [...counts].map(([code, count]) => `${count}x${code}`).join('\n')
}

/** Last column of the curves: a cost of 10 and more, a power of 10000 and more. */
const LAST_COLUMN = 10

export interface DeckStats {
  total: number
  counter2000: number
  counter1000: number
  /** Cards that cannot help in defense: no counter value and no [Counter] effect. */
  bricks: number
  /** Copies per cost, from 0 to LAST_COLUMN and more. */
  cost: number[]
  /** Characters per thousand of power, from 0 to LAST_COLUMN and more. */
  power: number[]
  type: Record<string, number>
  rarity: Record<string, number>
  /** A card with two attributes counts in both. */
  attribute: Record<string, number>
}

export function deckStats(lines: DeckLine[]): DeckStats {
  const copies = (match: (card: CardItem) => boolean) =>
    lines.reduce((n, { card, count }) => n + (match(card) ? count : 0), 0)
  const curve = (column: (card: CardItem) => number | null) =>
    Array.from({ length: LAST_COLUMN + 1 }, (_, i) =>
      copies((c) => {
        const at = column(c)
        return at !== null && Math.min(at, LAST_COLUMN) === i
      }),
    )
  const tally = <T extends string>(
    values: readonly T[],
    has: (card: CardItem, value: T) => boolean,
  ) => Object.fromEntries(values.map((v) => [v, copies((c) => has(c, v))]))
  const attribute = tally(ATTRIBUTES, (c, v) => c.attributes.includes(v))
  return {
    total: copies(() => true),
    counter2000: copies((c) => c.counter === 2000),
    counter1000: copies((c) => c.counter === 1000),
    bricks: copies(
      (c) => !c.counter && !c.effects.some((e) => e.timing === 'counter'),
    ),
    cost: curve((c) => c.cost ?? 0),
    power: curve((c) =>
      c.type === 'Character' ? Math.floor((c.power ?? 0) / 1000) : null,
    ),
    type: tally(DECK_TYPES, (c, v) => c.type === v),
    rarity: tally(
      RARITIES.filter((r) => r !== 'L'),
      (c, v) => c.rarity === v,
    ),
    // "?" is on two cards only: shown when the deck has one.
    attribute: Object.fromEntries(
      Object.entries(attribute).filter(([v, count]) => v !== '?' || count),
    ),
  }
}
