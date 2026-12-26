import { describe, expect, it } from 'vitest'
import { compareEvents, eventLabel } from '../../app/utils/event-label'

describe('eventLabel', () => {
  it('reads the years and season of a championship code', () => {
    expect(eventLabel('CS-2023', 'Championship -2023-')).toEqual({
      title: '2023',
      season: null,
      championship: true,
    })
    expect(eventLabel('CS-25-26-S1', 'Championship -25-26 Season 1-')).toEqual({
      title: '2025-2026',
      season: 1,
      championship: true,
    })
    // A championship over two years with a tab per season: one event, no season.
    expect(eventLabel('CS-25-26', 'Championship -25-26-')).toEqual({
      title: '2025-2026',
      season: null,
      championship: true,
    })
  })

  it('names a tournament series by its name', () => {
    expect(eventLabel('TP', 'Tournament Packs')).toEqual({
      title: 'Tournament Packs',
      season: null,
      championship: false,
    })
  })
})

describe('compareEvents', () => {
  it('puts the championships first, newest first, then the most cards', () => {
    const pages = [
      ['CS-2023', 209],
      ['CS-2024', 203],
      ['CS-25-26', 159],
      ['CS-26-27', 120],
      ['GAO', 9],
      ['RE', 989],
      ['TP', 150],
    ].map(([code, cardCount]) => ({
      code: String(code),
      cardCount: Number(cardCount),
    }))
    expect(pages.toSorted(compareEvents).map((e) => e.code)).toEqual([
      'CS-26-27',
      'CS-25-26',
      'CS-2024',
      'CS-2023',
      'RE',
      'TP',
      'GAO',
    ])
  })
})
