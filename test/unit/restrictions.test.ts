import { describe, expect, it } from 'vitest'
import { RestrictionInputSchema } from '../../shared/schemas/restrictions'

describe('RestrictionInputSchema', () => {
  const banned = {
    kind: 'BANNED',
    cardCodes: ['OP06-047'],
    effectiveFrom: '2026-04-01',
  }

  it('accepts a banned card, a pair and a restricted card', () => {
    expect(RestrictionInputSchema.safeParse(banned).success).toBe(true)
    expect(
      RestrictionInputSchema.safeParse({
        ...banned,
        kind: 'PAIR',
        cardCodes: ['EB05-001', 'OP13-001'],
      }).success,
    ).toBe(true)
    expect(
      RestrictionInputSchema.safeParse({
        ...banned,
        kind: 'RESTRICTED',
        maxCopies: 1,
      }).success,
    ).toBe(true)
  })

  it.each([
    ['a pair of one card', { kind: 'PAIR' }],
    ['a banned pair of cards', { cardCodes: ['OP06-047', 'OP03-040'] }],
    ['a restricted card without maxCopies', { kind: 'RESTRICTED' }],
    ['maxCopies on a banned card', { maxCopies: 1 }],
    ['a lift before the ban', { liftedAt: '2026-01-01' }],
    ['a print id', { cardCodes: ['OP06-047_p1'] }],
  ])('rejects %s', (_, patch) => {
    expect(
      RestrictionInputSchema.safeParse({ ...banned, ...patch }).success,
    ).toBe(false)
  })
})
