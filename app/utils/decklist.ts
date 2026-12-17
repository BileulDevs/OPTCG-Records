import { MAX_LIMIT, PRINT_ID } from '#shared/card-values'
import type { CardItem } from '#shared/schemas/card'

/** Cards of a full deck, without its Leader. */
export const DECK_SIZE = 50
const MAX_COPIES = 4
/** Distinct prints of a list, with or without a Leader: what one API request can load. */
export const MAX_ENTRIES = MAX_LIMIT
const NAME_LENGTH = 60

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
export function decodeDeck(value: string): DeckEntry[] {
  const counts = new Map<string, number>()
  for (const group of value.split('~')) {
    const dash = group.indexOf('-')
    if (dash < 1) continue
    for (const print of group.slice(dash + 1).split('.')) {
      const [, copies, number] = /^(?:(\d{1,2})x)?(.+)$/.exec(print) ?? []
      const id = `${group.slice(0, dash)}-${number}`
      if (!PRINT_ID.test(id) || id.includes('-DON')) continue
      const count = (counts.get(id) ?? 0) + Number(copies ?? 1)
      if (count > 0) counts.set(id, Math.min(count, DECK_SIZE))
    }
  }
  return [...counts].slice(0, MAX_ENTRIES).map(([id, count]) => ({ id, count }))
}

/** The name of a list, from its field or its link: on one line, and short. */
export function cleanName(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH).trim()
}

/** Copies of a card number a deck may hold: 4, unless the card itself allows any number. */
export function maxCopies(card: Pick<CardItem, 'effectText'>): number {
  return card.effectText?.includes('any number of this card in your deck')
    ? DECK_SIZE
    : MAX_COPIES
}

const TYPE_ORDER = ['Leader', 'Character', 'Event', 'Stage']

/** Characters, Events then Stages, each by cost. */
export function sortLines(lines: DeckLine[]): DeckLine[] {
  return lines.toSorted(
    (a, b) =>
      TYPE_ORDER.indexOf(a.card.type) - TYPE_ORDER.indexOf(b.card.type) ||
      (a.card.cost ?? 0) - (b.card.cost ?? 0) ||
      a.card.id.localeCompare(b.card.id, 'en'),
  )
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

/** Last column of the cost curve: 10 and more. */
const LAST_COST = 10

export interface DeckStats {
  total: number
  counter2000: number
  counter1000: number
  /** Cards that cannot help in defense: no counter value and no [Counter] effect. */
  bricks: number
  /** Copies per cost, from 0 to LAST_COST and more. */
  curve: number[]
}

export function deckStats(lines: DeckLine[]): DeckStats {
  const copies = (match: (card: CardItem) => boolean) =>
    lines.reduce((n, { card, count }) => n + (match(card) ? count : 0), 0)
  return {
    total: copies(() => true),
    counter2000: copies((c) => c.counter === 2000),
    counter1000: copies((c) => c.counter === 1000),
    bricks: copies(
      (c) => !c.counter && !c.effects.some((e) => e.timing === 'counter'),
    ),
    curve: Array.from({ length: LAST_COST + 1 }, (_, cost) =>
      copies((c) => Math.min(c.cost ?? 0, LAST_COST) === cost),
    ),
  }
}
