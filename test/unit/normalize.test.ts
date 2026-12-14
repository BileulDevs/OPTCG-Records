import { describe, expect, it } from 'vitest'
import {
  applyArtists,
  applyCorrections,
  ArtistsSchema,
  cleanList,
  cleanNumber,
  cleanText,
  CorrectionSchema,
  normalizeCard,
  normalizeCards,
  splitSpecialRarities,
  titleCase,
  unknownEvents,
} from '../../scripts/normalize'

// A real card (OP01-001) in the format produced by scripts/parse.ts.
const parsed = {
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
}

describe('case', () => {
  it.each([
    ['red', 'Red'],
    ['BLUE', 'Blue'],
    [' leader ', 'Leader'],
    ['rush: character', 'Rush: Character'],
    ['double attack', 'Double Attack'],
    ['?', '?'],
  ])('titleCase(%j) is %j', (input, expected) => {
    expect(titleCase(input)).toBe(expected)
  })

  it('fixes the case of types, colors, rarities and codes', () => {
    expect(
      normalizeCard({
        ...parsed,
        code: 'op01-001',
        type: 'LEADER',
        rarity: 'l',
        colors: ['RED', 'green'],
        attribute: ['slash'],
      }),
    ).toMatchObject({
      code: 'OP01-001',
      type: 'Leader',
      rarity: 'L',
      colors: ['Red', 'Green'],
      attribute: ['Slash'],
    })
  })

  it('keeps the case of traits, which are proper names', () => {
    expect(cleanList(['Straw Hat Crew', 'SMILE'])).toEqual([
      'Straw Hat Crew',
      'SMILE',
    ])
  })
})

describe('lists', () => {
  it('splits "/" strings, trims, and drops empty items, "-" and duplicates', () => {
    expect(cleanList(' Red / Green /Red', titleCase)).toEqual(['Red', 'Green'])
    expect(cleanList(['Slash', '', '-', 'Slash'])).toEqual(['Slash'])
    expect(cleanList('-')).toEqual([])
  })

  it('leaves a non-list value for the schema to reject', () => {
    expect(cleanList(42)).toBe(42)
  })
})

describe('numbers', () => {
  it.each([
    ['5000', 5000],
    [' 7 ', 7],
    ['-', null],
    ['', null],
    [3000, 3000],
    [null, null],
  ])('cleanNumber(%j) is %j', (input, expected) => {
    expect(cleanNumber(input)).toBe(expected)
  })

  it('leaves a non numeric string for the schema to reject', () => {
    expect(cleanNumber('5k')).toBe('5k')
  })
})

describe('text', () => {
  it('trims and maps empty or "-" to null', () => {
    expect(cleanText('  Zoro ')).toBe('Zoro')
    expect(cleanText('-')).toBeNull()
    expect(cleanText('   ')).toBeNull()
  })
})

describe('splitSpecialRarities', () => {
  it('moves SP CARD and TR to specialRarities, the print taking the rarity of its card', () => {
    const cards = splitSpecialRarities([
      { code: 'OP01-047', artVariant: null, rarity: 'SR' },
      { code: 'OP01-047', artVariant: 'p2', rarity: 'SP CARD' },
      { code: 'OP05-119', artVariant: null, rarity: 'SEC' },
      // A manga print set by a correction keeps MANGA, after SP.
      {
        code: 'OP05-119',
        artVariant: 'p7',
        rarity: 'SP CARD',
        specialRarities: ['MANGA'],
      },
      { code: 'OP09-001', artVariant: 'p1', rarity: 'TR' },
    ])
    expect(cards.map((c) => [c.rarity, c.specialRarities])).toEqual([
      ['SR', undefined],
      ['SR', ['SP']],
      ['SEC', undefined],
      ['SEC', ['SP', 'MANGA']],
      // No base print: the rarity stays, for the schema to reject.
      ['TR', ['TR']],
    ])
  })
})

