import type { Ref } from 'vue'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useDragScroll } from '../../app/composables/useDragScroll'

beforeEach(() => {
  vi.stubGlobal('ref', (value: unknown) => ({ value }))
  vi.stubGlobal('getComputedStyle', () => ({ scrollPaddingLeft: '20px' }))
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  for (const name of ['onMounted', 'onBeforeUnmount', 'cancelAnimationFrame'])
    vi.stubGlobal(name, vi.fn())
})
afterEach(() => vi.unstubAllGlobals())

/** Four tiles 220px apart in a row that scrolls by 310px: its end is closer to the second than to the third. */
function setUp() {
  let scrollLeft = 0
  const node = {
    get scrollLeft() {
      return scrollLeft
    },
    set scrollLeft(value) {
      scrollLeft = Math.min(Math.max(value, 0), 310)
    },
    clientWidth: 590,
    scrollWidth: 900,
    children: [0, 1, 2, 3].map((i) => ({
      getBoundingClientRect: () => ({ left: 20 + i * 220 - scrollLeft }),
    })),
    getBoundingClientRect: () => ({ left: 0 }),
    setPointerCapture: () => {},
    scrollTo: vi.fn(),
  }
  const { listeners } = useDragScroll({
    value: node,
  } as unknown as Ref<HTMLElement | null>)
  const mouse = (clientX: number, timeStamp: number) =>
    ({ pointerType: 'mouse', button: 0, clientX, timeStamp }) as PointerEvent
  const drag = (by: number) => {
    listeners.pointerdown(mouse(500, 0))
    listeners.pointermove(mouse(500 - by, 100))
    listeners.pointerup(mouse(500 - by, 200))
  }
  return { node, drag }
}

test('a row dragged to its end stays there, with its last tile whole', () => {
  const { node, drag } = setUp()

  drag(400)

  expect(node.scrollTo).toHaveBeenCalledWith({ left: 310, behavior: 'smooth' })
})

test('a row let go between two tiles stops at the nearest', () => {
  const { node, drag } = setUp()

  drag(150)

  expect(node.scrollTo).toHaveBeenCalledWith({ left: 220, behavior: 'smooth' })
})
