// The cards that go with a Leader: those that share one of its traits, and those that its text,
// or the text of the first ones, goes and gets by name ("play up to 1 [Sleeptids]").
import type { Card, Prisma } from '../generated/prisma/client.ts'
import { leaderTraits } from '#shared/leader-traits'

export type LinkCard = Pick<
  Card,
  | 'name'
  | 'colors'
  | 'traits'
  | 'attributes'
  | 'effectText'
  | 'trigger'
  | 'setId'
>
type NamedCard = Pick<Card, 'code' | 'name' | 'cost' | 'power' | 'setId'>

interface CardLink {
  name: string
  /** Set of the card that names it. */
  setId: number
  isAllowed: (card: NamedCard) => boolean
}

/** Above this many cards of one name, only those of the set of the citing card are kept. */
const MAX_NAMESAKES = 5
const DECK_TYPES = ['Character', 'Event', 'Stage'] as const

/** End of a clause, but not the dots of a name: [Monkey.D.Luffy]. */
const CLAUSE_END = /[.:;](?![^[\]]*\])/
const NAME = /\[([^\]]+)\]/g
const LEFT_OUT = /(?:other than|Leader is)(?: \[[^\]]+\](?:,| or| and)*)* $/i
const FETCH = /\b(?:play|reveal|add)\b/i
const LEADER_CONDITION = /\bif\b[^,:]*?\byour Leader([^,:]*)/gi
/** An effect the player is better without: ST15-001 for a Leader other than [Edward.Newgate]. */
const DRAWBACK = /\byou cannot\b/i
/** A trigger that only repeats an effect of the card. */
const OWN_EFFECT = /^Activate this card's \[[^\]]+\] effect\.?$/i
const LIMIT =
  /^(?: Characters?| cards?)* with (?:a cost of (\d+)|(\d+) (?:base )?power)(?: or (less|more))?/

function limitOf(after: string): CardLink['isAllowed'] {
  const [found, cost, power, side] = LIMIT.exec(after) ?? []
  if (!found) return () => true
  const bound = Number(cost ?? power)
  return (card) => {
    const value = cost === undefined ? card.power : card.cost
    if (value === null) return false
    if (side === 'less') return value <= bound
    return side === 'more' ? value >= bound : value === bound
  }
}

/** The cards a line of text names, each with the clause before it and its limit. */
function citations(line: string) {
  return line.split(CLAUSE_END).flatMap((clause) =>
    [...clause.matchAll(NAME)]
      .map((match) => ({
        name: match[1]!,
        before: clause.slice(0, match.index),
        isAllowed: limitOf(clause.slice(match.index + match[0].length)),
      }))
      .filter(({ before }) => !LEFT_OUT.test(before)),
  )
}

/** Whether the "if your Leader is / has…" of a line let this Leader use it. */
function isUsableWith(leader: LinkCard, line: string): boolean {
  return [...line.matchAll(LEADER_CONDITION)].every(([, condition]) => {
    const wanted = [
      ...condition!.matchAll(/\[([^\]]+)\]|\{([^}]+)\}|"([^"]+)"|<([^>]+)>/g),
    ]
    const isForSeveralColors = /multicolored/i.test(condition!)
    if (isForSeveralColors && leader.colors.length > 1) return true
    return (
      (wanted.length === 0 && !isForSeveralColors) ||
      wanted.some(
        ([, name, trait, partOfTrait, attribute]) =>
          name === leader.name ||
          (trait && leader.traits.includes(trait)) ||
          (partOfTrait && leader.traits.some((t) => t.includes(partOfTrait))) ||
          (attribute && leader.attributes.includes(attribute)),
      )
    )
  })
}

const linesOf = ({ effectText, trigger }: LinkCard) =>
  [effectText, trigger].flatMap((text) => text?.split('\n') ?? [])

/** Whether a card does nothing with this Leader, all its effects asking for another one. */
export function isForAnotherLeader(leader: LinkCard, card: LinkCard): boolean {
  const effects = card.effectText?.split('\n') ?? []
  const isLost = (line: string) =>
    !isUsableWith(leader, line) && !DRAWBACK.test(line)
  return (
    effects.length > 0 &&
    effects.every(isLost) &&
    (!card.trigger || OWN_EFFECT.test(card.trigger) || isLost(card.trigger))
  )
}

/** Every card the Leader names, and those the other cards go and get for it. */
export function linksOf(leader: LinkCard, cards: LinkCard[]): CardLink[] {
  const own = linesOf(leader)
    .flatMap(citations)
    .map((link) => ({ ...link, setId: leader.setId }))
  const fetched = cards.flatMap((card) =>
    linesOf(card)
      .filter((line) => isUsableWith(leader, line))
      .flatMap(citations)
      .filter(({ before }) => FETCH.test(before.replace(NAME, '')))
      .map((link) => ({ ...link, setId: card.setId })),
  )
  return [...own, ...fetched]
}

/** The numbers of the cards the links lead to. */
export function linkedCodes(links: CardLink[], cards: NamedCard[]): string[] {
  const codes = links.flatMap(({ name, setId, isAllowed }) => {
    const namesakes = cards.filter((c) => c.name === name && isAllowed(c))
    return namesakes.length > MAX_NAMESAKES
      ? namesakes.filter((c) => c.setId === setId)
      : namesakes
  })
  return [...new Set(codes.map((c) => c.code))]
}

/** The cards to suggest in the deck of a Leader; none for a number that is not a Leader's. */
export async function suggestedWhere(
  code: string,
): Promise<Prisma.CardWhereInput> {
  const leader = await prisma.card.findUnique({ where: { id: code } })
  if (leader?.type !== 'Leader') return { id: { in: [] } }
  const playable = {
    type: { in: [...DECK_TYPES] },
    colors: { hasSome: leader.colors },
  }
  const related = { traits: { hasSome: leaderTraits(leader) } }
  const sharing = await prisma.card.findMany({
    where: { ...playable, ...related, artVariant: null },
  })
  const links = linksOf(leader, sharing)
  const named = await prisma.card.findMany({
    where: {
      ...playable,
      artVariant: null,
      name: { in: links.map((link) => link.name) },
    },
  })
  const useless = [...sharing, ...named].filter((card) =>
    isForAnotherLeader(leader, card),
  )
  return {
    ...playable,
    NOT: { code: { in: useless.map((card) => card.code) } },
    OR: [related, { code: { in: linkedCodes(links, named) } }],
  }
}
