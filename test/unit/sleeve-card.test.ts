import { describe, expect, it } from 'vitest'
import {
  DON_RARITIES,
  RARITIES,
  SPECIAL_RARITIES,
} from '../../shared/card-values'
import {
  byRarity,
  characterName,
  highestPrint,
  type Print,
} from '../../server/utils/sleeve-card'

const print = (id: string, overrides: Partial<Print> = {}): Print => ({
  id,
  name: 'Enel',
  artVariant: id.split('_')[1] ?? null,
  rarity: 'SR',
  specialRarities: [],
  language: 'EN',
  ...overrides,
})

describe('characterName', () => {
  it('keeps the first character, without the color or the number', () => {
    expect(characterName('Red ver. Monkey.D.Luffy ②')).toBe('Monkey.D.Luffy')
    expect(characterName('Luffy & Ace')).toBe('Luffy')
  })
})

describe('byRarity', () => {
  it('ranks every rarity, the trophies on top and the DON!! last', () => {
    const prints = [
      ...[...DON_RARITIES, ...RARITIES].map((rarity) =>
        print(rarity, { rarity }),
      ),
      ...SPECIAL_RARITIES.map((special) =>
        print(special, { specialRarities: [special] }),
      ),
    ]
    expect(prints.sort(byRarity).map(({ id }) => id)).toEqual([
      'TROPHY',
      'MANGA',
      'TR',
      'SP',
      'SEC',
      'SR',
      'L',
      'R',
      'UC',
      'C',
      'P',
      'GOLD',
      'FOIL',
      'PROMO',
      'STANDARD',
    ])
  })
})

describe('highestPrint', () => {
  it('prefers a special rarity to a higher ordinary one', () => {
    const prints = [
      print('OP01-001', { rarity: 'SEC' }),
      print('OP01-002_p1', { rarity: 'R', specialRarities: ['MANGA'] }),
    ]
    expect(highestPrint('Enel', prints)).toBe('OP01-002_p1')
  })

  it('then prefers English, then the latest variant', () => {
    const prints = [
      print('OP01-001'),
      print('OP01-001_p2'),
      print('OP01-001_p3', { language: 'JP' }),
    ]
    expect(highestPrint('Enel', prints)).toBe('OP01-001_p2')
  })

  it('reads the number of a variant printed in one language only', () => {
    const prints = [
      print('OP01-001_p1-FR', { language: 'FR' }),
      print('OP01-001_p2-FR', { language: 'FR' }),
    ]
    expect(highestPrint('Enel', prints)).toBe('OP01-001_p2-FR')
  })

  it('finds no card for a pattern, nor for an empty name', () => {
    expect(highestPrint('Alabasta', [print('OP01-001')])).toBeNull()
    expect(highestPrint('', [print('OP01-001')])).toBeNull()
  })
})
