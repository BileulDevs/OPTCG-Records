import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: { NUXT_PUBLIC_SITE_NAME: 'Test site' },
})

describe('server setup', () => {
  it('serves the app over HTTP', async () => {
    const html = await $fetch<string>('/')
    expect(html).toContain('<!DOCTYPE html>')
  })

  it('renders the home page with a search form sent to /cards', async () => {
    const html = await $fetch<string>('/')
    expect(html).toMatch(/<html\s+lang="en-US"/)
    expect(html).toMatch(/<form[^>]*action="\/cards"[^>]*method="get"/)
    expect(html).toMatch(/<input[^>]*name="q"/)
  })
})

describe('security headers', () => {
  it.each(['/', '/cards', '/api/sets', '/robots.txt', '/nope'])(
    'are sent on %s',
    async (path) => {
      const { headers } = await fetch(path)
      expect(headers.get('x-content-type-options')).toBe('nosniff')
      expect(headers.get('x-frame-options')).toBe('DENY')
      // Nitro's error handler sends the stricter no-referrer on error pages.
      expect(headers.get('referrer-policy')).toMatch(
        /^(strict-origin-when-cross-origin|no-referrer)$/,
      )
      expect(headers.get('strict-transport-security')).toBe('max-age=31536000')
      expect(headers.get('permissions-policy')).toContain('camera=()')
      expect(headers.get('content-security-policy')).toContain(
        "frame-ancestors 'none'",
      )
    },
  )
})

describe('accessibility basics', () => {
  it('offers a skip link to the main content and labels the navigation', async () => {
    const html = await $fetch<string>('/')
    expect(html).toContain('href="#main"')
    expect(html).toContain('id="main"')
    expect(html).toContain('aria-label="Main navigation"')
  })

  it('names the generic 404 page in the visitor’s language', async () => {
    const html = await $fetch<string>('/nope', {
      headers: { accept: 'text/html', 'accept-language': 'fr-FR,fr;q=0.9' },
      ignoreResponseError: true,
    })
    // Nuxt's own message stays in the serialized error payload, not in the page.
    expect(html).toContain('<title>Page introuvable · Test site</title>')
    expect(html).toMatch(/<h1[^>]*>Page introuvable<\/h1>/)
  })
})

describe('interface language', () => {
  it('follows the browser language on a first visit', async () => {
    const html = await $fetch<string>('/', {
      headers: { 'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8' },
    })
    expect(html).toMatch(/<html\s+lang="fr-FR"/)
    expect(html).toContain('aria-label="Navigation principale"')
    expect(html).toContain('content="fr_FR"')
    expect(html).toMatch(/<option value="fr" selected/)
  })

  it('falls back to English for a language the site does not have', async () => {
    const html = await $fetch<string>('/', {
      headers: { 'accept-language': 'de-DE,de;q=0.9' },
    })
    expect(html).toMatch(/<html\s+lang="en-US"/)
    expect(html).toContain('Every card,')
  })

  it('keeps the language picked on the site over the browser’s', async () => {
    const html = await $fetch<string>('/cards', {
      headers: { 'accept-language': 'en-US', cookie: 'i18n_locale=fr' },
    })
    expect(html).toContain(
      '<title>Liste des cartes ONE PIECE Card Game · Test site</title>',
    )
  })
})

describe('page /about', () => {
  it('states the non-affiliation, the API terms and what is kept of IP addresses', async () => {
    const html = await $fetch<string>('/about', {
      headers: { 'accept-language': 'fr' },
    })
    expect(html).toContain('<title>À propos · Test site</title>')
    expect(html).toContain('ni affilié, ni approuvé')
    expect(html).toContain('ONE PIECE CARD GAME © Bandai')
    expect(html).toContain('sans garantie de disponibilité')
    expect(html).toContain('n&#39;est jamais écrit sur disque')
    expect(html).toContain('un journal séparé note les erreurs')
    expect(html).toContain('i18n_locale')
    expect(html).toContain('href="/about"')
  })
})
