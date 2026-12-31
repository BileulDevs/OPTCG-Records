import type { CardItem, SetResponse } from '#shared/schemas/card'
import type {
  RestrictionResponse,
  RotationResponse,
} from '#shared/schemas/restrictions'
import {
  decodeDeck,
  DECK_SIZE,
  MAX_ENTRIES,
  maxCopies,
  type DeckEntry,
} from './decklist'

/** The tournament formats a deck is built for. */
export const DECK_FORMATS = ['standard', 'extra'] as const
export type DeckFormat = (typeof DECK_FORMATS)[number]

/** Why a deck cannot be played. */
export interface DeckProblem {
  kind:
    | 'noLeader'
    | 'total'
    | 'unknown'
    | 'leaders'
    | 'eventOnly'
    | 'copies'
    | 'color'
    | 'leaderRule'
    | 'banned'
    | 'restricted'
    | 'pair'
    | 'rotated'
    | 'tooRecent'
  /** Card number; none when the whole deck is concerned. */
  code?: string
  /** Copies allowed. */
  max?: number
  /** The card it cannot share a deck with. */
  pairedWith?: string
  /** First day it can be played: "2027-02-05". */
  from?: string
}

export interface DeckRules {
  format: DeckFormat
  banlist: RestrictionResponse[]
  rotation: RotationResponse
  sets: Pick<SetResponse, 'code' | 'releasedAt'>[]
  /** Day of the banlist and of the releases: "2026-12-27". */
  today: string
}

/** "4xOP01-016", "4 Nami (OP01-016)" or "OP01-016". */
const LIST_LINE = /^\s*(?:(\d{1,2})\s*[x×]?\s*)?.*?([A-Z]+\d*-\d{3,4})/i
/** The most copies a line or a link can write. */
const MAX_COUNT = 99
/** A new card number waits this long after its release, in every format but not in casual store events. */
const DAYS_BEFORE_PLAY = 7

/**
 * The prints of a pasted deck: the link of a decklist (or its value alone), else a list with
 * one card per line, as the simulator writes it.
 */
