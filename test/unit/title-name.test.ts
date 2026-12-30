import { describe, expect, it } from 'vitest'
import { titleWidth } from '../../app/utils/title-name'

describe('titleWidth', () => {
  it('counts the letters, not the spaces around them', () => {
    expect(titleWidth('Roronoa ')).toBe(titleWidth('Roronoa'))
    expect(titleWidth('Mom')).toBeGreaterThan(titleWidth('Lil'))
  })
})
