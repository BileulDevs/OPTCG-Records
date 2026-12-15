/** Where the visit of the current page began in the history, kept in history.state. */
export interface PageEntry {
  /** history.state.position of the first entry of this page (before its tabs, pages, filters). */
  pageStart: number
  /** Whether that first entry came from a page of this site. */
  pageHasBack: boolean
}

/**
 * The page entry of the history entry just written: kept when the entry already has one
 * (back, forward, a replace), carried over from the entry before on the same page (a tab,
 * a page of results), else this entry starts the page.
 */
export function pageEntry(
  state: { position: number; back: unknown } & Partial<PageEntry>,
  samePage: boolean,
  previous: PageEntry | null,
): PageEntry {
  if (state.pageStart !== undefined && state.pageHasBack !== undefined)
    return { pageStart: state.pageStart, pageHasBack: state.pageHasBack }
  if (samePage && previous) return previous
  return { pageStart: state.position, pageHasBack: Boolean(state.back) }
}
