import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import {
  createPage,
  fetch,
  setup,
  url,
  type NuxtPage,
} from '@nuxt/test-utils/e2e'
import type { Locator, Page } from 'playwright-core'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'
import {
  createTestClient,
  loadFixtures,
  serverEnv,
  TEST_ADMIN_TOKEN,
} from '../db/helpers'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: serverEnv(),
  browser: true,
})

const prisma = createTestClient()
const clearApiCache = () =>
  fetch('/api/admin/cache', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
  })
beforeAll(async () => {
  await loadFixtures(prisma, {
    sleeves: [
      { slug: 'sleeve033-enel', name: 'Sleeves – Enel', obtainedFrom: [] },
      ...[
        ['sleeve-kawamatsu', 'Kawamatsu'],
        ['sleeve-otama', 'Otama'],
        ['sleeve-otama-2', 'Otama'],
      ].map(([slug, character]) => ({
        slug: slug!,
        name: slug!,
        character,
        obtainedFrom: [],
      })),
    ],
    banlist: [
      {
        kind: 'PAIR',
        cardCodes: ['OP01-001', 'ST11-005'],
        effectiveFrom: '2026-11-27',
      },
    ],
  })
  // The server was started, and its home page read, on an empty database.
  await clearApiCache()
})
afterAll(() => prisma.$disconnect())

