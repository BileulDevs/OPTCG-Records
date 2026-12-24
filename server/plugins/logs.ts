import type { H3Event } from 'h3'

/** Above this, an answer is worth a warning. */
const SLOW_MS = 3000

const requestOf = (event?: H3Event) =>
  event ? { method: event.method, path: event.path } : {}

export default defineNitroPlugin((nitroApp) => {
  logger.info('Server started')

  // The API cache reports an error, then the request that waited for it does.
  const seen = new WeakSet<object>()
  // Every error goes through here: API, pages, and what no request was waiting for.
  nitroApp.hooks.hook('error', (error, { event }) => {
    const status = (error as { statusCode?: number }).statusCode ?? 500
    if (status < 500) return
    const origin = originOf(error)
    if (origin instanceof Error) {
      if (seen.has(origin)) return
      seen.add(origin)
    }
    const { message, stack } = describeError(error)
    logger.error({ message, status, ...requestOf(event), stack })
  })

  const startedAt = new WeakMap<H3Event, number>()
  nitroApp.hooks.hook('request', (event) => {
    startedAt.set(event, performance.now())
  })
  nitroApp.hooks.hook('afterResponse', (event) => {
    const start = startedAt.get(event)
    if (start === undefined) return
    const durationMs = Math.round(performance.now() - start)
    if (durationMs >= SLOW_MS)
      logger.warn({ message: 'Slow answer', ...requestOf(event), durationMs })
  })
})
