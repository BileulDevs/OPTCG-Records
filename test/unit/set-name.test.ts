import { describe, expect, it } from 'vitest'
import {
  latestBooster,
  productSet,
  splitSetName,
} from '../../app/utils/set-name'

describe('splitSetName', () => {
  it('splits the product kind from an upper-case title', () => {
    expect(splitSetName('BOOSTER PACK -THE DOMINANCE OF GOD- [OP-18]')).toEqual(
      {
        kind: 'Booster pack',
        title: 'The Dominance of God',
      },
    )
  })

  it('keeps a mixed-case title as written', () => {
    expect(splitSetName('STARTER DECK -Straw Hat Crew- [ST-01]')).toEqual({
      kind: 'Starter deck',
      title: 'Straw Hat Crew',
    })
  })

  it('keeps inner dashes of the title', () => {
    expect(
      splitSetName('EXTRA BOOSTER -MEMORIAL COLLECTION- [EB-01]').title,
    ).toBe('Memorial Collection')
    expect(splitSetName('STARTER DECK EX -GEAR5- [ST-21]').kind).toBe(
      'Starter deck ex',
    )
  })

  it('treats a name without that shape as the title', () => {
    expect(splitSetName('Promotion card')).toEqual({
      kind: null,
      title: 'Promotion card',
    })
    expect(splitSetName(null)).toEqual({ kind: null, title: null })
  })
})

describe('productSet', () => {
  it('reads the set code and the title of a product', () => {
    expect(productSet('-Anime 25th Collection- [EB-02]')).toEqual({
      code: 'EB-02',
      title: 'Anime 25th Collection',
    })
    expect(productSet('-AWAKENING OF THE NEW ERA-[OP05]')).toEqual({
      code: 'OP-05',
      title: 'Awakening of the New Era',
    })
  })

  it('drops the product kind and points a double code to its first set', () => {
    expect(
      productSet('BOOSTER PACK -THE AZURE SEA’S SEVEN- [OP14-EB04]'),
    ).toEqual({ code: 'OP-14', title: 'The Azure Sea’s Seven' })
  })

  it('keeps a product without a set code as plain text', () => {
    expect(productSet('Pre-Release OP02')).toEqual({
      code: null,
      title: 'Pre-Release OP02',
    })
  })
})

describe('latestBooster', () => {
  const set = (code: string, cardCount = 1) => ({
    code,
    name: null,
    cardCount,
  })

  it('picks the highest OP number, ignoring other families', () => {
    expect(
      latestBooster([set('OP-09'), set('OP-18'), set('ST-36'), set('OP-02')])
        ?.code,
    ).toBe('OP-18')
  })

  it('skips an announced booster that has no card yet', () => {
    expect(latestBooster([set('OP-18'), set('OP-19', 0)])?.code).toBe('OP-18')
  })

  it('is null without a main booster', () => {
    expect(latestBooster([set('ST-01'), set('P')])).toBeNull()
  })
})
