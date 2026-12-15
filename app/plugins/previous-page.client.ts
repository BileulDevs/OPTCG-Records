// Where the visit of this page began in the history (before its tabs, pages and filters),
// and whether the page before it is a page of this site: the "Retour" link goes back there
// in one step, with its scroll position. vue-router keeps its state in history.state;
// read in afterEach, once the history entry is written (a page's onMounted can run before).
// The marks are also put in vue-router's own copy of the state, which it reuses when it
// rewrites this entry (on the next push), so they survive back and forward.
export default defineNuxtPlugin(() => {
  const current = useState<PageEntry | null>('page-entry', () => null)
  const router = useRouter()
  router.afterEach((to, from, failure) => {
    if (failure) return
    const entry = pageEntry(
      window.history.state,
      to.path === from.path,
      current.value,
    )
    Object.assign(router.options.history.state, entry)
    window.history.replaceState({ ...window.history.state, ...entry }, '')
    current.value = entry
  })
})
