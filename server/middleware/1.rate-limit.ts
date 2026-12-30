// Limit /api requests per client IP; /api/admin has its own, stricter counter.
// Runs before the route cache, so cached responses count too.
export default defineEventHandler((event) => {
  if (!isApiPath(event.path)) return
  const { max, adminMax } = useRuntimeConfig(event).rateLimit
  if (isAdminApiPath(event.path)) limitRequests(event, 'admin', adminMax)
  else limitRequests(event, 'api', max)
})
