// Nitro error handler for /api: every error answers { error: { code, message, details } }.
// The cause of a 500 is only logged, by server/plugins/logs.ts.
// Other paths fall through to Nuxt's error page (see the nitro:config hook in nuxt.config.ts).
import { send, setResponseHeader, setResponseStatus } from 'h3'
import { defineNitroErrorHandler } from 'nitropack/runtime'
import { isApiPath } from './utils/api-path'
import { toApiError } from './utils/api-error'

export default defineNitroErrorHandler((error, event) => {
  if (!isApiPath(event.path)) return
  const { status, body } = toApiError(error)
  setResponseStatus(event, status)
  setResponseHeader(event, 'Content-Type', 'application/json')
  return send(event, JSON.stringify(body))
})