describe('normalizeCards', () => {
  it('adds the SCRAPED source and validates a parsed card unchanged', () => {
    const { valid, rejects } = normalizeCards([parsed])
    expect(rejects).toEqual([])
    expect(valid).toEqual([
      {
        ...parsed,
        source: 'SCRAPED',
        language: 'EN',
        artists: [],
        events: [],
        specialRarities: [],
      },
    ])
  })

  it('keeps a MANUAL source', () => {
    const { valid } = normalizeCards([{ ...parsed, source: 'MANUAL' }])
    expect(valid[0]?.source).toBe('MANUAL')
  })

  it('normalizes numbers given as text before validating', () => {
    const { valid } = normalizeCards([{ ...parsed, power: '5000', life: '5' }])
    expect(valid[0]).toMatchObject({ power: 5000, life: 5 })
  })

  it('rejects an invalid card with the detailed issues and keeps the valid ones', () => {
    const { valid, rejects } = normalizeCards([
      parsed,
      { ...parsed, code: 'OP01-002', colors: ['Pink'], power: '5k' },
    ])
    expect(valid).toHaveLength(1)
    expect(rejects).toHaveLength(1)
    expect(rejects[0]?.card).toMatchObject({ code: 'OP01-002' })
    expect(rejects[0]?.issues.map((i) => i.path)).toEqual(['colors.0', 'power'])
  })
})

describe('0-cost Events', () => {
  it('sets cost 0 on an Event printed with "-" (OP02-068 Gum-Gum Rain)', () => {
    const event = {
      ...parsed,
      type: 'Event',
      cost: null,
      life: null,
      power: null,
    }
    expect(normalizeCard(event).cost).toBe(0)
    expect(normalizeCard({ ...event, cost: '-' }).cost).toBe(0)
  })

  it('leaves a missing cost on other types for the schema to reject', () => {
    expect(
      normalizeCard({ ...parsed, type: 'Stage', cost: null }).cost,
    ).toBeNull()
  })
})

describe('corrections', () => {
  const traits = {
    code: 'OP01-001',
    artVariant: null,
    fields: { traits: ['Supernovas'] },
    reason: 'test',
  }

  it('applies a correction to its print only and marks it MANUAL', () => {
    const variant = { ...parsed, artVariant: 'p1' }
    const { cards, unmatched } = applyCorrections([parsed, variant], [traits])
    expect(unmatched).toEqual([])
    expect(cards[0]).toMatchObject({ traits: ['Supernovas'], source: 'MANUAL' })
    expect(cards[1]).toBe(variant)
  })

  it('reports a correction that matches no card', () => {
    const typo = { ...traits, code: 'OP01-999' }
    expect(applyCorrections([parsed], [typo]).unmatched).toEqual([typo])
  })

  it('validates corrected cards like any other', () => {
    const bad = { ...traits, fields: { power: -1 } }
    const { cards } = applyCorrections([parsed], [bad])
    expect(normalizeCards(cards).rejects[0]?.issues[0]?.path).toBe('power')
  })

  it.each([
    ['an unknown field', { fields: { powr: 6000 } }],
    ['no field', { fields: {} }],
    ['no reason', { reason: ' ' }],
  ])('rejects a correction with %s', (_, patch) => {
    expect(CorrectionSchema.safeParse({ ...traits, ...patch }).success).toBe(
      false,
    )
  })
})

describe('artists', () => {
  const [base, variant] = normalizeCards([
    parsed,
    { ...parsed, artVariant: 'p1' },
  ]).valid

  it('gives each listed print its illustrators, in order, and leaves the others empty', () => {
    const { cards, matched } = applyArtists([base!, variant!], {
      'OP01-001_p1': ['First Artist', 'Second Artist'],
      'OP99-001': ['Nobody'],
    })
    expect(cards.map((c) => c.artists)).toEqual([
      [],
      ['First Artist', 'Second Artist'],
    ])
    // The card keeps its source: no official data was corrected.
    expect(cards[1]!.source).toBe('SCRAPED')
    // OP99-001 matched nothing: the caller reports it.
    expect([...matched]).toEqual(['OP01-001_p1'])
  })

  it('accepts print ids with a non-empty list of names only', () => {
    expect(ArtistsSchema.safeParse({ 'OP01-001': ['A'] }).success).toBe(true)
    expect(ArtistsSchema.safeParse({ 'OP01-001': [] }).success).toBe(false)
    expect(ArtistsSchema.safeParse({ 'OP01-001': [' '] }).success).toBe(false)
    expect(ArtistsSchema.safeParse({ 'op01 001': ['A'] }).success).toBe(false)
  })
})

describe('unknownEvents', () => {
  it('reports the event codes not in data/events.json, by print', () => {
    const cards = [
      { code: 'OP01-001', artVariant: null, events: ['CS-2023'] },
      { code: 'OP01-001', artVariant: 'p1', events: ['CS-2023', 'CS-1999'] },
    ]
    expect(unknownEvents(cards, new Set(['CS-2023']))).toEqual([
      'OP01-001_p1: unknown event CS-1999',
    ])
  })
})
