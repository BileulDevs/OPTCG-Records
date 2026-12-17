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
  it('counts copies by counter and by cost', () => {
    const stats = deckStats([
      { card: card('OP01-016', { counter: 1000 }), count: 4 },
      { card: card('OP01-025', { counter: 2000, cost: 2 }), count: 3 },
      { card: card('OP01-120', { cost: 12 }), count: 2 },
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
      curve: [0, 5, 3, 0, 0, 0, 0, 0, 0, 0, 2],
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
