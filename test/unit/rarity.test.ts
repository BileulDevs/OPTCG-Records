import { describe, expect, it } from 'vitest'
import { rarityLabel } from '../../app/utils/rarity'

describe('rarityLabel', () => {
  it('shows the rarity then the special ones', () => {
    expect(
      rarityLabel({ rarity: 'SEC', specialRarities: ['SP', 'MANGA'] }),
    ).toBe('SEC / SP / Manga')
  })

  it('shows a trophy card once as "Trophy"', () => {
    expect(rarityLabel({ rarity: 'TROPHY', specialRarities: ['TROPHY'] })).toBe(
      'Trophy',
    )
    expect(rarityLabel({ rarity: 'C', specialRarities: ['TROPHY'] })).toBe(
      'C / Trophy',
    )
  })
})
