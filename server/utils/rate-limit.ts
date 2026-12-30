// Fixed-window request counter per key (client IP), kept in memory.
// shortcut: one process only; with several server instances, move the counts to a shared
// store (Redis via unstorage) or rely on the CDN limits.
import type { H3Event } from 'h3'

export interface RateLimitResult {
  allowed: boolean
  /** The first request refused in this window. */
  justBlocked: boolean
  limit: number
  remaining: number
  /** Seconds until the window resets. */
  resetSeconds: number
}

export interface RateLimiter {
  hit(key: string, limit: number, windowMs: number): RateLimitResult
  /** Number of keys tracked, for tests. */
  size(): number
}

/**
 * Client address from an X-Forwarded-For header: its last entry, the one the trusted proxy
 * appended. The first entries come from the client, which can write anything there.
 * shortcut: one proxy hop; behind two (CDN + reverse proxy), the last entry is the CDN's
 * edge, so read the client from the CDN's own header (CF-Connecting-IP…) then.
 */
export function forwardedClientIp(
  header: string | undefined,
): string | undefined {
  return header?.split(',').at(-1)?.trim() || undefined
}

export function createRateLimiter(now: () => number = Date.now): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>()
  let nextPrune = 0

  return {
    hit(key, limit, windowMs) {
      const time = now()
      // Drop finished windows from time to time so the map does not grow forever.
      if (time >= nextPrune) {
        for (const [k, w] of windows) if (w.resetAt <= time) windows.delete(k)
        nextPrune = time + windowMs
      }
      let window = windows.get(key)
      if (!window || window.resetAt <= time) {
        window = { count: 0, resetAt: time + windowMs }
        windows.set(key, window)
      }
      window.count++
      return {
        allowed: window.count <= limit,
        justBlocked: window.count === limit + 1,
        limit,
        remaining: Math.max(0, limit - window.count),
        resetSeconds: Math.ceil((window.resetAt - time) / 1000),
      }
    },
    size: () => windows.size,
  }
}

const limiter = createRateLimiter()

/** Counts a request of this client on `counter`; answers 429 past `max` in the window. */
export function limitRequests(
  event: H3Event,
  counter: string,
  max: number,
): void {
  const config = useRuntimeConfig(event).rateLimit
  // No address: a call the server makes to itself while rendering a page (useFetch during
  // SSR), which must not use up the visitor's quota, though it carries their headers. Every
  // request from outside has one in production; behind `nuxt dev`'s proxy none do, so the
  // limit only applies to builds.
  const socketIp = getRequestIP(event)
  if (!socketIp) return
  // X-Forwarded-For is only trusted behind a proxy that sets it (NUXT_RATE_LIMIT_TRUST_PROXY),
  // and only its last entry: h3's getRequestIP reads the first, which the client controls.
  const ip =
    (config.trustProxy &&
      forwardedClientIp(getRequestHeader(event, 'x-forwarded-for'))) ||
    socketIp
  const result = limiter.hit(
    `${counter}:${ip}`,
    max,
    config.windowSeconds * 1000,
  )
  setResponseHeaders(event, {
    'RateLimit-Limit': String(result.limit),
    'RateLimit-Remaining': String(result.remaining),
    'RateLimit-Reset': String(result.resetSeconds),
  })
  if (result.justBlocked)
    logger.warn({
      message: `Rate limit reached: ${result.limit} requests in ${config.windowSeconds} s`,
      method: event.method,
      path: event.path,
      status: 429,
    })
  if (!result.allowed) {
    setResponseHeader(event, 'Retry-After', result.resetSeconds)
    throw createError({
      statusCode: 429,
      message: `Too many requests: at most ${result.limit} per ${config.windowSeconds} s, retry in ${result.resetSeconds} s`,
    })
  }
}
