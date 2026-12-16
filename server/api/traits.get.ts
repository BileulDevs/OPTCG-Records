export default defineEventHandler((): Promise<string[]> =>
  distinctValues('traits'),
)
