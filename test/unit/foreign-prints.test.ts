import { describe, expect, it } from 'vitest'
import { extraPrints, foreignPrints } from '../../scripts/foreign-prints'
import { type CardInput, CardInputSchema } from '../../shared/schemas/card'

const base = CardInputSchema.parse({
  code: 'OP06-118',
  artVariant: null,
  name: 'Roronoa Zoro',
  type: 'Character',
  rarity: 'SEC',
  colors: ['Green'],
  cost: 9,
  life: null,
  power: 10000,
  counter: null,
  attribute: ['Slash'],
  traits: ['Straw Hat Crew'],
  keywords: [],
  effects: [],
  trigger: null,
  effectText: null,
  block: null,
  imageUrl: null,
  set: 'OP-06',
  obtainedFrom: ['-WINGS OF THE CAPTAIN- [OP-06]'],
  sourceUrl: null,
  source: 'SCRAPED',
})
const alt: CardInput = { ...base, artVariant: 'p2' }
const bySet = new Map([['OP-06', [base, alt]]])

const entry = (fields: object = {}) => ({
  id: 'OP06-118_p2-FR',
  specialRarities: ['TR'],
  obtainedFrom: ['-A FIST OF DIVINE SPEED- [OP-11]'],
  imageUrl:
    'https://fr.onepiece-cardgame.com/images/cardlist/card/OP06-118_p2.webp',
  sourceUrl: 'https://fr.onepiece-cardgame.com/cardlist/?freewords=OP06-118',
  ...fields,
})

describe('foreignPrints', () => {
  it('builds the print on its base print, beside the English print of the same number', () => {
    const { cards, errors } = foreignPrints([entry()], bySet)
    expect(errors).toEqual([])
    expect(cards).toEqual([
      {
        ...base,
        artVariant: 'p2-FR',
        // The rarity of the card; TR is on top of it.
        specialRarities: ['TR'],
        language: 'FR',
        obtainedFrom: ['-A FIST OF DIVINE SPEED- [OP-11]'],
        imageUrl: entry().imageUrl,
        sourceUrl: entry().sourceUrl,
        source: 'MANUAL',
      },
    ])
  })

  it('takes an event prize with no special rarity and keeps its events', () => {
    const { cards, errors } = foreignPrints(
      [
        entry({
          id: 'OP06-118_p3-JP',
          specialRarities: [],
          events: ['CS-2023'],
        }),
      ],
      bySet,
    )
    expect(errors).toEqual([])
    expect(cards[0]).toMatchObject({
      artVariant: 'p3-JP',
      language: 'JP',
      specialRarities: [],
      events: ['CS-2023'],
    })
  })

  it('rejects an id without language, a duplicate and a missing base print', () => {
    const { cards, errors } = foreignPrints(
      [
        entry({ id: 'OP06-118_p3' }),
        entry(),
        entry(),
        entry({ id: 'OP07-001_p1-JP' }),
      ],
      bySet,
    )
    expect(cards.map((c) => c.artVariant)).toEqual(['p2-FR'])
    expect(errors).toEqual([
      expect.stringMatching(/^entry 0: id /),
      'OP06-118_p2-FR: listed twice or already a print of the list',
      'OP07-001_p1-JP: no base print OP07-001',
    ])
  })
})

describe('extraPrints', () => {
  const extra = (fields: object = {}) => ({
    id: 'OP06-118_r1',
    specialRarities: [],
    obtainedFrom: ['Judge Pack Vol. 3'],
    artists: ['Tanaka Kenichi'],
    imageUrl:
      'https://tcgplayer-cdn.tcgplayer.com/product/686406_in_1000x1000.jpg',
    sourceUrl: 'https://www.tcgplayer.com/product/686406',
    ...fields,
  })

  it('builds an English print with its illustrators on its base print', () => {
    const { cards, errors } = extraPrints([extra()], bySet)
    expect(errors).toEqual([])
    expect(cards).toEqual([
      {
        ...base,
        artVariant: 'r1',
        specialRarities: ['TESTING'],
        language: 'EN',
        artists: ['Tanaka Kenichi'],
        obtainedFrom: ['Judge Pack Vol. 3'],
        imageUrl: extra().imageUrl,
        sourceUrl: extra().sourceUrl,
        source: 'MANUAL',
      },
    ])
  })

  it('keeps its own events, never those of its base print', () => {
    const tagged = new Map([['OP-06', [{ ...base, events: ['CS-2023'] }]]])
    expect(extraPrints([extra()], tagged).cards[0]!.events).toEqual([])
    expect(
      extraPrints([extra({ events: ['CS-2024'] })], tagged).cards[0]!.events,
    ).toEqual(['CS-2024'])
  })

  it('takes a print filed by hand: no URL, never the base print one, and its language', () => {
    const tagged = new Map([
      ['OP-06', [{ ...base, imageUrl: 'https://example.com/OP06-118.png' }]],
    ])
    const [card] = extraPrints(
      [extra({ imageUrl: undefined, sourceUrl: undefined, language: 'CN' })],
      tagged,
    ).cards
    expect(card).toMatchObject({
      imageUrl: null,
      sourceUrl: null,
      language: 'CN',
    })
  })

  it('rejects a language suffix and a print of the list', () => {
    const { cards, errors } = extraPrints(
      [extra({ id: 'OP06-118_p3-FR' }), extra({ id: 'OP06-118_p2' })],
      bySet,
    )
    expect(cards).toEqual([])
    expect(errors).toEqual([
      expect.stringMatching(/^entry 0: id /),
      'OP06-118_p2: listed twice or already a print of the list',
    ])
  })
})
