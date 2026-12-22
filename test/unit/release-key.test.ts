import { expect, test } from 'vitest'
import { releaseKey } from '../../app/utils/release-key'

test.each([
  ['2027-01-29', 'set.releasesOn'],
  ['2026-12-22', 'set.releasedOn'],
  ['2026-12-21', 'set.releasedOn'],
  ['2027-01', 'event.releasesIn'],
  ['2026-12', 'event.releasedIn'],
])('a release on %s reads %s on 2026-12-22', (releasedAt, key) => {
  expect(releaseKey(releasedAt, '2026-12-22')).toBe(key)
})
