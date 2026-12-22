/** Text for a release date ("2027-01-29", or "2027-01" when only the month is known). */
export function releaseKey(
  releasedAt: string,
  today = new Date().toISOString().slice(0, 10),
) {
  const isUpcoming = releasedAt > today.slice(0, releasedAt.length)
  if (releasedAt.length > 7)
    return isUpcoming ? 'set.releasesOn' : 'set.releasedOn'
  return isUpcoming ? 'event.releasesIn' : 'event.releasedIn'
}
