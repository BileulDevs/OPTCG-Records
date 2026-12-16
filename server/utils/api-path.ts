export function isApiPath(path: string): boolean {
  return /^\/api(\/|\?|$)/.test(path)
}

export function isAdminApiPath(path: string): boolean {
  return /^\/api\/admin(\/|\?|$)/.test(path)
}
