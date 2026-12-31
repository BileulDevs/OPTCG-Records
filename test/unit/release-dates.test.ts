import { describe, expect, it } from 'vitest'
import { earliest, releaseDates } from '../../shared/release-dates'

const SETS = [
  { code: 'OP-01', releasedAt: '2022-12-02' },
  { code: 'OP-14', releasedAt: '2026-01-16' },
  { code: 'OP-15', releasedAt: '2026-04-03' },
  { code: 'EB-04', releasedAt: '2026-01-16' },
  { code: 'P', releasedAt: null },
]
const EVENTS = [
  {
    code: 'CS',
    startDate: null,
    packs: [
      { from: ['Regional', 'Judge Pack'], startDate: '2022-10-01' },
      { from: ['Final', 'Judge Pack'], startDate: '2023-08-01' },
      { from: ['Unknown'] },
    ],
  },
  {
    code: 'PP',
    packs: [
      { from: ['Judge Pack'], releasedAt: '2023-02' },
      {
        from: ['Pack 1', 'Pack 2', 'Early box [OP-01]'],
        releasedAt: '2024-05',
        productDates: {
          'Pack 2': '2024-07-12',
          'Early box [OP-01]': '2022-11-18',
        },
      },
    ],
  },
  { code: 'FFC', startDate: '2026-09-04', packs: [] },
]
const dateOf = releaseDates(SETS, EVENTS)
const promo = (...obtainedFrom: string[]) => ({
  set: 'P',
  obtainedFrom,
  events: [] as string[],
})

describe('releaseDates', () => {
  it.each([
    ['the date of the set it names', '-ROMANCE DAWN- [OP01]', '2022-12-02'],
    [
      'that of the first one, for a booster of two',
      '[OP15-EB04]',
      '2026-04-03',
    ],
    ['its own, before the one of its tab', 'Pack 2', '2024-07-12'],
    ['its own, before the one of a set', 'Early box [OP-01]', '2022-11-18'],
    ['the one of its tab', 'Pack 1', '2024-05'],
    [
      'a release rather than a period, whatever the tab',
      'Judge Pack',
      '2023-02',
    ],
    ['the first day of its period', 'Final', '2023-08-01'],
    ['nothing without a date in its tab', 'Unknown', null],
    ['nothing without a tab', 'Set Sail Deck Set [SD-01]', null],
  ])('gives a product %s', (_, product, date) => {
    expect(dateOf(promo(product))).toBe(date)
  })

  it('never dates a prize before the set of its number', () => {
    const card = { set: 'OP-01', obtainedFrom: ['Regional'], events: ['CS'] }
    expect(dateOf(card)).toBe('2022-12-02')
    expect(dateOf(promo('Regional'))).toBe('2022-10-01')
  })

  it('takes the first day of an event shown as one list', () => {
    expect(dateOf({ ...promo('Prize'), events: ['FFC'] })).toBe('2026-09-04')
    expect(dateOf({ ...promo('Prize'), events: ['CS'] })).toBeNull()
  })

  it('gives a card the earliest date known, or none', () => {
    expect(dateOf(promo('Unknown', 'Pack 2', 'Pack 1'))).toBe('2024-05')
    expect(dateOf(promo('Unknown'))).toBeNull()
    expect(dateOf(promo())).toBeNull()
  })
})

it('prefers a day to the month alone that holds it', () => {
  expect(earliest(['2022-12', '2022-12-15', null])).toBe('2022-12-15')
  expect(earliest(['2023-01-05', '2022-12', undefined])).toBe('2022-12')
  expect(earliest([])).toBeNull()
})
