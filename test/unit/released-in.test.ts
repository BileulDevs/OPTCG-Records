import { describe, expect, it } from 'vitest'
import { productSetCodes, releasedIn } from '../../shared/released-in'

describe('productSetCodes', () => {
  it.each([
    ['-ROMANCE DAWN- [OP01]', ['OP-01']],
    ['-Uta-[ST-11]', ['ST-11']],
    ['-ONE PIECE CARD THE BEST- [PRB-01]', ['PRB-01']],
    ['EXTRA BOOSTER -ONE PIECE HEROINES EDITION vol.2- [EB-05]', ['EB-05']],
    ['-THE AZURE SEA’S SEVEN- [OP14-EB04]', ['OP-14', 'EB-04']],
    ['Included in Promotion Pack 2022', []],
  ])('%s', (product, codes) => {
    expect(productSetCodes(product)).toEqual(codes)
  })
})

describe('releasedIn', () => {
  it('keeps the other sets, once each', () => {
    expect(
      releasedIn(
        [
          'BOOSTER PACK -THE WORLD’S STRONGEST WARRIORS- [OP-17]',
          'EXTRA BOOSTER -ONE PIECE HEROINES EDITION vol.2- [EB-05]',
          'EXTRA BOOSTER -ONE PIECE HEROINES EDITION vol.2- [EB-05]',
          'Tournament Pack Vol.2',
        ],
        'OP-17',
      ),
    ).toEqual(['EB-05'])
  })

  it('puts a trophy card in the trophy set TR, unless it is its own set', () => {
    expect(
      releasedIn(['CS 2023 Trophy Card – Winner'], 'ST-04', ['TROPHY']),
    ).toEqual(['TR'])
    expect(
      releasedIn(['Flame-Flame Fruit Coliseum'], 'TR', ['TROPHY']),
    ).toEqual([])
  })

  it('leaves out of TR a prize named trophy card without the TROPHY rarity', () => {
    expect(releasedIn(['Store Championship Trophy Card'], 'P')).toEqual([])
  })
})
