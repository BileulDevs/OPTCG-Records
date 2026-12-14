import { describe, expect, it } from 'vitest'
import { addDonCards, validateDonCards } from '../../scripts/don-cards'
import { type CardInput, CardInputSchema } from '../../shared/schemas/card'

/** A DON!! card as written in data/don-cards.json. */
const don = (fields: Partial<CardInput> = {}) => ({
  code: 'OP17-DON01',
  artVariant: null,
  name: 'DON!! (Monkey.D.Luffy)',
  type: 'DON',
  rarity: 'STANDARD',
  colors: [],
  cost: null,
  life: null,
  power: null,
  counter: null,
  attribute: [],
  traits: [],
  keywords: [],
  effects: [],
  trigger: null,
  effectText: null,
  block: null,
  imageUrl: null,
  set: 'OP-17',
  obtainedFrom: ['BOOSTER PACK [OP-17]'],
  sourceUrl: null,
  ...fields,
})

const issues = (card: unknown) =>
  CardInputSchema.safeParse(card).error?.issues.map((i) => i.path.join('.')) ??
  []

describe('DON!! cards in the card schema', () => {
  it('accepts a DON!! card and its versions', () => {
    expect(issues({ ...don(), source: 'MANUAL' })).toEqual([])
    expect(
      issues({
        ...don({ artVariant: 'p1', rarity: 'GOLD' }),
        source: 'MANUAL',
      }),
    ).toEqual([])
  })

  it('refuses stats, colors, effects or a card rarity on a DON!! card', () => {
    expect(
      issues({
        ...don({ power: 1000, colors: ['Red'], rarity: 'SR' }),
        source: 'MANUAL',
      }),
    ).toEqual(expect.arrayContaining(['power', 'colors', 'rarity']))
  })

  it('refuses a DON!! code or version on another card type', () => {
    expect(
      issues({
        ...don({ type: 'Character', cost: 1, colors: ['Red'] }),
        source: 'MANUAL',
      }),
    ).toContain('rarity')
    expect(
      issues({ ...don({ code: 'OP17-001' }), source: 'MANUAL' }),
    ).toContain('code')
  })
})

describe('validateDonCards', () => {
  it('keeps valid DON!! cards, MANUAL by default', () => {
    const result = validateDonCards([
      don(),
      don({ artVariant: 'p1', rarity: 'GOLD' }),
    ])
    expect(result.errors).toEqual([])
    expect(result.cards.map((c) => [c.code, c.artVariant, c.source])).toEqual([
      ['OP17-DON01', null, 'MANUAL'],
      ['OP17-DON01', 'p1', 'MANUAL'],
    ])
  })

  it('numbers past 99 the promotion DON!! cards, of which there are more', () => {
    const { cards, errors } = validateDonCards([
      don({ code: 'P-DON100', set: 'P', rarity: 'PROMO' }),
    ])
    expect(errors).toEqual([])
    expect(cards.map((c) => c.code)).toEqual(['P-DON100'])
  })

  it('reports invalid entries, duplicates and other types', () => {
    const { cards, errors } = validateDonCards([
      don({ power: 1000 }),
      don(),
      don(),
      {
        ...don({
          code: 'OP17-001',
          type: 'Character',
          cost: 1,
          colors: ['Red'],
          rarity: 'C',
        }),
      },
    ])
    expect(cards).toHaveLength(1)
    expect(errors).toEqual([
      expect.stringMatching(/^OP17-DON01: power /),
      'OP17-DON01: listed twice',
      'OP17-001: type must be DON in data/don-cards.json',
    ])
  })

  it('needs an array', () => {
    expect(validateDonCards({}).errors).toEqual([
      'data/don-cards.json must hold an array',
    ])
  })
})

describe('addDonCards', () => {
  it('adds DON!! cards after the cards of their set, creating a missing set', () => {
    const card = { code: 'OP17-001' } as CardInput
    const { cards } = validateDonCards([
      don({ code: 'OP17-DON02' }),
      don(),
      don({ code: 'OP18-DON01', set: 'OP-18' }),
    ])
    const merged = addDonCards(new Map([['OP-17', [card]]]), cards)
    expect(merged.get('OP-17')!.map((c) => c.code)).toEqual([
      'OP17-001',
      'OP17-DON01',
      'OP17-DON02',
    ])
    expect(merged.get('OP-18')!.map((c) => c.code)).toEqual(['OP18-DON01'])
  })
})

/** A trophy card as written in data/trophy-cards.json. */
const trophy = (fields: Partial<CardInput> = {}) =>
  don({
    code: 'TR-001',
    name: 'Flame-Flame Fruit',
    type: 'Trophy',
    rarity: 'TROPHY',
    colors: ['Red'],
    set: 'TR',
    obtainedFrom: ['Flame-Flame Fruit Coliseum Champion Trophy Card'],
    ...fields,
  })

describe('trophy cards', () => {
  it('accepts a trophy card in the set TR, with no stat', () => {
    const { cards, errors } = validateDonCards(
      [trophy(), trophy({ artVariant: 'p1' })],
      'Trophy',
      'data/trophy-cards.json',
    )
    expect(errors).toEqual([])
    expect(cards.map((c) => [c.code, c.artVariant])).toEqual([
      ['TR-001', null],
      ['TR-001', 'p1'],
    ])
  })

  it('refuses stats on a trophy card, and another type in its file', () => {
    expect(issues({ ...trophy({ power: 1000 }), source: 'MANUAL' })).toEqual([
      'power',
    ])
    // Its rarity is TROPHY, a rarity no other card has.
    expect(issues({ ...trophy({ rarity: 'P' }), source: 'MANUAL' })).toEqual([
      'rarity',
    ])
    expect(
      validateDonCards([don()], 'Trophy', 'data/trophy-cards.json').errors,
    ).toEqual(['OP17-DON01: type must be Trophy in data/trophy-cards.json'])
  })
})
