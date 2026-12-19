// OpenAPI 3.1 description of the public API, served by GET /api/openapi.json.
// Card schemas and parameter values come from the shared Zod schemas, so they follow the code.
import { z } from 'zod'
import {
  ATTRIBUTES,
  CARD_TYPES,
  CardInputSchema,
  COLORS,
  PRINT_ID,
  DEFAULT_SORT,
  DON_RARITIES,
  KEYWORDS,
  LANGUAGES,
  RARITIES,
  SPECIAL_RARITIES,
  TIMINGS,
} from '#shared/schemas/card'
import { MAX_LIMIT, SORT_FIELDS } from '#shared/schemas/card-list'
import { RESTRICTION_KINDS } from '#shared/schemas/restrictions'
import { PRODUCT_KINDS } from '#shared/schemas/product'
import { EVENT_STATES } from '#shared/event-state'
import { API_ERROR_CODES } from '#shared/schemas/error'

type Json = Record<string, unknown>

const ref = (name: string): Json => ({ $ref: `#/components/schemas/${name}` })
const json = (schema: Json): Json => ({
  content: { 'application/json': { schema } },
})

/** JSON Schema of the card fields, without the $schema header OpenAPI does not want. */
function cardFieldsSchema(): Json {
  const { $schema: _, ...schema } = z.toJSONSchema(CardInputSchema) as Json
  return schema
}

function withProperties(base: Json, properties: Json): Json {
  return {
    ...base,
    properties: { ...(base.properties as Json), ...properties },
    required: [...(base.required as string[]), ...Object.keys(properties)],
  }
}

const query = (name: string, schema: Json, description: string): Json => ({
  name,
  in: 'query',
  required: false,
  description,
  schema,
})

/**
 * A list parameter: "a,b" (style form, explode false), repeating it works too. Free text,
 * whose values may hold a comma, is a repeated parameter only: "?trait=a&trait=b"
 * (explode true).
 */
const listQuery = (
  name: string,
  items: Json,
  description: string,
  { explode = false } = {},
): Json => ({
  ...query(name, { type: 'array', items }, description),
  style: 'form',
  explode,
})

const PAGINATION = [
  query(
    'page',
    { type: 'integer', minimum: 1, default: 1 },
    'Page number, from 1.',
  ),
  query(
    'limit',
    { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: 20 },
    `Prints per page, at most ${MAX_LIMIT}.`,
  ),
]

const bound = (name: string, description: string): Json =>
  query(name, { type: 'integer', minimum: 0 }, description)

