import { describe, expect, it } from 'vitest'
import { comparePrints } from '../../shared/card-data'

describe('comparePrints', () => {
  it('groups the prints by language, base first, variants in natural order', () => {
    const prints = [
      { artVariant: 'p1-JP', language: 'JP' as const },
      { artVariant: 'p10', language: 'EN' as const },
      { artVariant: 'r1', language: 'EN' as const },
      { artVariant: 'p2-FR', language: 'FR' as const },
      { artVariant: 'p2', language: 'EN' as const },
      { artVariant: null, language: 'EN' as const },
      { artVariant: 'p2-JP', language: 'JP' as const },
    ]
    expect(prints.sort(comparePrints).map((p) => p.artVariant)).toEqual([
      null,
      'p2',
      'p10',
      'r1',
      'p2-FR',
      'p1-JP',
      'p2-JP',
    ])
  })
})
