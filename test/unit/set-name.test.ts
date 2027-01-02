import { describe, expect, it } from 'vitest'
import type { SetResponse } from '../../shared/schemas/card'
import {
  familyRank,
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

  it('keeps a note that follows the title', () => {
    expect(
      productSet('-HEROINES EDITION vol.2- (O-Robi Misprint) [EB-05]').title,
    ).toBe('HEROINES EDITION vol.2 (O-Robi Misprint)')
  })

  it('keeps a product without a set code as plain text', () => {
    expect(productSet('Pre-Release OP02')).toEqual({
      code: null,
      title: 'Pre-Release OP02',
    })
  })
})

describe('familyRank', () => {
  it('puts the boosters first, then a new family, the promos and the starter decks', () => {
    const codes = 'ST-01 TR NEW-01 P PEB-01 WT100 PRB-02 EB OP-19'.split(' ')
    expect(codes.sort((a, b) => familyRank(a) - familyRank(b)).join(' ')).toBe(
      'OP-19 EB PRB-02 PEB-01 NEW-01 P WT100 TR ST-01',
    )
  })
})

describe('latestBooster', () => {
  const set = (code: string, releasedAt: string | null, releasedCount = 1) => ({
    code,
    name: null,
    // None of its own number, as in a booster of reprints.
    cardCount: 0,
    releasedCount,
    releasedAt,
  })
  const latest = (...sets: ReturnType<typeof set>[]) =>
    latestBooster(sets as SetResponse[], '2027-01-29')?.code ?? null

  it.each(['OP-18', 'EB-06', 'PRB-03', 'PEB-01'])(
    'picks the last booster released, here %s, whatever its family',
    (code) => {
      expect(
        latest(
          set('OP-17', '2026-08-28'),
          set(code, '2026-11-20'),
          set('EB-05', '2026-10-30'),
        ),
      ).toBe(code)
    },
  )

  it('waits for the day a booster comes out', () => {
    const before = set('OP-18', '2026-11-20')
    expect(latest(set('EB-06', '2027-01-30'), before)).toBe('OP-18')
    expect(latest(set('EB-06', '2027-01-29'), before)).toBe('EB-06')
  })

  it('skips a booster without a card or without a date', () => {
    expect(
      latest(
        set('OP-18', '2026-11-20'),
        set('OP-19', '2027-01-20', 0),
        set('OP-20', null),
      ),
    ).toBe('OP-18')
  })

  it('prefers the main booster when an extra one comes out the same day', () => {
    expect(latest(set('EB-04', '2026-01-16'), set('OP-14', '2026-01-16'))).toBe(
      'OP-14',
    )
  })

  it('ignores the other products', () => {
    expect(
      latest(set('ST-36', '2027-01-10'), set('P', '2027-01-10')),
    ).toBeNull()
  })
})
