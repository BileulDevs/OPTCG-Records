// GET /api/cards/:code[?variant=p1]: a print by card number, the base print by default.
import { z } from 'zod'
import { comparePrints } from '#shared/card-data'
import {
  ArtVariantSchema,
  CardCodeSchema,
  type CardResponse,
} from '#shared/schemas/card'

const ParamsSchema = z.object({ code: CardCodeSchema })
const QuerySchema = z.object({ variant: ArtVariantSchema.optional() })

export default defineEventHandler(async (event): Promise<CardResponse> => {
  const { code } = await getValidatedRouterParams(event, ParamsSchema.parse)
  const { variant } = await getValidatedQuery(event, QuerySchema.parse)

  const prints = await prisma.card.findMany({
    where: { code },
    include: CARD_INCLUDE,
  })
  const print = prints.find((p) => p.artVariant === (variant ?? null))
  if (!print) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Not Found',
      message: variant
        ? `Card ${code} has no variant ${variant}`
        : `Card ${code} not found`,
    })
  }

  // By language, base print first, then the variants in their natural order (p2 before p10).
  const ordered = [...prints].sort(comparePrints)
  const config = useRuntimeConfig(event)
  const dir = print.type === 'DON' ? config.donImagesDir : config.imagesDir
  return {
    ...toCardItem(print),
    variants: ordered.flatMap((p) => (p.artVariant ? [p.artVariant] : [])),
    characters: charactersWith(await allCharacters(), 'codes', code),
    // Through toCardItem, like the print shown: checked by the schema, not cast.
    prints: ordered.map((p) => {
      const { id, artVariant, rarity, specialRarities, language, image } =
        toCardItem(p)
      const languages = imageLanguages(dir, id)
      return {
        id,
        artVariant,
        rarity,
        specialRarities,
        language,
        image,
        imageLanguages: languages,
        images: Object.fromEntries(
          languages.map((lang) => [lang, cardImage(id, lang)]),
        ),
      }
    }),
  }
})
