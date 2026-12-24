// Every /api/admin route needs the admin token: Authorization: Bearer <NUXT_ADMIN_TOKEN>.
// Runs after the rate limit (1.rate-limit.ts), which slows down guessing; without a
// configured token, the admin API stays closed.
export default defineEventHandler((event) => {
  if (!isAdminApiPath(event.path)) return
  const { adminToken } = useRuntimeConfig(event)
  if (!isAdminToken(getRequestHeader(event, 'authorization'), adminToken)) {
    logger.warn({
      message: 'Admin API refused: missing or wrong token',
      method: event.method,
      path: event.path,
      status: 401,
    })
    setResponseHeader(event, 'WWW-Authenticate', 'Bearer')
    throw createError({
      statusCode: 401,
      message: adminToken
        ? 'A valid admin token is required'
        : 'The admin API is disabled: NUXT_ADMIN_TOKEN is not set',
    })
  }
})