export function parseDeck(text: string): DeckEntry[] {
  const query = new URLSearchParams(text.trim().split(/[?#]/)[1])
  const linked = decodeDeck(query.get('deck') ?? text.trim(), MAX_COUNT)
  if (linked.length) return linked
  const counts = new Map<string, number>()
  for (const line of text.split('\n')) {
    const [, count, code] = LIST_LINE.exec(line) ?? []
    if (!code) continue
    const id = code.toUpperCase()
    const total = (counts.get(id) ?? 0) + Number(count ?? 1)
    if (total > 0) counts.set(id, Math.min(total, MAX_COUNT))
  }
  return [...counts].slice(0, MAX_ENTRIES).map(([id, count]) => ({ id, count }))
}

/** Copies per card number: the rules count every print of a card together. */
export function copiesByCode(entries: DeckEntry[]): Map<string, number> {
  const copies = new Map<string, number>()
  for (const { id, count } of entries) {
    const code = id.split('_')[0]!
    copies.set(code, (copies.get(code) ?? 0) + count)
  }
  return copies
}

/** What the text of a Leader keeps out of its deck, in the wordings printed so far. */
function deckRule({ effectText }: CardItem) {
  const text = effectText ?? ''
  const [, kind, cost] =
    /cannot include (cards|Events) with a cost of (\d+) or more/.exec(text) ??
    []
  const trait = /(?:only include|unless they have the) \{([^}]+)\} type/.exec(
    text,
  )?.[1]
  return { kind, cost, trait }
}

function isExcludedBy(leader: CardItem, card: CardItem): boolean {
  const { kind, cost, trait } = deckRule(leader)
  return (
    (cost !== undefined &&
      (kind === 'cards' || card.type === 'Event') &&
      (card.cost ?? 0) >= Number(cost)) ||
    (trait !== undefined && !card.traits.includes(trait))
  )
}

/**
 * Whether a Leader has a deck building rule that deckRule() does not know.
 * shortcut: a new rule printed next to a known one goes unseen, extend deckRule() then.
 */
export function hasUnreadRule(leader: CardItem): boolean {
  const { cost, trait } = deckRule(leader)
  return (
    cost === undefined &&
    trait === undefined &&
    /Under the rules of this game,[^.]*(?:\binclude\b|in your deck|your deck consists)/.test(
      leader.effectText ?? '',
    )
  )
}

const isEventOnly = (card: CardItem) =>
  card.type === 'Trophy' ||
  !!card.effectText?.includes('can only be used in designated events')

type Count = (code: string) => number

const report = (kind: DeckProblem['kind'], cards: CardItem[]): DeckProblem[] =>
  cards.map(({ code }) => ({ kind, code }))

/** The rules of deck building, the same in every format. */
function breaksRules(cards: CardItem[], count: Count): DeckProblem[] {
  const leaders = cards.filter((c) => c.type === 'Leader')
  const deck = cards.filter((c) => c.type !== 'Leader')
  const leader = leaders[0]
  // A Leader or a trophy card without a color is already told as kept for events.
  const isOffColor = ({ colors }: CardItem) =>
    leader?.colors.length &&
    colors.length &&
    !colors.some((color) => leader.colors.includes(color))
  const isAlone = leaders.length < 2 && leaders.every((c) => count(c.code) < 2)
  return [
    ...report('leaders', isAlone ? [] : leaders),
    ...report('eventOnly', cards.filter(isEventOnly)),
    ...deck
      .filter((c) => count(c.code) > maxCopies(c))
      .map((c) => ({
        kind: 'copies' as const,
        code: c.code,
        max: maxCopies(c),
      })),
    ...report('color', deck.filter(isOffColor)),
    ...report(
      'leaderRule',
      leader ? deck.filter((c) => isExcludedBy(leader, c)) : [],
    ),
  ]
}

/** The restrictions in force that the deck does not respect. */
function breaksBanlist(
  { banlist, today }: DeckRules,
  count: Count,
): DeckProblem[] {
  return banlist
    .filter(
      (r) =>
        r.effectiveFrom <= today &&
        (!r.liftedAt || r.liftedAt > today) &&
        r.cards.every((c) => count(c.code) > (r.maxCopies ?? 0)),
    )
    .flatMap(({ kind, cards, maxCopies }): DeckProblem[] => {
      const [code, other] = cards.map((c) => c.code)
      if (kind === 'BANNED') return [{ kind: 'banned', code }]
      if (kind === 'RESTRICTED')
        return [{ kind: 'restricted', code, max: maxCopies ?? 0 }]
      return [
        { kind: 'pair', code, pairedWith: other },
        { kind: 'pair', code: other, pairedWith: code },
      ]
    })
}

/** The cards whose block left Standard, but the exempt ones. */
function rotatedOut(cards: CardItem[], { rotation }: DeckRules): CardItem[] {
  const oldest = rotation.season.blocks[0]!
  const exempt = new Set(rotation.exceptions.map((e) => e.code))
  return cards.filter(
    (c) => c.block !== null && Number(c.block) < oldest && !exempt.has(c.code),
  )
}

/**
 * The cards released too recently, or not yet.
 * shortcut: by the date of the set, so the promos go unchecked; read the releasedAt of the cards
 * to include them.
 */
function tooRecent(
  cards: CardItem[],
  { sets, today }: DeckRules,
): DeckProblem[] {
  const releases = new Map(sets.map((s) => [s.code, s.releasedAt]))
  return cards.flatMap(({ code, set }) => {
    const day = releases.get(set)
    if (!day) return []
    const first = new Date(day)
    first.setUTCDate(first.getUTCDate() + DAYS_BEFORE_PLAY)
    const from = first.toISOString().slice(0, 10)
    return from > today ? [{ kind: 'tooRecent' as const, code, from }] : []
  })
}

/** What keeps a deck out of a format. `cards` are the base prints of its card numbers. */
export function checkDeck(
  copies: Map<string, number>,
  cards: CardItem[],
  rules: DeckRules,
): DeckProblem[] {
  const count: Count = (code) => copies.get(code) ?? 0
  const known = new Set(cards.map((c) => c.code))
  const hasLeader = cards.some((c) => c.type === 'Leader')
  return [
    ...(hasLeader ? [] : [{ kind: 'noLeader' as const }]),
    ...(deckTotal(copies, cards) === DECK_SIZE
      ? []
      : [{ kind: 'total' as const }]),
    ...[...copies.keys()]
      .filter((code) => !known.has(code))
      .map((code) => ({ kind: 'unknown' as const, code })),
    ...breaksRules(cards, count),
    ...breaksBanlist(rules, count),
    ...report(
      'rotated',
      rules.format === 'standard' ? rotatedOut(cards, rules) : [],
    ),
    ...tooRecent(cards, rules),
  ]
}

/** Copies in the deck, without the Leaders. */
export function deckTotal(
  copies: Map<string, number>,
  cards: CardItem[],
): number {
  const leaders = new Set(
    cards.filter((c) => c.type === 'Leader').map((c) => c.code),
  )
  return [...copies].reduce(
    (sum, [code, n]) => sum + (leaders.has(code) ? 0 : n),
    0,
  )
}
