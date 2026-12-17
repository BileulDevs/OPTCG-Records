/** Every code an API error can carry; the OpenAPI document lists the same ones. */
export const API_ERROR_CODES = [
  'BAD_REQUEST',
  'UNAUTHORIZED',
  'NOT_FOUND',
  'METHOD_NOT_ALLOWED',
  'RATE_LIMITED',
  'CLIENT_ERROR',
  'INTERNAL_ERROR',
] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

/** Body of every API error: { error: { code, message, details } }. */
export interface ApiErrorBody {
  error: {
    code: ApiErrorCode
    message: string
    /** Invalid parameters for a 400; null otherwise. */
    details: { path: string; message: string }[] | null
  }
}
