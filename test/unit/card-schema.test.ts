import { describe, expect, it } from 'vitest'
import { type CardInput, CardInputSchema } from '../../shared/schemas/card'

// Real cards from the official card list, as produced by scripts/parse.ts.
const leader: CardInput = {
  code: 'OP01-001',
  artVariant: null,
  name: 'Roronoa Zoro',
  type: 'Leader',
  rarity: 'L',
  colors: ['Red'],
  cost: null,
  life: 5,
  power: 5000,
  counter: null,
  attribute: ['Slash'],
  traits: ['Supernovas', 'Straw Hat Crew'],
  keywords: [],
  effects: [
    {
      timing: 'passive',
      don: 1,
      turn: 'yours',
      text: 'All of your Characters gain +1000 power.',
    },
  ],
  trigger: null,
  effectText: '[DON!! x1] [Your Turn] All of your Characters gain +1000 power.',
  block: '1',
  imageUrl:
    'https://en.onepiece-cardgame.com/images/cardlist/card/OP01-001.png',
  set: 'OP-01',
  obtainedFrom: ['-ROMANCE DAWN- [OP01]'],
  sourceUrl: 'https://en.onepiece-cardgame.com/cardlist/?freewords=OP01-001',
  source: 'SCRAPED',
}

const event: CardInput = {
  ...leader,
  code: 'OP02-068',
  name: 'Gum-Gum Rain',
  type: 'Event',
  rarity: 'C',
  cost: 0,
  life: null,
  power: null,
  attribute: [],
  traits: ['Straw Hat Crew'],
  effects: [{ timing: 'counter', text: 'Draw 1 card.' }],
  effectText: '[Counter] Draw 1 card.',
  set: 'OP-02',
}

const issuesOf = (card: unknown) => {
  const result = CardInputSchema.safeParse(card)
  return result.success
    ? []
    : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
}

describe('CardInputSchema: valid cards', () => {
  it('accepts a Leader with structured effects', () => {
    // language defaults to EN (the official list is English).
    expect(CardInputSchema.parse(leader)).toEqual({
      ...leader,
      language: 'EN',
      artists: [],
      events: [],
      specialRarities: [],
    })
  })

  it('takes special rarities without duplicates, in their order', () => {
    const parse = (specialRarities: string[]) =>
      CardInputSchema.safeParse({ ...leader, specialRarities }).success
    expect(parse(['SP', 'MANGA'])).toBe(true)
    expect(parse(['MANGA', 'SP'])).toBe(false)
    expect(parse(['SP', 'SP'])).toBe(false)
    expect(parse(['SP CARD'])).toBe(false)
  })

  it('accepts a variant, a vanilla Character and a promo', () => {
    const vanilla = {
      ...leader,
      code: 'P-001',
      artVariant: 'p1',
      type: 'Character',
      rarity: 'P',
      cost: 4,
      life: null,
      counter: 1000,
      keywords: [],
      effects: [],
      effectText: null,
      set: 'P',
      obtainedFrom: [],
      source: 'MANUAL',
      sourceUrl: null,
    }
    expect(issuesOf(vanilla)).toEqual([])
  })

  it('accepts a 0-cost Event and a block "X" card', () => {
    expect(issuesOf(event)).toEqual([])
    expect(issuesOf({ ...leader, block: 'X' })).toEqual([])
  })
})

describe('CardInputSchema: invalid cards', () => {
  it.each([
    ['a malformed code', { code: 'OP1-1' }, 'code'],
    ['an unknown variant suffix', { artVariant: 'alt' }, 'artVariant'],
    ['an empty name', { name: '  ' }, 'name'],
    ['an unknown color', { colors: ['Pink'] }, 'colors.0'],
    ['no color', { colors: [] }, 'colors'],
    ['an unknown rarity', { rarity: 'UR' }, 'rarity'],
    ['a negative power', { power: -1000 }, 'power'],
    ['a decimal counter', { counter: 1000.5 }, 'counter'],
    ['an unknown keyword', { keywords: ['Flying'] }, 'keywords.0'],
    ['an http image URL', { imageUrl: 'http://example.com/a.png' }, 'imageUrl'],
    [
      'an http source URL',
      { sourceUrl: 'http://example.com/OP01-001' },
      'sourceUrl',
    ],
    ['a malformed set', { set: 'OP01' }, 'set'],
    ['an OCR source, dropped from v1', { source: 'OCR' }, 'source'],
    ['an unexpected field', { verified: true }, ''],
  ])('rejects %s', (_, patch, path) => {
    const issues = issuesOf({ ...leader, ...patch })
    expect(issues.some((i) => i.startsWith(`${path}:`))).toBe(true)
  })

  it.each([
    ['an unknown timing', { timing: 'onDraw', text: 'Draw 1 card.' }],
    ['a DON!! count of 0', { timing: 'onPlay', don: 0, text: 'Draw 1.' }],
    [
      'oncePerTurn set to false',
      { timing: 'main', oncePerTurn: false, text: 'Draw.' },
    ],
    ['an effect without text', { timing: 'onPlay', text: '' }],
  ])('rejects an effect with %s', (_, effect) => {
    expect(issuesOf({ ...leader, effects: [effect] })).not.toEqual([])
  })

  it('checks Leader rules: life, no cost', () => {
    expect(issuesOf({ ...leader, life: null, cost: 3 })).toEqual([
      'life: a Leader has life',
      'cost: a Leader has no cost',
    ])
  })

  it('requires a cost on an Event, which normalization sets to 0 when printed "-"', () => {
    expect(issuesOf({ ...event, cost: null })).toEqual([
      'cost: Event cards have a cost',
    ])
  })

  it('checks other types: no life, a cost, no power on Event and Stage', () => {
    expect(
      issuesOf({ ...leader, type: 'Stage', cost: null, life: 5, power: 1000 }),
    ).toEqual([
      'life: only a Leader has life',
      'cost: Stage cards have a cost',
      'power: Stage cards have no power',
    ])
  })

  it('requires the official text when effects or keywords are given', () => {
    expect(issuesOf({ ...leader, effectText: null })).toEqual([
      'effectText: effects and keywords need the official effect text',
    ])
  })
})
