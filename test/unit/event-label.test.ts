import { describe, expect, it } from 'vitest'
import { eventLabel } from '../../app/utils/event-label'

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
