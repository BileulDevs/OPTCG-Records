import { describe, expect, it } from 'vitest'
import type { CardItem } from '../../shared/schemas/card'
import type {
  RestrictionResponse,
  RotationResponse,
} from '../../shared/schemas/restrictions'
import {
  checkDeck,
  copiesByCode,
  deckTotal,
  hasUnreadRule,
  parseDeck,
  type DeckProblem,
  type DeckRules,
} from '../../app/utils/deck-check'
import { encodeDeck } from '../../app/utils/decklist'

const TODAY = '2026-12-27'

const card = (code: string, fields: Partial<CardItem> = {}) =>
  ({
    id: code,
    code,
    name: `Name of ${code}`,
    type: 'Character',
    colors: ['Red'],
    cost: 1,
    traits: [],
    block: '4',
    effectText: null,
    ...fields,
  }) as CardItem

const leader = (fields: Partial<CardItem> = {}) =>
  card('OP13-001', { type: 'Leader', cost: null, ...fields })

const restriction = (
  kind: RestrictionResponse['kind'],
  codes: string[],
  fields: Partial<RestrictionResponse> = {},
) =>
  ({
    kind,
    cards: codes.map((code) => ({ code })),
    maxCopies: null,
    effectiveFrom: '2026-04-01',
    liftedAt: null,
    ...fields,
  }) as RestrictionResponse

const rotation = {
  season: { blocks: [2, 3, 4, 5] },
  exceptions: [{ code: 'OP01-016', block: '1', treatedAs: '5' }],
} as unknown as RotationResponse

/** 1 Leader and 12 cards in 4 copies, 2 copies of a last one. */
const fill = Array.from({ length: 13 }, (_, i) => card(`OP13-1${10 + i}`))
const fullDeck = () =>
  new Map([
    ['OP13-001', 1],
    ...fill.map((c, i) => [c.code, i < 12 ? 4 : 2] as [string, number]),
  ])

const rules = (fields: Partial<DeckRules> = {}): DeckRules => ({
  format: 'standard',
  banlist: [],
  rotation,
  sets: [],
  today: TODAY,
  ...fields,
})

/** "banned OP14-020" */
const brief = (problems: DeckProblem[]) =>
  problems.map(({ kind, code }) => (code ? `${kind} ${code}` : kind))

/** The problems of a full deck whose last card is replaced by the given one. */
function check(
  {
    last = fill[12]!,
    copies = 2,
    lead = leader(),
  }: { last?: CardItem; copies?: number; lead?: CardItem } = {},
  fields: Partial<DeckRules> = {},
) {
  const counts = fullDeck()
  counts.delete(fill[12]!.code)
  counts.set(last.code, copies)
  return checkDeck(counts, [lead, ...fill.slice(0, 12), last], rules(fields))
}

describe('parseDeck', () => {
  const deck = [
    { id: 'OP01-001', count: 1 },
    { id: 'OP01-016', count: 4 },
  ]

  it('reads the list of the simulator', () => {
    expect(parseDeck('1xOP01-001\n4xOP01-016')).toEqual(deck)
    expect(parseDeck('1xOP01-001\r\n2xOP01-016\r\n2xOP01-016\r\n')).toEqual(
      deck,
    )
  })

  it('reads a list with spaces, names and headings', () => {
    expect(
      parseDeck('Leader 1\n1 Zoro (OP01-001)\n\nCharacters\n4 x op01-016 Nami'),
    ).toEqual(deck)
  })

  it('reads the link of a decklist, or its value alone', () => {
    const value = 'OP01-001.4x016'
    expect(
      parseDeck(`https://optcgrecords.com/decklist?name=My+deck&deck=${value}`),
    ).toEqual(deck)
    expect(parseDeck(`/decklist?deck=${value}#deck`)).toEqual(deck)
    expect(parseDeck(value)).toEqual(deck)
  })

  it('keeps the copies above 50 through a link', () => {
    const many = parseDeck('60xOP01-075')
    expect(many).toEqual([{ id: 'OP01-075', count: 60 }])
    expect(parseDeck(encodeDeck(many))).toEqual(many)
  })

  it('finds nothing in another text', () => {
    expect(parseDeck('')).toEqual([])
    expect(parseDeck('https://example.com/?deck=%E0%A4%A')).toEqual([])
    expect(parseDeck('10xOP17-DON01')).toEqual([])
  })
})