const CARD_FILTERS = [
  query(
    'q',
    { type: 'string', maxLength: 100 },
    'Search in the name, ignoring case, accents and punctuation ("monkey d luffy"), or the start of the card id ("OP01-006", "op01").',
  ),
  listQuery(
    'id',
    { type: 'string', pattern: PRINT_ID.source },
    'These prints only: OP01-006,OP01-006_p1.',
  ),
  listQuery(
    'set',
    { type: 'string', pattern: '^([A-Z]+-\\d{2}|P|TR|WT100)$' },
    'Set codes: the set of the card number (OP17-109_p1 is in OP-17).',
  ),
  query(
    'includeReleased',
    { type: 'boolean', default: false },
    'With set: what came out in those sets instead of their card numbers: the prints of other card numbers released in them (OP17-109_p1 in EB-05), without those of their numbers released in another set. On /api/sets/{code}/cards: every print of the set numbers plus those released in it.',
  ),
  listQuery(
    'event',
    { type: 'string', pattern: '^[A-Z]+(-[A-Z0-9]+)*$' },
    'Event codes: the prizes and packs of a championship season (CS-2024) or a tournament series (TP), or promotion cards sold in boxes (GC). Known events: GET /api/events.',
  ),
  listQuery('type', { enum: [...CARD_TYPES] }, 'Card types.'),
  listQuery(
    'rarity',
    { enum: [...RARITIES, ...DON_RARITIES, ...SPECIAL_RARITIES] },
    'Rarities; the DON!! versions (STANDARD, GOLD...) for DON cards; TROPHY for trophy cards; the special rarities (SP, TR, MANGA, TROPHY) a print has on top of the rarity of its card. Ordinary rarities are an OR; the special ones an AND, with each other and with the others: rarity=SR,SP gives the SP prints of the SR cards.',
  ),
  listQuery(
    'color',
    { enum: [...COLORS] },
    'Cards with at least one of these colors. Once Leader is in type, or L in rarity, Leaders, the only cards with several colors, must have all of them: type=Leader,Character&color=Red,Green gives the red and green Leaders and the red or green Characters.',
  ),
  listQuery(
    'attribute',
    { enum: [...ATTRIBUTES] },
    'Cards with all of these attributes.',
  ),
  listQuery(
    'trait',
    { type: 'string' },
    'Cards with all of these traits, each matched as a trait containing the text, ignoring case. Repeat the parameter for several traits: a comma is part of a name. Known traits: GET /api/traits.',
    { explode: true },
  ),
  query(
    'traitMatch',
    { enum: ['all', 'any'], default: 'all' },
    'With trait: "any" for the cards with at least one of the traits.',
  ),
  listQuery(
    'artist',
    { type: 'string', maxLength: 100 },
    'Cards by an illustrator whose name contains one of these texts, ignoring case. Repeat the parameter for several names: a comma is part of a name ("Aidle Co., Ltd."). Known illustrators: GET /api/artists.',
    { explode: true },
  ),
  listQuery(
    'timing',
    { enum: [...TIMINGS] },
    'Cards with an effect of at least one of these timings; "trigger" also matches the [Trigger] of a card.',
  ),
  listQuery(
    'keyword',
    { enum: [...KEYWORDS] },
    'Cards with at least one of these permanent keywords.',
  ),
  bound('costMin', 'Minimum cost, included; excludes cards without a cost.'),
  bound('costMax', 'Maximum cost, included; excludes cards without a cost.'),
  bound('powerMin', 'Minimum power, included; excludes cards without power.'),
  bound('powerMax', 'Maximum power, included; excludes cards without power.'),
  query(
    'variant',
    { type: 'string', pattern: '^(none|[pr]\\d+)$' },
    '"none" for base prints only, or one variant such as "p1" or "r1".',
  ),
  query(
    'sort',
    { enum: [...SORT_FIELDS], default: DEFAULT_SORT },
    'Sort field; ties are broken by id, cards without the value come last.',
  ),
  query('order', { enum: ['asc', 'desc'], default: 'asc' }, 'Sort order.'),
  query(
    'firstSet',
    { type: 'string', pattern: '^([A-Z]+-\\d{2}|P|TR|WT100)$' },
    'Puts the cards of this set, such as OP-05, before all the others.',
  ),
]

const CODE_PARAM = {
  name: 'code',
  in: 'path',
  required: true,
  description: 'Card number, such as OP01-001 or P-001.',
  schema: { type: 'string', pattern: '^[A-Z]+\\d*-\\d{3,4}$' },
}
const SET_PARAM = {
  name: 'code',
  in: 'path',
  required: true,
  description: 'Set code, such as OP-01, ST-11 or P.',
  schema: { type: 'string', pattern: '^([A-Z]+-\\d{2}|P|TR|WT100)$' },
}

const EVENT_PARAM = {
  name: 'code',
  in: 'path',
  required: true,
  description: 'Event code, such as CS-2024, CS-25-26 or TP.',
  schema: { type: 'string', pattern: '^[A-Z]+(-[A-Z0-9]+)*$' },
}

