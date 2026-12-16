interface OpenApiParameter {
  name: string
  in: 'query' | 'path'
  description?: string
  schema?: {
    type?: string
    enum?: string[]
    items?: { enum?: string[]; type?: string }
    minimum?: number
    maximum?: number
    default?: unknown
  }
}

export interface OpenApiDocument {
  servers: { url: string }[]
  paths: Record<
    string,
    {
      get: {
        summary: string
        description?: string
        parameters?: OpenApiParameter[]
        'x-codeSamples'?: { source: string }[]
      }
    }
  >
}

export interface ApiRoute {
  path: string
  /** Fragment id built from the path: "/api/cards/{code}" → "api-cards-code". */
  anchor: string
  summary: string
  description?: string
  parameters: {
    name: string
    in: 'query' | 'path'
    description: string
    values: string
  }[]
  example: string
  exampleUrl: string
}

/** vue-i18n's t(), passed in so these stay plain functions. */
type Translate = (key: string, named?: Record<string, unknown>) => string

/**
 * Allowed values of a parameter in one short line: its enum ("asc, desc"), or its type
 * with its bounds and default ("integer 1–100 (default 20)").
 */
export function parameterValues(
  schema: OpenApiParameter['schema'],
  t: Translate,
): string {
  if (!schema) return ''
  const list = schema.enum ?? schema.items?.enum
  if (list) return list.join(', ')
  const type = schema.items?.type
    ? t('api.route.listOf', { type: schema.items.type })
    : (schema.type ?? '')
  const { minimum: min, maximum: max } = schema
  const range =
    min !== undefined && max !== undefined
      ? ` ${min}–${max}`
      : min !== undefined
        ? ` ≥ ${min}`
        : ''
  const fallback =
    schema.default !== undefined
      ? ` (${t('api.route.default', { value: schema.default })})`
      : ''
  return `${type}${range}${fallback}`.trim()
}

export function apiRoutes(doc: OpenApiDocument, t: Translate): ApiRoute[] {
  return Object.entries(doc.paths).map(([path, { get }]) => {
    const example = get['x-codeSamples']?.[0]?.source ?? ''
    return {
      path,
      anchor: path.replace(/[^a-z]+/gi, '-').replace(/^-|-$/g, ''),
      summary: get.summary,
      description: get.description,
      parameters: (get.parameters ?? []).map((p) => ({
        name: p.name,
        in: p.in,
        description: p.description ?? '',
        values: parameterValues(p.schema, t),
      })),
      example,
      exampleUrl: example.match(/"([^"]+)"/)?.[1] ?? '',
    }
  })
}
