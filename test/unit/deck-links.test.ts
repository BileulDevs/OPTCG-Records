import { describe, expect, it } from 'vitest'
import { leaderTraits } from '../../shared/leader-traits'
import {
  isForAnotherLeader,
  linkedCodes,
  linksOf,
  type LinkCard,
} from '../../server/utils/deck-links'

const card = (fields: Partial<LinkCard>): LinkCard => ({
  name: 'Saint Killingham',
  colors: ['Purple', 'Black'],
  traits: ['Celestial Dragons'],
  attributes: [],
  effectText: null,
  trigger: null,
  setId: 18,
  ...fields,
})
const gunko = card({ name: 'Saint Gunko' })
const named = (code: string, name: string, setId = 18, cost = 4) => ({
  code,
  name,
  setId,
  cost,
  power: cost * 1000,
})
const namesFetchedBy = (effectText: string, leader = gunko) =>
  linksOf(leader, [card({ effectText })]).map((link) => link.name)

describe('linksOf', () => {
  it.each([
    [
      '[Your Turn] [On Play] Play up to 1 [Sleeptids] from your trash.',
      ['Sleeptids'],
    ],
    [
      '[Main] Look at 5 cards from the top of your deck; reveal up to 1 [Sleeptids] or {Holy Knights of God} type card and add it to your hand.',
      ['Sleeptids'],
    ],
    [
      '[On Play] Play up to 1 [Monkey.D.Luffy] or [Portgas.D.Ace] from your hand.',
      ['Monkey.D.Luffy', 'Portgas.D.Ace'],
    ],
    [
      '[On Play] Up to 1 of your [Brook] cards gains +2000 power during this turn.',
      [],
    ],
    ['[On Play] If you have [Camie], draw 2 cards.', []],
    [
      '[On Play] Play up to 1 {Navy} type card other than [Koala] from your hand.',
      [],
    ],
  ])('keeps the cards a text goes and gets: %s', (text, names) => {
    expect(namesFetchedBy(text)).toEqual(names)
  })

  it('reads the [Trigger] too', () => {
    const trigger = '[Trigger] Play up to 1 [Sleeptids] from your hand.'
    expect(linksOf(gunko, [card({ trigger })])).toHaveLength(1)
  })

  it.each([
    ['is [Sanji]', false],
    ['is [Saint Gunko]', true],
    ['has the {Navy} type', false],
    ['has the {Celestial Dragons} type', true],
    ['has a type including "Celestial"', true],
    ['has the <Slash> attribute', false],
    ['is multicolored', true],
  ])('skips a card this Leader cannot use: Leader %s', (condition, isUsed) => {
    const text = `[Main] If your Leader ${condition}, look at 3 cards; reveal up to 1 [Sleeptids] and add it to your hand.`
    expect(namesFetchedBy(text)).toEqual(isUsed ? ['Sleeptids'] : [])
  })

  it('does not hold a condition against the other effects of the card', () => {
    const text =
      'If your Leader has the {Navy} type, this Character gains +4 cost.\n[On K.O.] Play up to 1 [Sleeptids] from your trash.'
    expect(namesFetchedBy(text)).toEqual(['Sleeptids'])
  })

  it('takes every card the Leader itself names', () => {
    const leader = card({
      effectText:
        'Up to 1 of your [Monkey.D.Luffy] Characters gains [Rush] during this turn.',
    })
    expect(linksOf(leader, []).map((link) => link.name)).toContain(
      'Monkey.D.Luffy',
    )
  })
})

describe('linkedCodes', () => {
  const codes = (text: string, cards: ReturnType<typeof named>[]) =>
    linkedCodes(linksOf(gunko, [card({ effectText: text })]), cards)

  it.each([
    ['with a cost of 4 or less', ['OP01-003', 'OP01-004']],
    ['with a cost of 4 or more', ['OP01-004', 'OP01-005']],
    ['with a cost of 4', ['OP01-004']],
    ['card with 4000 power or less', ['OP01-003', 'OP01-004']],
    ['from your hand', ['OP01-003', 'OP01-004', 'OP01-005']],
  ])('respects the limit of the text: %s', (limit, expected) => {
    const cards = [3, 4, 5].map((cost) =>
      named(`OP01-00${cost}`, 'Ulti', 1, cost),
    )
    expect(codes(`Play up to 1 [Ulti] ${limit}.`, cards)).toEqual(expected)
  })

  it('keeps only the set of the citing card when many cards have the name', () => {
    const luffys = Array.from({ length: 6 }, (_, i) =>
      named(`OP0${i}-001`, 'Monkey.D.Luffy', i),
    )
    const text = 'Play up to 1 [Monkey.D.Luffy] from your hand.'
    expect(codes(text, luffys.slice(1))).toHaveLength(5)
    expect(codes(text, luffys)).toEqual([])
    const ofThisSet = named('OP18-001', 'Monkey.D.Luffy')
    expect(codes(text, [...luffys, ofThisSet])).toEqual(['OP18-001'])
  })
})

describe('isForAnotherLeader', () => {
  const forImu =
    "[Main] If your Leader is [Imu], K.O. up to 1 of your opponent's Stages."
  const own = "Activate this card's [Main] effect."

  it.each<[string, Partial<LinkCard>, boolean]>([
    ['its only effect', { effectText: forImu }, true],
    ['every effect', { effectText: `${forImu}\n${forImu}` }, true],
    ['one effect of two', { effectText: `${forImu}\n[Blocker]` }, false],
    ['a trigger that repeats it', { effectText: forImu, trigger: own }, true],
    [
      'an effect, but not its trigger',
      { effectText: forImu, trigger: 'Draw 1 card.' },
      false,
    ],
    ['only its trigger', { trigger: forImu }, false],
    [
      'a drawback',
      { effectText: 'If your Leader is [Imu], you cannot draw cards.' },
      false,
    ],
    ['nothing', { effectText: null }, false],
  ])('reads a card that asks for Imu in %s', (_, fields, expected) => {
    expect(isForAnotherLeader(gunko, card(fields))).toBe(expected)
    expect(isForAnotherLeader(card({ name: 'Imu' }), card(fields))).toBe(false)
  })

  it('lets a Leader of several colors use what asks for one', () => {
    const effectText =
      'If your Leader is [Sabo] or multicolored, this Character gains [Rush].'
    const isOut = (colors: string[]) =>
      isForAnotherLeader(card({ colors }), card({ effectText }))
    expect(isOut(['Purple', 'Black'])).toBe(false)
    expect(isOut(['Black'])).toBe(true)
  })
})

describe('leaderTraits', () => {
  it('adds the types its text names to its own, once', () => {
    const effectText =
      'Play up to 1 {Mary Geoise} type Stage or {Navy} type card other than {Egghead} type cards.'
    expect(leaderTraits({ traits: ['Navy'], effectText })).toEqual([
      'Navy',
      'Mary Geoise',
    ])
  })

  it('takes only what the text calls a type: OP18-071 has a name in braces', () => {
    const effectText =
      'If your Leader is {Sugar}, play up to 1 {Fish-Man} or {Merfolk} type card.'
    expect(leaderTraits({ traits: [], effectText })).toEqual([
      'Fish-Man',
      'Merfolk',
    ])
  })

  it('leaves out the hidden type of Imu', () => {
    const effectText = 'You may trash 1 of your {Celestial Dragons} type cards.'
    expect(leaderTraits({ traits: ['?'], effectText })).toEqual([
      'Celestial Dragons',
    ])
    expect(leaderTraits({ traits: ['?'], effectText: null })).toEqual([])
  })
})
