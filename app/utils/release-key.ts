const utcToday = () => new Date().toISOString().slice(0, 10)

/** A release date is a day ("2027-01-29"), or a month alone ("2027-01"). */
export const isUpcoming = (releasedAt: string, today = utcToday()) =>
  releasedAt > today.slice(0, releasedAt.length)

/** Text for a release date. */
export function releaseKey(releasedAt: string, today = utcToday()) {
  const upcoming = isUpcoming(releasedAt, today)
  if (releasedAt.length > 7)
    return upcoming ? 'set.releasesOn' : 'set.releasedOn'
  return upcoming ? 'event.releasesIn' : 'event.releasedIn'
}
