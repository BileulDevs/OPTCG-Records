import { describe, expect, it } from 'vitest'
import {
  isSameDeck,
  keepDeck,
  readDecks,
  withoutDeck,
  type KeptDeck,
} from '../../app/utils/my-decks'

const zoro: KeptDeck = {
  deck: 'OP01-001.4x006',
  name: 'Zoro',
  leader: 'OP01-001',
  total: 4,
}
const list: KeptDeck = { deck: 'OP01-006', name: '', leader: null, total: 1 }

describe('my decks', () => {
  it('puts a changed deck first, in place of what it was', () => {
    const changed = { ...zoro, deck: 'OP01-001.3x006', total: 3 }
    expect(keepDeck([list, zoro], changed, zoro)).toEqual([changed, list])
  })

  it('adds a deck that was not kept yet', () => {
    expect(keepDeck([list], zoro, { deck: 'OP05-001' })).toEqual([zoro, list])
    expect(keepDeck([list], zoro)).toEqual([zoro, list])
  })

  it('tells two decks with the same cards by their name', () => {
    expect(isSameDeck(list, { deck: list.deck })).toBe(true)
    expect(isSameDeck(list, { deck: list.deck, name: 'Missing' })).toBe(false)
  })

  it('takes off one deck, even when another is the same', () => {
    expect(withoutDeck([zoro, list, zoro], zoro)).toEqual([list, zoro])
    expect(withoutDeck([zoro], list)).toEqual([zoro])
  })

  it('reads back what it wrote, and leaves out what is not a deck', () => {
    expect(readDecks(JSON.stringify([zoro, list]))).toEqual([zoro, list])
    expect(
      readDecks(
        JSON.stringify([null, 3, { deck: '' }, { ...zoro, total: '4' }, list]),
      ),
    ).toEqual([list])
    for (const stored of [null, '', '{', '{}', '"deck"'])
      expect(readDecks(stored)).toEqual([])
  })
})
