// When a print came out, read from the products of its "obtainedFrom": a day ("2022-12-02"), or
// its month alone ("2023-02") when the day is not known. The rules: docs/card-data.md.
import { productSetCodes } from './released-in.ts'

type Date = string | null | undefined

interface Pack {
  from: string[]
  startDate?: Date
  releasedAt?: Date
  productDates?: Record<string, string>
}
interface Print {
  set: string
  obtainedFrom: string[]
  events: string[]
}

/** The month alone goes after its days: a day says more. */
const rank = (date: string) => (date.length > 7 ? date : `${date}-99`)

export const earliest = (dates: Date[]): string | null =>
  dates.reduce<string | null>(
    (first, date) =>
      date && (!first || rank(date) < rank(first)) ? date : first,
    null,
  )

/** What dates a print: the earliest date of its products. */
export function releaseDates(
  sets: { code: string; releasedAt?: Date }[],
  events: { code: string; startDate?: Date; packs: Pack[] }[],
): (print: Print) => string | null {
  const setDates = new Map(sets.map((s) => [s.code, s.releasedAt]))
  const wholeEvents = new Map(
    events.filter((e) => !e.packs.length).map((e) => [e.code, e.startDate]),
  )
  const packsOf = new Map<string, Pack[]>()
  for (const pack of events.flatMap((e) => e.packs))
    for (const product of pack.from)
      packsOf.set(product, [...(packsOf.get(product) ?? []), pack])

  function ofProduct(product: string, print: Print): string | null {
    const [set = ''] = productSetCodes(product)
    const packs = packsOf.get(product) ?? []
    const released =
      earliest(packs.map((pack) => pack.productDates?.[product])) ??
      setDates.get(set) ??
      earliest(packs.map((pack) => pack.releasedAt))
    if (released) return released
    const given = earliest(
      packs.length
        ? packs.map((pack) => pack.startDate)
        : print.events.map((code) => wholeEvents.get(code)),
    )
    // The prizes of a season can bear the number of a set that comes out after its first day.
    const own = setDates.get(print.set)
    return given && own && own > given ? own : given
  }

  return (print) =>
    earliest(print.obtainedFrom.map((product) => ofProduct(product, print)))
}
