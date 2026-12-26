import type { EventResponse } from '#shared/schemas/card'

/**
 * Where a product of a card leads: the tab holding it, on the page of one of the card's
 * events. Several tabs can hold it (a tournament pack was also given at the regionals): the
 * one with the fewest products says the most. Without a tab, the page of the first event.
 */
export function eventLink(
  text: string,
  codes: string[],
  events: Pick<EventResponse, 'code' | 'packs'>[],
) {
  const [tab] = events
    .filter((event) => codes.includes(event.code))
    .flatMap(({ code, packs }) => packs.map((pack) => ({ code, pack })))
    .filter(({ pack }) => pack.from.includes(text))
    .toSorted((a, b) => a.pack.from.length - b.pack.from.length)
  if (tab)
    return { path: `/events/${tab.code}`, query: { pack: tab.pack.name } }
  return codes[0] ? { path: `/events/${codes[0]}` } : null
}