it('counts the prints of a card together', () => {
  expect(
    copiesByCode([
      { id: 'OP01-016', count: 1 },
      { id: 'OP01-016_p1', count: 2 },
      { id: 'P-001_p2-JP', count: 1 },
    ]),
  ).toEqual(
    new Map([
      ['OP01-016', 3],
      ['P-001', 1],
    ]),
  )
})

describe('checkDeck', () => {
  it('accepts a full deck', () => {
    const cards = [leader(), ...fill]
    expect(checkDeck(fullDeck(), cards, rules())).toEqual([])
    expect(deckTotal(fullDeck(), cards)).toBe(50)
  })

  it('asks for one Leader and 50 other cards', () => {
    expect(
      brief(checkDeck(new Map([['OP13-110', 4]]), fill.slice(0, 1), rules())),
    ).toEqual(['noLeader', 'total'])
    const last = card('OP13-002', { type: 'Leader' })
    expect(brief(check({ last, copies: 1 }))).toEqual([
      'total',
      'leaders OP13-001',
      'leaders OP13-002',
    ])
  })

  it('tells a card that is not in the database', () => {
    const cards = [leader(), ...fill.slice(0, 12)]
    expect(brief(checkDeck(fullDeck(), cards, rules()))).toEqual([
      'unknown OP13-122',
    ])
  })

  it('limits the copies of a card, unless its text lifts the limit', () => {
    const effectText =
      'Under the rules of this game, you may have any number of this card in your deck.'
    const last = card('OP01-075')
    expect(check({ last, copies: 5 })).toEqual([
      { kind: 'total' },
      { kind: 'copies', code: 'OP01-075', max: 4 },
    ])
    expect(brief(check({ last: { ...last, effectText }, copies: 5 }))).toEqual([
      'total',
    ])
  })

  it('refuses the cards without a color of the Leader', () => {
    const last = card('OP13-040', { colors: ['Blue'] })
    expect(brief(check({ last }))).toEqual(['color OP13-040'])
    expect(check({ last, lead: leader({ colors: ['Red', 'Blue'] }) })).toEqual(
      [],
    )
  })

  it.each([
    [
      'Under the rules of this game, you cannot include cards with a cost of 5 or more in your deck.',
      { cost: 5 },
      { cost: 4 },
    ],
    [
      'Under the rules of this game, you cannot include Events with a cost of 2 or more in your deck and at the start of the game, play up to 1 {Mary Geoise} type Stage card from your deck.',
      { type: 'Event', cost: 2 },
      { type: 'Character', cost: 2 },
    ],
  ] as const)('applies the rule of a Leader on costs: %s', (text, no, yes) => {
    const lead = leader({ effectText: text })
    expect(brief(check({ lead, last: card('OP13-040', no) }))).toEqual([
      'leaderRule OP13-040',
    ])
    expect(check({ lead, last: card('OP13-040', yes) })).toEqual([])
  })

  it.each([
    'Under the rules of this game, you can only include {East Blue} type cards in your deck and when your deck is reduced to 0, you win the game instead of losing.',
    'Under the rules of this game, you cannot include cards in your deck unless they have the {East Blue} type.',
  ])('applies the rule of a Leader on types: %s', (effectText) => {
    const cards = fill.map((c) => ({ ...c, traits: ['East Blue', 'Navy'] }))
    const problems = (deck: CardItem[]) =>
      brief(checkDeck(fullDeck(), [leader({ effectText }), ...deck], rules()))
    expect(problems(cards)).toEqual([])
    expect(problems([...cards.slice(0, 12), fill[12]!])).toEqual([
      'leaderRule OP13-122',
    ])
  })

  it.each([
    [true, 'you can only include up to 10 Events in your deck.'],
    [true, 'your deck consists of 60 cards.'],
    [false, 'you cannot include cards with a cost of 5 or more in your deck.'],
    [false, 'you can only include {Alabasta} type cards in your deck.'],
    [false, 'your DON!! deck consists of 6 cards.'],
    [false, 'you do not lose when your deck has 0 cards.'],
  ])('tells (%s) that a deck rule is not known: %s', (unread, rule) => {
    const effectText = `Under the rules of this game, ${rule}\n[When Attacking] Draw 1 card.`
    expect(hasUnreadRule(leader({ effectText }))).toBe(unread)
  })

  it('refuses what is kept for some events, and a trophy card', () => {
    const lead = leader({
      colors: [],
      block: null,
      effectText:
        'This Leader can only be used in designated events according to the rules.',
    })
    expect(brief(check({ lead }))).toEqual(['eventOnly OP13-001'])
    const last = card('TR-001', { type: 'Trophy', colors: [], block: null })
    expect(brief(check({ last }))).toEqual(['eventOnly TR-001'])
  })

  it('applies the banlist in force on the day, in both formats', () => {
    const last = card('OP14-020')
    const banned = (
      fields?: Partial<RestrictionResponse>,
      format: DeckRules['format'] = 'standard',
    ) => {
      const banlist = [restriction('BANNED', ['OP14-020'], fields)]
      return brief(check({ last }, { banlist, format }))
    }
    expect(banned()).toEqual(['banned OP14-020'])
    expect(banned({}, 'extra')).toEqual(['banned OP14-020'])
    expect(banned({ liftedAt: '2026-10-01' })).toEqual([])
    expect(banned({ liftedAt: '2027-04-01' })).toEqual(['banned OP14-020'])
    expect(banned({ effectiveFrom: '2027-01-15' })).toEqual([])
  })

  it('applies the restricted cards and the banned pairs, Leader included', () => {
    const last = card('OP14-020')
    const restricted = restriction('RESTRICTED', ['OP14-020'], { maxCopies: 1 })
    expect(check({ last }, { banlist: [restricted] })).toEqual([
      { kind: 'restricted', code: 'OP14-020', max: 1 },
    ])
    expect(
      check(
        { last },
        {
          banlist: [
            restriction('PAIR', ['OP13-001', 'OP14-020']),
            restriction('PAIR', ['OP14-020', 'OP14-099']),
          ],
        },
      ),
    ).toEqual([
      { kind: 'pair', code: 'OP13-001', pairedWith: 'OP14-020' },
      { kind: 'pair', code: 'OP14-020', pairedWith: 'OP13-001' },
    ])
  })

  it.each<[string, string | null, string | null]>([
    ['not out yet', '2027-01-29', '2027-02-05'],
    ['out today', '2026-12-27', '2027-01-03'],
    ['out for 6 days', '2026-12-21', '2026-12-28'],
    ['out for 7 days', '2026-12-20', null],
    ['of a set without a date', null, null],
  ])('waits 7 days after the release, in both formats: %s', (_, day, from) => {
    const last = card('EB06-001', { set: 'EB-06' })
    const sets = [{ code: 'EB-06', releasedAt: day }]
    const expected = from ? [{ kind: 'tooRecent', code: 'EB06-001', from }] : []
    expect(check({ last }, { sets })).toEqual(expected)
    expect(check({ last }, { sets, format: 'extra' })).toEqual(expected)
  })

  it('refuses in Standard only the cards that left it, but the exempt ones', () => {
    const last = card('OP02-010', { block: '1' })
    expect(brief(check({ last }))).toEqual(['rotated OP02-010'])
    expect(check({ last }, { format: 'extra' })).toEqual([])
    expect(check({ last: card('OP01-016', { block: '1' }) })).toEqual([])
    expect(check({ last: card('OP13-040', { block: 'X' }) })).toEqual([])
  })
})