/** The serious and critical WCAG A/AA violations of the page, as "rule: target" lines. */
async function axeViolations(page: NuxtPage): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page: page as Page })
    .setLegacyMode(true) // shortcut: no cross-origin iframe check; createPage's default context cannot open the extra page axe needs
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .flatMap((v) =>
      v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.failureSummary}`),
    )
}

const english = { locale: 'en-US', reducedMotion: 'reduce' as const }

const phone = {
  ...english,
  viewport: { width: 390, height: 700 },
  hasTouch: true,
  isMobile: true,
}

/** Moves a finger from the middle of an element, and leaves it on the screen. */
async function swipe(
  page: NuxtPage,
  element: Locator,
  { dx, dy, hold }: { dx: number; dy: number; hold?: number },
) {
  const box = (await element.boundingBox())!
  const touch = await (page as Page).context().newCDPSession(page as Page)
  const send = (type: 'touchStart' | 'touchMove', share: number) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [
        {
          x: box.x + box.width / 2 + dx * share,
          y: box.y + box.height / 2 + dy * share,
        },
      ],
    })
  // Sent together unless held: a slow machine must not turn a swipe into a hold.
  const start = send('touchStart', 0)
  if (hold) await start.then(() => page.waitForTimeout(hold))
  await Promise.all([start, send('touchMove', 0.1)])
  for (let i = 2; i <= 10; i++) await send('touchMove', i / 10)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)))
}

describe('smoke journeys', () => {
  it('home page', async () => {
    const page = await createPage('/', english)
    await expect(page.getByRole('heading', { level: 1 }).count()).resolves.toBe(
      1,
    )
    expect(await axeViolations(page)).toEqual([])
  })

  it('turns the latest cards of the home page by dragging, without opening one', async () => {
    const page = await createPage('/', english)
    const fan = page.locator('#new-cards')
    const front = page.locator('#new-cards + div p')
    const first = await front.innerText()
    await fan.scrollIntoViewIfNeeded()
    const { x, y, width, height } = (await fan.boundingBox())!
    const [centerX, centerY] = [x + width / 2, y + height / 2]
    await page.mouse.move(centerX, centerY)
    await page.mouse.down()
    await page.mouse.move(centerX - width * 0.4, centerY, { steps: 5 })
    await page.mouse.up()
    await expect.poll(() => front.innerText()).not.toBe(first)
    expect(new URL(page.url()).pathname).toBe('/')
    await page
      .getByRole('button', { name: 'Previous card', exact: true })
      .click()
    await expect.poll(() => front.innerText()).toBe(first)
    // With reduced motion, the site draws a change one frame late: the click would hit the old card.
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    )
    await fan.click()
    await page.waitForURL(/\/cards\//)
  })

  it.each([
    { gesture: 'scrolls past them', dx: -60, dy: -200, turns: false },
    { gesture: 'turns them at a slant', dx: -120, dy: -150, turns: true },
  ])(
    'the latest cards of the home page: a finger $gesture',
    async ({ dx, dy, turns }) => {
      const page = await createPage('/', phone)
      const fan = page.locator('#new-cards')
      const front = page.locator('#new-cards + div p')
      const first = await front.innerText()
      await fan.scrollIntoViewIfNeeded()
      const start = await page.evaluate(() => scrollY)
      await swipe(page, fan, { dx, dy })
      const scrolled = (await page.evaluate(() => scrollY)) - start
      if (turns) {
        expect(scrolled).toBe(0)
        expect(await front.innerText()).not.toBe(first)
      } else {
        expect(scrolled).toBeGreaterThan(100)
        expect(await front.innerText()).toBe(first)
      }
    },
  )

  it('filters the cards by color and rarity', async () => {
    const page = await createPage('/cards', english)
    await page.getByRole('checkbox', { name: 'Red' }).check({ force: true })
    await page.waitForURL(/color=Red/)
    // The green card leaving the grid: the form is re-rendered from the new query.
    await page.getByText('Kawamatsu').waitFor({ state: 'detached' })
    await page
      .getByRole('checkbox', { name: 'UC', exact: true })
      .check({ force: true })
    await page.waitForURL(/rarity=UC/)
    await page.getByText('Roronoa Zoro').first().waitFor({ state: 'detached' })
    await page.getByText('Otama').first().waitFor()
    expect(await axeViolations(page)).toEqual([])
  })

  it('keeps a sort in the address only once it is picked', async () => {
    const page = await createPage('/cards', english)
    const sort = page.locator('#filter-sort')
    const order = page.locator('#filter-order')
    const shows = async (search: string, sorting: string) => {
      await page.waitForURL((address) => address.search === search)
      await expect
        .poll(async () => [await sort.inputValue(), await order.inputValue()])
        .toEqual(sorting.split(' '))
    }
    await shows('', 'added desc')
    await page.locator('#filter-set').selectOption('OP-02')
    await shows('?set=OP-02&includeReleased=true', 'release asc')
    await page.locator('#filter-set').selectOption('')
    await shows('', 'added desc')
    await order.selectOption('asc')
    await shows('?order=asc', 'added asc')
    await page.getByRole('link', { name: 'Reset' }).click()
    await shows('', 'added desc')
    await sort.selectOption('name')
    await shows('?sort=name', 'name asc')
    await order.selectOption('desc')
    await shows('?sort=name&order=desc', 'name desc')
  })

  it('shows a card and switches to another print', async () => {
    const page = await createPage('/cards/OP01-001', english)
    const prints = page.locator('section[aria-labelledby="variants-title"]')
    await prints.getByRole('link', { name: /OP01-001_p1/ }).click()
    await page.waitForURL(/variant=p1/)
    await prints
      .locator('a[aria-current="page"]', { hasText: 'OP01-001_p1' })
      .waitFor()
    expect(await axeViolations(page)).toEqual([])
  })

  it.each([
    { gesture: 'scrolls past the card', dx: -20, dy: -200, turns: false },
    { gesture: 'turns the card sideways', dx: -120, dy: 0, turns: true },
    { gesture: 'turns the card at a slant', dx: -120, dy: -150, turns: true },
    { gesture: 'tilts the held card', dx: 0, dy: -150, hold: 250, turns: true },
  ])('a finger $gesture', async ({ dx, dy, hold, turns }) => {
    const page = await createPage('/cards/OP01-001', phone)
    const stage = page.getByRole('img', { name: /Roronoa Zoro/ }).first()
    await page.waitForFunction(() =>
      document
        .querySelector<HTMLElement>('[role=img] > div')
        ?.style.transform.startsWith('rotateX(0deg) rotateY(0deg)'),
    )
    await swipe(page, stage, { dx, dy, hold })

    const transform = await stage
      .locator('> div')
      .evaluate((el) => el.style.transform)
    const [x, y] = [...transform.matchAll(/rotate[XY]\((.+?)deg/g)].map((m) =>
      Math.abs(Number(m[1])),
    )
    const angle = Math.max(x!, y!)
    const scrolled = await page.evaluate(() => scrollY)
    if (turns) {
      expect(scrolled).toBe(0)
      expect(angle).toBeGreaterThan(30)
    } else {
      expect(scrolled).toBeGreaterThan(100)
      expect(angle).toBe(0)
    }
  })

  it('shows the cards of a set', async () => {
    const page = await createPage('/sets/OP-02', english)
    await page
      .getByRole('link', { name: /OP02-068/ })
      .first()
      .waitFor()
    expect(await axeViolations(page)).toEqual([])
  })

  it('switches a set to the versions released elsewhere', async () => {
    const page = await createPage('/sets/OP-01', english)
    const reprint = page.getByRole('link', { name: /OP01-006_r1/ })
    const toggle = page.getByRole('checkbox', { name: /released elsewhere/ })
    await page
      .getByRole('link', { name: /OP01-006/ })
      .first()
      .waitFor()
    expect(await reprint.count()).toBe(0)
    await toggle.focus()
    await page.keyboard.press('Space')
    await reprint.first().waitFor()
    expect(await toggle.isChecked()).toBe(true)
    expect(await axeViolations(page)).toEqual([])
    await page.keyboard.press('Space')
    await reprint.first().waitFor({ state: 'detached' })
  })

  it('finds a character, then comes back to it from one of its cards', async () => {
    const page = await createPage('/characters', {
      ...english,
      viewport: { width: 320, height: 800 },
    })
    expect(await axeViolations(page)).toEqual([])
    await page.getByRole('searchbox', { name: 'Name' }).fill('zoro')
    await page.getByText('1 character', { exact: true }).waitFor()
    await page.getByRole('link', { name: 'From A to Z' }).click()
    await page.waitForURL(/\/characters\/a-z\?q=zoro$/)
    await page.getByRole('heading', { name: 'R', exact: true }).waitFor()
    expect(await axeViolations(page)).toEqual([])
    await page.getByRole('link', { name: 'Gallery' }).click()
    await page.waitForURL(/\/characters\?q=zoro$/)
    await page.getByRole('link', { name: /Zoro/ }).click()
    await page.waitForURL(/\/characters\/roronoa-zoro$/)
    await page
      .getByRole('link', { name: 'Roronoa Zoro (OP01-001_p1)' })
      .waitFor()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
    expect(await axeViolations(page)).toEqual([])
    await page.getByRole('link', { name: 'Roronoa Zoro (OP01-001_p1)' }).click()
    await page.waitForURL(/\/cards\/OP01-001\?variant=p1$/)
    await page.getByRole('link', { name: 'Roronoa Zoro', exact: true }).click()
    await page.waitForURL(/\/characters\/roronoa-zoro$/)
  })

  it('keeps the bar of letters still when they all fit', async () => {
    const page = await createPage('/characters/a-z', english)
    const bar = page.getByRole('navigation', { name: 'From A to Z' })
    expect(await bar.evaluate((nav) => nav.scrollWidth - nav.clientWidth)).toBe(
      0,
    )
  })

  describe('with more characters than a page holds', () => {
    const ids = Array.from({ length: 120 }, (_, i) => `OP01-${300 + i}`)
    beforeEach(async () => {
      const otama = await prisma.card.findUniqueOrThrow({
        where: { id: 'OP01-006' },
      })
      await prisma.card.createMany({
        data: ids.map((id, i) => ({
          ...otama,
          id,
          code: id,
          name: i < 5 ? 'Pirate' : `Pirate ${id}`,
          effects: [],
        })),
      })
      await clearApiCache()
    })
    afterEach(async () => {
      await prisma.card.deleteMany({ where: { id: { in: ids } } })
      await clearApiCache()
    })

    it('goes to the next page, finds its place again and goes back up', async () => {
      const page = await createPage('/characters', {
        ...phone,
        viewport: { width: 320, height: 480 },
      })
      const scroll = () => page.evaluate(() => Math.round(scrollY))
      const tiles = page.locator('#results li a')
      expect(await tiles.count()).toBe(60)
      const first = await tiles.first().getAttribute('href')
      // Sorted by versions: Zoro, who has two of his only card, comes before those who have one.
      expect(await tiles.nth(3).getAttribute('href')).toBe(
        '/characters/roronoa-zoro',
      )
      await page.getByRole('link', { name: 'Next' }).click()
      await page.waitForURL(/\?page=2$/)
      await expect
        .poll(() => tiles.first().getAttribute('href'))
        .not.toBe(first)

      const tile = tiles.nth(45)
      await tile.scrollIntoViewIfNeeded()
      const place = await scroll()
      await tile.click()
      await page.waitForURL(/\/characters\/pirate-/)
      await page.goBack()
      await expect.poll(scroll).toBeCloseTo(place, -2) // within 50 px
      await page.reload()
      await expect.poll(scroll).toBeCloseTo(place, -2)

      const up = page.getByRole('button', { name: 'Back to top' })
      await up.click()
      await expect.poll(scroll).toBe(0)
      await up.waitFor({ state: 'hidden' })
    })

    it('shows each card of a fan under the mouse, and turns one without opening it', async () => {
      const page = await createPage('/characters/pirate', english)
      const fan = page.getByRole('list', { name: 'Best versions' })
      const { x, y, width, height } = (await fan.boundingBox())!
      const middle = y + height * 0.55
      const last = x + width * 0.93
      const met: number[] = []
      // At 0.4, the best card covers the second one, which stays in front all the same.
      for (const share of [0.07, 0.27, 0.4, 0.55, 0.76, 0.93]) {
        await page.mouse.move(x + width * share, middle)
        met.push(
          await fan
            .locator('li')
            .evaluateAll((cards) =>
              cards.findIndex((card) => card.matches(':hover')),
            ),
        )
      }
      expect(met).toEqual([0, 1, 1, 2, 3, 4])

      const back = fan.locator('img[src^="/images/backs/"]')
      await page.mouse.down()
      await page.mouse.move(last - 200, middle, { steps: 5 })
      await back.waitFor({ state: 'attached' })
      await page.mouse.up()
      await back.waitFor({ state: 'detached' })
      expect(new URL(page.url()).pathname).toBe('/characters/pirate')

      await page.mouse.click(last, middle)
      await page.waitForURL(/\/cards\/OP01-30\d$/)
    })
  })

  it('starts the next page of a list at its top', async () => {
    const page = await createPage('/cards?limit=5', phone)
    await page.getByRole('link', { name: 'Next' }).click()
    await page.waitForURL(/page=2/)
    await expect
      .poll(() =>
        page
          .locator('#results')
          .evaluate((list) => Math.round(list.getBoundingClientRect().top)),
      )
      .toBe(112)
  })

  it('names the cards of the sleeve simulator', async () => {
    const page = await createPage('/sleeves', english)
    await page
      .getByRole('button', { name: /Kawamatsu.*OP01-037/ })
      .first()
      .waitFor()
    expect(await axeViolations(page)).toEqual([])
  })

  it('searches the character of the sleeve shown on arrival, until it is erased', async () => {
    const page = await createPage('/sleeves', english)
    const search = page.locator('#sleeve-card-search')
    const zoro = page.getByRole('button', { name: /Roronoa Zoro.*OP01-001/ })
    expect(await search.inputValue()).toBe('Kawamatsu')
    expect(await zoro.count()).toBe(0)

    await search.fill('')
    await zoro.first().waitFor()
    expect(await search.inputValue()).toBe('')
    await page.reload()
    expect(await search.inputValue()).toBe('')
  })

  it('searches the character of the sleeve picked, without turning the card', async () => {
    const page = await createPage('/sleeves', english)
    const searches: (string | null)[] = []
    page.on('request', (request) => {
      const { pathname, searchParams } = new URL(request.url())
      if (pathname === '/api/cards') searches.push(searchParams.get('q'))
    })
    const inSleeve = (card: RegExp) => page.getByRole('img', { name: card })
    const viewer = await inSleeve(/Kawamatsu \(OP01-037/).elementHandle()

    for (const sleeve of ['sleeve-otama', 'sleeve-otama-2'])
      await page.getByTitle(sleeve, { exact: true }).click()
    await inSleeve(/Otama \(OP01-006/).waitFor()
    const listed = page.locator('[aria-labelledby=card-title] li')
    await listed.first().getByText('OP01-006_r1').waitFor()
    expect(await page.locator('#sleeve-card-search').inputValue()).toBe('Otama')
    await page.getByTitle('sleeve-kawamatsu', { exact: true }).click()
    await inSleeve(/Kawamatsu \(OP01-037/).waitFor()

    expect(searches).toEqual(['Otama', 'Kawamatsu'])
    expect(await viewer!.evaluate((element) => element.isConnected)).toBe(true)
  })

  it('builds a deck on a 320 px screen, then opens its link', async () => {
    const page = await createPage('/decklist', {
      ...english,
      viewport: { width: 320, height: 800 },
    })
    for (const name of ['Red', 'Green'])
      await page.getByRole('button', { name, exact: true }).click()
    await page.getByText('No card matches').waitFor()
    await page.getByRole('button', { name: 'Green', exact: true }).click()
    await page.getByRole('button', { name: /^Pick .*OP01-001/ }).click()
    await page.getByRole('button', { name: 'All cards' }).click()
    await page.getByRole('button', { name: /^Add .*OP01-006\)/ }).click()
    await page.waitForURL(/\?deck=OP01-001\.006$/)
    await page.getByRole('link', { name: /See the deck/ }).click()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
    expect(await axeViolations(page)).toEqual([])

    const charts = page.getByRole('list', { name: 'Charts of the deck' })
    for (const title of ['Power curve', 'Type', 'Rarity', 'Attribute']) {
      await page.getByRole('button', { name: 'Next chart' }).click()
      await page.waitForFunction(
        ([rail, chart]) =>
          rail!.getBoundingClientRect().left ===
          chart!.parentElement!.getBoundingClientRect().left,
        [
          await charts.elementHandle(),
          await charts
            .locator('> li > div', { hasText: title })
            .elementHandle(),
        ] as const,
      )
    }
    expect(
      await page.getByRole('button', { name: 'Next chart' }).isDisabled(),
    ).toBe(true)
    expect(await axeViolations(page)).toEqual([])

    await page.getByRole('button', { name: 'Versions' }).click()
    await page.getByRole('dialog').getByText('Picked').waitFor()
    expect(await axeViolations(page)).toEqual([])

    await page.keyboard.press('Escape')
    await page.getByLabel(/List name/).fill('Zoro, Nami & <friends>')
    await page.getByLabel(/List name/).press('Enter')
    await page.waitForURL(/name=/)
    await page.reload()
    await page.getByText('×1').waitFor()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
    expect(await page.locator('h1').textContent()).toContain(
      'Zoro, Nami & <friends>',
    )
    expect(
      await page.locator('meta[property="og:title"]').getAttribute('content'),
    ).toBe('Decklist')
    expect(await axeViolations(page)).toEqual([])
  })

  it('pastes the deck of the clipboard, and asks before it replaces another', async () => {
    const page = await createPage('/decklist?deck=OP01-006', {
      ...english,
      viewport: { width: 320, height: 800 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const paste = async (text: string) => {
      await page.evaluate((t) => navigator.clipboard.writeText(t), text)
      await page.getByRole('button', { name: /^Paste/ }).click()
    }
    await page.getByRole('link', { name: 'Edit' }).click()
    await paste('hello')
    await page.getByText('No deck copied').waitFor()

    const list = '1xOP01-001\n4xOP01-006\n4xOP99-001'
    await paste(list)
    await page.getByRole('dialog', { name: 'Replace your deck?' }).waitFor()
    expect(await axeViolations(page)).toEqual([])
    await page.getByRole('button', { name: 'Cancel' }).click()
    expect(page.url()).toMatch(/deck=OP01-006$/)

    await paste(list)
    await page.getByRole('button', { name: 'Replace' }).click()
    await page.waitForURL(/deck=OP01-001\.4x006~OP99-4x001$/)
    await page.getByText('Cards not found: OP99-001').waitFor()
    // The picker is dimmed while it loads, and the sticky link covers a part of it.
    await page.locator('#picker .opacity-50').waitFor({ state: 'detached' })
    await page.getByRole('link', { name: /See the deck/ }).click()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
    expect(await axeViolations(page)).toEqual([])

    // The same list again: nothing to replace, nothing to ask.
    await paste(list)
    await page.getByText('Deck pasted').waitFor()
    expect(await page.getByRole('dialog').count()).toBe(0)
  })

  it('keeps the decks in the browser, to open, copy and delete them', async () => {
    const page = await createPage('/decklist?deck=OP01-001.4x006&name=Zoro', {
      ...english,
      viewport: { width: 320, height: 800 },
    })
    const mine = page.getByRole('link', { name: /^My decks/ })
    // A deck that is only looked at is kept when asked to.
    await page.getByRole('button', { name: 'Keep this deck' }).click()
    await page.getByRole('link', { name: 'My decks 1' }).waitFor()
    // Then it follows its changes.
    await page.getByRole('link', { name: 'Edit' }).click()
    await page.getByRole('button', { name: /^Remove Otama/ }).click()
    await page.waitForURL(/deck=OP01-001\.3x006/)
    await mine.click()
    await page.getByText('3 / 50 cards').waitFor()
    expect(await page.getByRole('heading', { level: 2 }).count()).toBe(1)

    await page.getByRole('button', { name: 'Duplicate Zoro' }).click()
    await page.getByRole('heading', { name: 'Zoro (copy)' }).waitFor()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
    expect(await axeViolations(page)).toEqual([])
    await page.getByRole('button', { name: 'Delete Zoro (copy)' }).click()
    await page.getByRole('button', { name: 'Yes, delete' }).click()
    await page.getByText('Zoro (copy)').waitFor({ state: 'detached' })

    await page.reload()
    await page.getByRole('link', { name: 'Zoro', exact: true }).click()
    await page.waitForURL(/\/decklist\?deck=OP01-001\.3x006&name=Zoro$/)
    await page.getByText('×3').waitFor()
  })

  it('turns the Leader of a deck, and opens its details with a click', async () => {
    const page = await createPage('/decklist?deck=OP01-001.4x006', english)
    const leader = page.getByRole('img', { name: /Roronoa Zoro/ })
    await page.waitForFunction(() =>
      document
        .querySelector<HTMLElement>('[role=img] > div')
        ?.style.transform.startsWith('rotateX(0deg) rotateY(0deg)'),
    )
    const box = (await leader.boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 200, y, { steps: 5 })
    const transform = await leader
      .locator('> div')
      .evaluate((el) => el.style.transform)
    await page.mouse.up()
    expect(Number(transform.match(/rotateY\((.+?)deg/)![1])).toBeGreaterThan(30)
    expect(await page.getByRole('dialog').count()).toBe(0)
    expect(await axeViolations(page)).toEqual([])

    await page.mouse.click(x, y)
    await page.getByRole('dialog', { name: 'Roronoa Zoro' }).waitFor()
    await page.keyboard.press('Escape')
    // Its role goes as soon as it is hidden, but it only opens again once off the page.
    await page.locator('#deck-card-title').waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Roronoa Zoro' }).press('Enter')
    await page.getByRole('dialog', { name: 'Roronoa Zoro' }).waitFor()
  })

  it('makes a picture of the deck, to download', async () => {
    const page = await createPage('/decklist?deck=OP01-001.4x006&name=Zoro', {
      ...english,
      viewport: { width: 320, height: 800 },
    })
    await page.getByRole('button', { name: 'Deck picture' }).click()
    const picture = page.getByRole('dialog').getByRole('img', { name: 'Zoro' })
    await picture.waitFor()
    expect(
      await picture.evaluate(async (img: HTMLImageElement) => {
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      }),
    ).toEqual([1920, 1080])
    expect(await axeViolations(page)).toEqual([])
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download' }).click(),
    ])
    expect(file.suggestedFilename()).toBe('Zoro.jpg')
  })

  it('lists cards without a Leader, reached from the phone menu', async () => {
    const page = await createPage('/about', {
      ...english,
      viewport: { width: 320, height: 800 },
    })
    await page.getByRole('button', { name: 'Menu' }).click()
    expect(await axeViolations(page)).toEqual([])
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Decklist' })
      .click()
    await page.getByRole('button', { name: 'All cards' }).click()
    await page.getByRole('button', { name: /^Add .*OP01-006\)/ }).click()
    await page.waitForURL(/\?deck=OP01-006$/)
    await page.getByRole('link', { name: 'Preview' }).click()
    await page.getByText('×1').waitFor()
    expect(await axeViolations(page)).toEqual([])
  })

  it('scrolls the tables of the API documentation with the keyboard', async () => {
    const page = await createPage('/api-docs', {
      ...english,
      viewport: { width: 320, height: 800 },
    })
    const table = page.getByRole('region', { name: /^Parameters for/ }).first()
    await table.focus()
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(
      () => (document.activeElement?.scrollLeft ?? 0) > 0,
    )
    expect(await axeViolations(page)).toEqual([])
  })

  it('fits the banned pairs in a 320 px screen', async () => {
    const page = await createPage('/restrictions', {
      ...english,
      viewport: { width: 320, height: 800 },
    })
    await page.getByRole('heading', { level: 1 }).waitFor()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
    expect(await axeViolations(page)).toEqual([])
  })

  it('checks a pasted deck in a 320 px screen', async () => {
    const page = await createPage('/restrictions', {
      ...english,
      viewport: { width: 320, height: 800 },
    })
    await page.getByRole('link', { name: 'Check my deck' }).click()
    await page.waitForURL(/decklist\/check/)
    await page
      .getByRole('textbox', { name: 'Your deck' })
      .fill('1xOP01-001\n4xST11-005')
    await page.getByRole('button', { name: 'Check', exact: true }).click()
    await page.getByRole('heading', { name: 'Not legal in Standard' }).waitFor()
    expect(await page.getByText('Can’t be played with').count()).toBe(2)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
    expect(await axeViolations(page)).toEqual([])
    const reason = page.getByRole('button', { name: /Banned pair/ })
    await reason.click()
    expect(await reason.getAttribute('aria-pressed')).toBe('true')

    await page.getByText('Extra', { exact: true }).click()
    await page.getByRole('heading', { name: 'Not legal in Extra' }).waitFor()
    const views = page.getByRole('navigation', { name: 'Views of the deck' })
    await views.getByRole('link', { name: 'Edit' }).click()
    await page.getByLabel(/List name/).waitFor()
    await views.getByRole('link', { name: 'Check' }).click()
    await page.getByRole('heading', { name: 'Not legal in Extra' }).waitFor()
  })

  it.each([
    ['/', '#main h1'],
    ['/cards/OP01-001', '#main nav'],
  ])('keeps %s still while it fades out', async (path, selector) => {
    const page = await createPage(path, { locale: 'en-US' })
    const places = await page.locator(selector).evaluate(async (element) => {
      await document.fonts.ready
      const seen = new Set<string>()
      document.querySelector<HTMLElement>('header a[href="/sets"]')!.click()
      while (element.isConnected) {
        const { left, top } = element.getBoundingClientRect()
        seen.add(`${left}, ${top}`)
        await new Promise(requestAnimationFrame)
      }
      return [...seen]
    })
    expect(places).toHaveLength(1)
  })

  it('answers an unknown page with the 404 page', async () => {
    const page = await createPage(undefined, english)
    const response = await page.goto(url('/nope'))
    expect(response?.status()).toBe(404)
    await page.getByRole('heading', { name: 'Page not found' }).waitFor()
    expect(await axeViolations(page)).toEqual([])
  })
})
