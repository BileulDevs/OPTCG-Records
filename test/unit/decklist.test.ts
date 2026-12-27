import { describe, expect, it } from 'vitest'
import { cleanName } from '../../shared/deck-name'
import type { CardItem } from '../../shared/schemas/card'
import {
  decodeDeck,
  deckStats,
  encodeDeck,
  exportDeck,
  maxCopies,
} from '../../app/utils/decklist'

const card = (id: string, fields: Partial<CardItem> = {}) =>
  ({
    id,
    code: id.split('_')[0],
    type: 'Character',
    cost: 1,
    counter: null,
    power: null,
    rarity: 'C',
    attribute: [],
    effects: [],
    effectText: null,
    ...fields,
  }) as CardItem

describe('deck link', () => {
  const deck = [
    { id: 'OP01-001', count: 1 },
    { id: 'OP01-016', count: 4 },
    { id: 'P-001_p2-JP', count: 1 },
    { id: 'ST01-012_p1', count: 2 },
  ]

  it('groups the prints by set and reads them back', () => {
    const value = encodeDeck(deck.toReversed())
    expect(value).toBe('OP01-001.4x016~P-001_p2-JP~ST01-2x012_p1')
    expect(decodeDeck(value)).toEqual(deck)
  })

  it('is not escaped in a URL', () => {
    const value = encodeDeck(deck)
    expect(encodeURIComponent(value)).toBe(value)
  })

  it('leaves out what is not a card of a deck', () => {
    expect(decodeDeck('')).toEqual([])
    expect(
      decodeDeck('OP01-0x016.abc.4x025~<b>-001~OP17-DON01~-001~OP02'),
    ).toEqual([{ id: 'OP01-025', count: 4 }])
    expect(decodeDeck('OP01-99x075.99x075')).toEqual([
      { id: 'OP01-075', count: 50 },
    ])
  })
})

describe('exportDeck', () => {
  it('counts the alternate arts with their card, the Leader first', () => {
    expect(
      exportDeck(card('OP01-001_p1', { type: 'Leader' }), [
        { card: card('OP01-016'), count: 1 },
        { card: card('OP01-025'), count: 2 },
        { card: card('OP01-016_p1'), count: 3 },
      ]),
    ).toBe('1xOP01-001\n4xOP01-016\n2xOP01-025')
  })
})

describe('deckStats', () => {
  it('counts copies by counter, cost, power, type, rarity and attribute', () => {
    const stats = deckStats([
      {
        card: card('OP01-016', { counter: 1000, attribute: ['Special'] }),
        count: 4,
      },
      {
        card: card('OP01-025', {
          counter: 2000,
          cost: 2,
          power: 5000,
          rarity: 'SR',
          attribute: ['Slash', 'Special'],
        }),
        count: 3,
      },
      {
        card: card('OP01-120', { cost: 12, power: 12000, rarity: 'SEC' }),
        count: 2,
      },
      {
        card: card('OP01-029', {
          type: 'Event',
          effects: [{ timing: 'counter', text: '+2000' }],
        }),
        count: 1,
      },
    ])
    expect(stats).toEqual({
      total: 10,
      counter2000: 3,
      counter1000: 4,
      bricks: 2,
      cost: [0, 5, 3, 0, 0, 0, 0, 0, 0, 0, 2],
      // The Event has no power; a Character without one has 0.
      power: [4, 0, 0, 0, 0, 3, 0, 0, 0, 0, 2],
      type: { Character: 9, Event: 1, Stage: 0 },
      rarity: { C: 5, UC: 0, R: 0, SR: 3, SEC: 2, P: 0 },
      // A card with two attributes counts in both.
      attribute: { Slash: 3, Strike: 0, Special: 7, Wisdom: 0, Ranged: 0 },
    })
  })
})

describe('cleanName', () => {
  it('keeps one short line', () => {
    expect(cleanName('  Il me\n manque  ça ')).toBe('Il me manque ça')
    expect(cleanName('x'.repeat(100))).toHaveLength(60)
  })
})

describe('maxCopies', () => {
  it('is 4, unless the card allows any number', () => {
    expect(maxCopies(card('OP01-016'))).toBe(4)
    expect(
      maxCopies(
        card('OP01-075', {
          effectText:
            'Under the rules of this game, you may have any number of this card in your deck.',
        }),
      ),
    ).toBe(50)
  })
})
