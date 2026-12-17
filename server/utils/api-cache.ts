// Route cache of the public API (routeRules swr on /api/**, see nuxt.config.ts).

/** Storage prefix of Nitro's route cache: cache:nitro:routes:_:<path>.<hash>.json */
const ROUTE_CACHE = 'nitro:routes'

/**
 * Forget every cached API response, so the next request reads the database. One card shows
 * up in its page, the filtered lists, its set and the set counts: clearing all of it is
 * simpler and safer than tracking each entry. Only /api routes are cached. Returns the number
 * of entries removed.
 */
export async function clearApiCache(): Promise<number> {
  const storage = useStorage('cache')
  const keys = await storage.getKeys(ROUTE_CACHE)
  await Promise.all(keys.map((key) => storage.removeItem(key)))
  return keys.length
}