const SLEEVE_PARAM = {
  name: 'slug',
  in: 'path',
  required: true,
  description: 'Sleeve id, such as sleeve033-enel.',
  schema: { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$' },
}

const ERRORS = {
  '400': { description: 'Invalid parameter.', ...json(ref('Error')) },
  '429': {
    description: 'Too many requests; see Retry-After.',
    ...json(ref('Error')),
  },
}
const NOT_FOUND = { description: 'Not found.', ...json(ref('Error')) }

const curl = (origin: string, path: string): Json => ({
  'x-codeSamples': [
    { lang: 'Shell', label: 'curl', source: `curl "${origin}${path}"` },
  ],
})

export function openApiDocument(origin: string, siteName: string): Json {
  // id first, as the API returns it.
  const fields = cardFieldsSchema()
  const card = {
    ...fields,
    properties: {
      id: {
        type: 'string',
        description:
          'Print id, the card number and the variant: "OP01-001", "OP01-001_p1".',
      },
      ...(fields.properties as Json),
    },
    required: ['id', ...(fields.required as string[])],
  }
  return {
    openapi: '3.1.0',
    info: {
      title: `${siteName} API`,
      version: '1.0.0',
      description:
        'Read-only public API of One Piece Card Game card data. Responses are cached ' +
        'for an hour (ETag, 304) and limited to 120 requests per minute per IP ' +
        '(RateLimit-* headers). Every error answers { error: { code, message, details } }.',
    },
    servers: [{ url: origin }],
    tags: [
      { name: 'Cards', description: 'Prints: search, filters and one card.' },
      { name: 'Traits', description: 'Traits printed on the cards.' },
      { name: 'Artists', description: 'Illustrators of the cards.' },
      { name: 'Sets', description: 'Sets and the prints of a set.' },
      {
        name: 'Events',
        description:
          'Championship seasons, tournament series and their prints.',
      },
      {
        name: 'Restrictions',
        description: 'Banned cards, banned pairs and block rotation.',
      },
      { name: 'Sleeves', description: 'Card sleeves.' },
      {
        name: 'Service',
        description: 'State of the service and this description.',
      },
    ],
    paths: {
      '/api/cards': {
        get: {
          tags: ['Cards'],
          summary: 'List prints',
          operationId: 'listCards',
          description:
            'Every print, filtered, sorted and paginated: by default from the oldest set to the newest (promos last), each card followed by its variants.',
          parameters: [...PAGINATION, ...CARD_FILTERS],
          responses: {
            '200': {
              description: 'One page of prints.',
              ...json(ref('CardList')),
            },
            ...ERRORS,
          },
          ...curl(origin, '/api/cards?color=Red&type=Leader&variant=none'),
        },
      },
      '/api/cards/{code}': {
        get: {
          tags: ['Cards'],
          summary: 'Get a print',
          operationId: 'getCard',
          description:
            'The base print of a card number, or one of its variants.',
          parameters: [
            CODE_PARAM,
            query(
              'variant',
              { type: 'string', pattern: '^[pr]\\d+$' },
              'Variant to return instead of the base print, such as "p1" or "r1".',
            ),
          ],
          responses: {
            '200': { description: 'The print.', ...json(ref('CardDetail')) },
            '404': NOT_FOUND,
            ...ERRORS,
          },
          ...curl(origin, '/api/cards/OP01-001?variant=p1'),
        },
      },
      '/api/sets': {
        get: {
          tags: ['Sets'],
          summary: 'List sets',
          operationId: 'listSets',
          responses: {
            '200': {
              description: 'Every set, by code.',
              ...json({ type: 'array', items: ref('Set') }),
            },
            '429': ERRORS['429'],
          },
          ...curl(origin, '/api/sets'),
        },
      },
      '/api/sets/{code}': {
        get: {
          tags: ['Sets'],
          summary: 'Get a set',
          operationId: 'getSet',
          parameters: [SET_PARAM],
          responses: {
            '200': { description: 'The set.', ...json(ref('Set')) },
            '404': NOT_FOUND,
            ...ERRORS,
          },
          ...curl(origin, '/api/sets/OP-01'),
        },
      },
      '/api/sets/{code}/cards': {
        get: {
          tags: ['Sets'],
          summary: 'List the prints of a set',
          operationId: 'listSetCards',
          description:
            'Same filters, search, sort and pagination as /api/cards; a set parameter is ignored.',
          parameters: [
            SET_PARAM,
            ...PAGINATION,
            ...CARD_FILTERS.filter((p) => p.name !== 'set'),
          ],
          responses: {
            '200': {
              description: 'One page of prints.',
              ...json(ref('CardList')),
            },
            '404': NOT_FOUND,
            ...ERRORS,
          },
          ...curl(origin, '/api/sets/OP-01/cards?sort=power&order=desc'),
        },
      },
      '/api/sets/{code}/products': {
        get: {
          tags: ['Sets'],
          summary: 'List the products of a set',
          operationId: 'listSetProducts',
          description:
            'Products that hold booster packs of the set (double packs, illustration boxes, tins...), newest first; an empty list when it has none.',
          parameters: [SET_PARAM],
          responses: {
            '200': {
              description: 'The products of the set.',
              ...json({ type: 'array', items: ref('Product') }),
            },
            '404': NOT_FOUND,
            ...ERRORS,
          },
          ...curl(origin, '/api/sets/OP-08/products'),
        },
      },
      '/api/events': {
        get: {
          tags: ['Events'],
          summary: 'List events',
          operationId: 'listEvents',
          responses: {
            '200': {
              description: 'Every event, by code.',
              ...json({ type: 'array', items: ref('Event') }),
            },
            '429': ERRORS['429'],
          },
          ...curl(origin, '/api/events'),
        },
      },
      '/api/events/{code}': {
        get: {
          tags: ['Events'],
          summary: 'Get an event',
          operationId: 'getEvent',
          parameters: [EVENT_PARAM],
          responses: {
            '200': { description: 'The event.', ...json(ref('Event')) },
            '404': NOT_FOUND,
            ...ERRORS,
          },
          ...curl(origin, '/api/events/CS-2024'),
        },
      },
      '/api/events/{code}/cards': {
        get: {
          tags: ['Events'],
          summary: 'List the prints of an event',
          operationId: 'listEventCards',
          description:
            'Same filters, search, sort and pagination as /api/cards; an event parameter is ignored.',
          parameters: [
            EVENT_PARAM,
            ...PAGINATION,
            ...CARD_FILTERS.filter((p) => p.name !== 'event'),
            {
              name: 'pack',
              in: 'query',
              description:
                'Only the prints of this pack of the event (a name from its packs); 400 for a pack it does not have.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'One page of prints.',
              ...json(ref('CardList')),
            },
            '404': NOT_FOUND,
            ...ERRORS,
          },
          ...curl(origin, '/api/events/CS-2024/cards'),
        },
      },
      '/api/sleeves': {
        get: {
          tags: ['Sleeves'],
          summary: 'List sleeves',
          operationId: 'listSleeves',
          description: 'Every card sleeve, newest first (unknown dates last).',
          responses: {
            '200': {
              description: 'The sleeves.',
              ...json({ type: 'array', items: ref('Sleeve') }),
            },
            ...ERRORS,
          },
          ...curl(origin, '/api/sleeves'),
        },
      },
      '/api/sleeves/{slug}': {
        get: {
          tags: ['Sleeves'],
          summary: 'Get a sleeve',
          operationId: 'getSleeve',
          description: 'One sleeve, by its slug.',
          parameters: [SLEEVE_PARAM],
          responses: {
            '200': { description: 'The sleeve.', ...json(ref('Sleeve')) },
            '404': NOT_FOUND,
            ...ERRORS,
          },
          ...curl(origin, '/api/sleeves/sleeve033-enel'),
        },
      },
      '/api/traits': {
        get: {
          tags: ['Traits'],
          summary: 'List traits',
          operationId: 'listTraits',
          description:
            'Every trait printed on a card, sorted, for suggestions in a trait filter.',
          responses: {
            '200': {
              description: 'The traits.',
              ...json({ type: 'array', items: { type: 'string' } }),
            },
            '429': ERRORS['429'],
          },
          ...curl(origin, '/api/traits'),
        },
      },
      '/api/artists': {
        get: {
          tags: ['Artists'],
          summary: 'List illustrators',
          operationId: 'listArtists',
          description:
            'Every illustrator credited on a card, sorted, for suggestions in an illustrator filter.',
          responses: {
            '200': {
              description: 'The illustrators.',
              ...json({ type: 'array', items: { type: 'string' } }),
            },
            '429': ERRORS['429'],
          },
          ...curl(origin, '/api/artists'),
        },
      },
      '/api/restrictions/banlist': {
        get: {
          tags: ['Restrictions'],
          summary: 'Banlist',
          operationId: 'listBanlist',
          description:
            'The official banlist: restrictions in force first, newest first, then lifted ones for the history. A restriction applies to every print of its card numbers.',
          responses: {
            '200': {
              description: 'Every restriction, current and lifted.',
              ...json({ type: 'array', items: ref('Restriction') }),
            },
            '429': ERRORS['429'],
          },
          ...curl(origin, '/api/restrictions/banlist'),
        },
      },
      '/api/restrictions/blocks': {
        get: {
          tags: ['Restrictions'],
          summary: 'Block rotation',
          operationId: 'getBlocks',
          description:
            'The blocks allowed in the current Standard Regulation season, and the cards that stay legal once their block has left. Computed from the date and the block printed on each card. The Extra Regulation allows every block.',
          responses: {
            '200': {
              description: 'The current season, its blocks and the exceptions.',
              ...json(ref('BlockRotation')),
            },
            '429': ERRORS['429'],
          },
          ...curl(origin, '/api/restrictions/blocks'),
        },
      },
      '/api/health': {
        get: {
          tags: ['Service'],
          summary: 'Service health',
          operationId: 'getHealth',
          description:
            'For monitoring: 200 when the API and its database answer, 503 otherwise. Never cached.',
          responses: {
            '200': { description: 'Healthy.', ...json(ref('Health')) },
            '503': {
              description: 'Database unreachable.',
              ...json(ref('Health')),
            },
          },
          ...curl(origin, '/api/health'),
        },
      },
      '/api/openapi.json': {
        get: {
          tags: ['Service'],
          summary: 'This document',
          operationId: 'getOpenApi',
          responses: { '200': { description: 'OpenAPI 3.1 document.' } },
          ...curl(origin, '/api/openapi.json'),
        },
      },
    },
    components: {
      schemas: {
        Card: card,
        CardDetail: withProperties(card, {
          variants: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Variants of the same card number, base print excluded.',
          },
          prints: {
            type: 'array',
            description:
              'Every print of the card number, base first: id, variant, rarity (version for a DON!!), special rarities, language, and the languages it has an image in.',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                artVariant: { type: ['string', 'null'] },
                rarity: { type: 'string' },
                specialRarities: {
                  type: 'array',
                  items: { enum: [...SPECIAL_RARITIES] },
                },
                language: { enum: [...LANGUAGES] },
                imageLanguages: {
                  type: 'array',
                  items: { enum: [...LANGUAGES] },
                },
              },
              required: [
                'id',
                'artVariant',
                'rarity',
                'specialRarities',
                'language',
                'imageLanguages',
              ],
            },
          },
        }),
        CardList: {
          type: 'object',
          properties: {
            data: { type: 'array', items: ref('Card') },
            meta: {
              type: 'object',
              properties: {
                page: { type: 'integer' },
                limit: { type: 'integer' },
                total: {
                  type: 'integer',
                  description: 'Prints matching the filters.',
                },
              },
              required: ['page', 'limit', 'total'],
            },
          },
          required: ['data', 'meta'],
        },
        Set: {
          type: 'object',
          properties: {
            code: { type: 'string' },
            name: {
              type: ['string', 'null'],
              description: 'Product name on the official list.',
            },
            cardCount: {
              type: 'integer',
              description: 'Prints of the set card numbers, variants included.',
            },
            releasedCount: {
              type: 'integer',
              description:
                'Prints that came out in the set: cardCount plus the alternate arts and reprints of other card numbers released in it (what includeReleased=true lists on /api/sets/{code}/cards).',
            },
            productCount: {
              type: 'integer',
              description:
                'Products holding booster packs of the set (double packs, illustration boxes...), listed by /api/sets/{code}/products.',
            },
            releasedAt: {
              type: ['string', 'null'],
              format: 'date',
              description: 'English release date; null if unknown (promos).',
            },
            image: {
              type: ['string', 'null'],
              description:
                'Path of the product image, such as /images/sets/OP-01.webp, or of a card for the promos (/images/cards/en/P-033.webp); null if there is none.',
            },
          },
          required: [
            'code',
            'name',
            'cardCount',
            'releasedCount',
            'productCount',
            'releasedAt',
            'image',
          ],
        },
        Event: {
          type: 'object',
          properties: {
            code: { type: 'string' },
            kind: {
              enum: ['TOURNAMENT', 'PRODUCT'],
              description:
                'TOURNAMENT: a championship season or a tournament series. PRODUCT: promotion cards sold in boxes or collections.',
            },
            name: {
              type: 'string',
              description:
                'Name of the season or the tournament series: "Championship -25-26-", "Treasure Cups".',
            },
            startDate: {
              type: ['string', 'null'],
              format: 'date',
              description: 'First day; null while unknown.',
            },
            endDate: {
              type: ['string', 'null'],
              format: 'date',
              description: 'Last day, included; null while unknown.',
            },
            state: {
              enum: [...EVENT_STATES, null],
              description:
                'Computed from the dates on the day of the request; null while a date is unknown.',
            },
            location: {
              type: ['string', 'null'],
              description:
                'Where it takes place; null for a season played in many places.',
            },
            cardCount: {
              type: 'integer',
              description:
                'Prints that are prizes or packs of the event, variants included.',
            },
            image: {
              type: ['string', 'null'],
              description:
                'Path of the official poster, such as /images/events/CS-2024.webp; null if there is none.',
            },
            packs: {
              type: 'array',
              description:
                'Its packs, shown as tabs, with their prints (filter: ?pack=<name> on its cards); empty for an event shown as one list.',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  from: {
                    type: 'array',
                    items: { type: 'string' },
                    description:
                      'The obtainedFrom values of its prints, as on the cards.',
                  },
                  cardCount: { type: 'integer' },
                  image: {
                    type: ['string', 'null'],
                    description:
                      'Path of its visual, such as /images/events/CS-26-27-S1.webp; null if there is none.',
                  },
                  startDate: {
                    type: ['string', 'null'],
                    format: 'date',
                    description:
                      'First day of a stage of the event (a season, an anniversary); null for a plain pack.',
                  },
                  endDate: {
                    type: ['string', 'null'],
                    format: 'date',
                    description:
                      'Last day of that stage, included; null for a plain pack.',
                  },
                  releasedAt: {
                    type: ['string', 'null'],
                    description:
                      'Release day of a pack that is a product (a box, a release event), or its month alone (2024-06); null otherwise.',
                  },
                  state: {
                    enum: [...EVENT_STATES, null],
                    description:
                      'State of that stage, computed like the event state.',
                  },
                },
                required: [
                  'name',
                  'from',
                  'cardCount',
                  'releasedAt',
                  'image',
                  'startDate',
                  'endDate',
                  'state',
                ],
              },
            },
          },
          required: [
            'code',
            'kind',
            'name',
            'startDate',
            'endDate',
            'state',
            'location',
            'cardCount',
            'image',
            'packs',
          ],
        },
        Product: {
          type: 'object',
          properties: {
            slug: {
              type: 'string',
              description: 'Id of the product, from its official page: "dp01".',
            },
            name: { type: 'string', description: 'Name as published.' },
            kind: { enum: [...PRODUCT_KINDS] },
            releasedAt: {
              type: ['string', 'null'],
              format: 'date',
              description: 'English release date; null if unknown.',
            },
            price: {
              type: ['string', 'null'],
              description: 'Suggested retail price as published, "USD 9.99".',
            },
            contents: {
              type: 'string',
              description: 'What the box holds, in French.',
            },
            sets: {
              type: 'array',
              items: { type: 'string' },
              description: 'Every set it holds booster packs of.',
            },
            sourceUrl: {
              type: 'string',
              description: 'Official product page.',
            },
            image: {
              type: ['string', 'null'],
              description:
                'Path of the image, such as /images/products/dp01.webp; null if there is none.',
            },
          },
          required: [
            'slug',
            'name',
            'kind',
            'releasedAt',
            'price',
            'contents',
            'sets',
            'sourceUrl',
            'image',
          ],
        },
        Sleeve: {
          type: 'object',
          properties: {
            slug: {
              type: 'string',
              description: 'Id of the sleeve: "sleeve033-enel".',
            },
            name: { type: 'string' },
            character: {
              type: ['string', 'null'],
              description:
                'Who or what the art shows, such as "Enel" or "Alabasta"; null for a plain sleeve.',
            },
            releasedAt: {
              type: ['string', 'null'],
              format: 'date',
              description: 'English release date; null if unknown.',
            },
            obtainedFrom: {
              type: 'array',
              items: { type: 'string' },
              description:
                'Where it comes from: the sleeve product, a starter deck, an event...',
            },
            sourceUrl: {
              type: ['string', 'null'],
              description: 'Official product page; null if unknown.',
            },
            image: {
              type: ['string', 'null'],
              description:
                'Path of the art, such as /images/sleeves/sleeve033-enel.webp; null if there is none.',
            },
            card: {
              type: ['string', 'null'],
              description:
                'Id of the highest print of the character, such as "OP15-118_p2"; null if no card has that name.',
            },
          },
          required: [
            'slug',
            'name',
            'character',
            'releasedAt',
            'obtainedFrom',
            'sourceUrl',
            'image',
            'card',
          ],
        },
        BlockRotation: {
          type: 'object',
          properties: {
            season: {
              type: 'object',
              description: 'The current season, from April 1 to March 31.',
              properties: {
                from: { type: 'string', format: 'date' },
                until: { type: 'string', format: 'date' },
                blocks: {
                  type: 'array',
                  description: 'Block numbers allowed, on top of X.',
                  items: { type: 'integer' },
                },
              },
              required: ['from', 'until', 'blocks'],
            },
            blocks: {
              type: 'array',
              description:
                'Every block up to this season, with its sets (reprint sets excluded).',
              items: {
                type: 'object',
                properties: {
                  block: { type: 'integer' },
                  allowedUntil: { type: 'string', format: 'date' },
                  sets: { type: 'array', items: { type: 'string' } },
                },
                required: ['block', 'allowedUntil', 'sets'],
              },
            },
            exceptions: {
              type: 'array',
              description:
                'Cards legal whatever block they print; every print of the number counts.',
              items: {
                type: 'object',
                properties: {
                  code: { type: 'string' },
                  name: { type: ['string', 'null'] },
                  type: { enum: [...CARD_TYPES, null] },
                  colors: { type: 'array', items: { enum: [...COLORS] } },
                  block: {
                    type: 'string',
                    description: 'Oldest block it prints.',
                  },
                  treatedAs: {
                    type: 'string',
                    description:
                      'Block it counts as: X never rotates, a number leaves with that block.',
                  },
                },
                required: [
                  'code',
                  'name',
                  'type',
                  'colors',
                  'block',
                  'treatedAs',
                ],
              },
            },
          },
          required: ['season', 'blocks', 'exceptions'],
        },
        Restriction: {
          type: 'object',
          properties: {
            kind: {
              enum: [...RESTRICTION_KINDS],
              description:
                'BANNED: not allowed in a deck; RESTRICTED: at most maxCopies copies; PAIR: the two cards cannot share a deck.',
            },
            cards: {
              type: 'array',
              description:
                'The card, or the two cards of a PAIR, described by their base print; name and type are null for a number not in the database.',
              items: {
                type: 'object',
                properties: {
                  code: { type: 'string' },
                  name: { type: ['string', 'null'] },
                  type: { enum: [...CARD_TYPES, null] },
                  colors: { type: 'array', items: { enum: [...COLORS] } },
                },
                required: ['code', 'name', 'type', 'colors'],
              },
            },
            maxCopies: {
              type: ['integer', 'null'],
              description: 'RESTRICTED only: the copies allowed.',
            },
            effectiveFrom: {
              type: 'string',
              format: 'date',
              description: 'English (global) effective date.',
            },
            liftedAt: {
              type: ['string', 'null'],
              format: 'date',
              description: 'Date it was lifted; null while in force.',
            },
            sourceUrl: {
              type: ['string', 'null'],
              description: 'Official notice.',
            },
          },
          required: [
            'kind',
            'cards',
            'maxCopies',
            'effectiveFrom',
            'liftedAt',
            'sourceUrl',
          ],
        },
        Health: {
          type: 'object',
          properties: {
            status: { enum: ['ok', 'error'] },
            database: { enum: ['ok', 'unreachable'] },
          },
          required: ['status', 'database'],
        },
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { enum: [...API_ERROR_CODES] },
                message: { type: 'string' },
                details: {
                  type: ['array', 'null'],
                  items: {
                    type: 'object',
                    properties: {
                      path: { type: 'string' },
                      message: { type: 'string' },
                    },
                    required: ['path', 'message'],
                  },
                },
              },
              required: ['code', 'message', 'details'],
            },
          },
          required: ['error'],
        },
      },
    },
  }
}
