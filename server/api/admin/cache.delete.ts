// DELETE /api/admin/cache: forget every cached API response (admin token required), for
// instance after `npm run seed`, which writes to the database without the server.
export default defineEventHandler(async (): Promise<{ cleared: number }> => ({
  cleared: await clearApiCache(),
}))
