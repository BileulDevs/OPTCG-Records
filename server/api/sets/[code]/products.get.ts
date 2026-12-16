import type { ProductResponse } from '#shared/schemas/product'

export default defineEventHandler(async (event): Promise<ProductResponse[]> => {
  const set = await getSetOr404(event)
  return listSetProducts(set.code)
})
