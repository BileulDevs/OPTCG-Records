import { describe, expect, it } from 'vitest'
import { pageEntry } from '../../app/utils/page-entry'

describe('pageEntry', () => {
  it('starts the page on an entry from another page', () => {
    expect(pageEntry({ position: 4, back: '/sets' }, false, null)).toEqual({
      pageStart: 4,
      pageHasBack: true,
    })
  })

  it('carries the start over to a tab or page of the same page', () => {
    const start = { pageStart: 4, pageHasBack: true }
    expect(
      pageEntry({ position: 6, back: '/events/CS-2024' }, true, start),
    ).toEqual(start)
  })

  it('keeps the marks an entry already has (back, forward)', () => {
    const state = { position: 6, back: '/x', pageStart: 4, pageHasBack: true }
    expect(pageEntry(state, false, null)).toEqual({
      pageStart: 4,
      pageHasBack: true,
    })
  })

  it('has no way back on a direct visit', () => {
    expect(
      pageEntry({ position: 1, back: null }, false, null).pageHasBack,
    ).toBe(false)
  })
})
