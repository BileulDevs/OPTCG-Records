const KEY = 'decks'

/** The decks of the visitor, kept in their browser only: known once the page is mounted. */
export function useMyDecks() {
  const decks = useState<KeptDeck[]>('my-decks', () => [])
  const isReady = ref(false)
  /** The browser keeps nothing for the site: blocked by a setting, or full. */
  const isBlocked = useState('my-decks-blocked', () => false)

  function use(storage: () => void) {
    try {
      storage()
      isBlocked.value = false
    } catch {
      isBlocked.value = true
    }
  }
  const read = () =>
    use(() => (decks.value = readDecks(localStorage.getItem(KEY))))
  /** From what the browser holds now: another tab may have changed it. */
  function change(edit: (decks: KeptDeck[]) => KeptDeck[]) {
    read()
    use(() => {
      const next = edit(decks.value)
      localStorage.setItem(KEY, JSON.stringify(next))
      decks.value = next
    })
  }
  onMounted(() => {
    read()
    isReady.value = true
  })
  return { decks, isReady, isBlocked, change }
}
