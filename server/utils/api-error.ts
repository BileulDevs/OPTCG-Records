import type { H3Error } from 'h3'
import type { ApiErrorBody, ApiErrorCode } from '#shared/schemas/error'

const CODES: Record<number, ApiErrorCode> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  429: 'RATE_LIMITED',
}

interface Issue {
  path: PropertyKey[]
  message: string
}

/** Zod issues carried by h3 validation errors (getValidatedQuery and friends). */
function issuesOf(data: unknown): Issue[] | null {
  const issues = (data as { issues?: unknown } | undefined)?.issues
  return Array.isArray(issues) ? (issues as Issue[]) : null
}

/** Status and body of an API error; a 500 never exposes its internal message. */
export function toApiError(error: H3Error): {
  status: number
  body: ApiErrorBody
} {
  const status = error.statusCode >= 400 ? error.statusCode : 500
  if (status >= 500) {
    return {
      status,
      body: {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error',
          details: null,
        },
      },
    }
  }
  const issues = issuesOf(error.data)
  return {
    status,
    body: {
      error: {
        code: CODES[status] ?? 'CLIENT_ERROR',
        message: issues ? 'Invalid request parameters' : error.message,
        details: issues
          ? issues.map((i) => ({
              path: i.path.map(String).join('.'),
              message: i.message,
            }))
          : null,
      },
    },
  }
}
