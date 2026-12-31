// Cache of the public API (routeRules swr on /api/**, see nuxt.config.ts).

/** Storage prefix of Nitro's cache: nitro:routes:_:<path>.<hash>.json, nitro:functions:<name>… */
const CACHE_PREFIX = 'nitro'

/**
 * Forget every cached API response, so the next request reads the database. One card shows
 * up in its page, the filtered lists, its set and the set counts: clearing all of it is
 * simpler and safer than tracking each entry. Returns the number of entries removed.
 */
export async function clearApiCache(): Promise<number> {
  const storage = useStorage('cache')
  const keys = await storage.getKeys(CACHE_PREFIX)
  await Promise.all(keys.map((key) => storage.removeItem(key)))
  return keys.length
}
