import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useCardSpin } from '../../app/composables/useCardSpin'

let now = 0
let nextFrame: ((now: number) => void) | undefined

function runFor(ms: number) {
  for (const end = now + ms; now < end;) {
    now += 16
    const frame = nextFrame
    nextFrame = undefined
    frame?.(now)
  }
}

beforeEach(() => {
  now = 0
  nextFrame = undefined
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('devicePixelRatio', 1)
  vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => {
    nextFrame = run
    return 1
  })
  for (const name of ['watch', 'onMounted', 'onBeforeUnmount'])
    vi.stubGlobal(name, vi.fn())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A card 400px wide whose stage starts at 95.5px, and a mouse to play with it. */
function setUp(options?: Parameters<typeof useCardSpin>[2]) {
  const element = () => ({
    value: {
      style: {} as Record<string, string>,
      getBoundingClientRect: () => ({
        left: 95.5,
        top: 384,
        width: 400,
        height: 560,
      }),
      setPointerCapture: () => {},
    } as unknown as HTMLElement,
  })
  const els = {
    stage: element(),
    card: element(),
    glare: element(),
    glareBack: element(),
    shadow: element(),
  }
  const spin = useCardSpin(els, () => false, options)
  const mouse = (clientX: number) =>
    ({
      button: 0,
      isPrimary: true,
      pointerType: 'mouse',
      pointerId: 1,
      clientX,
      clientY: 664,
      timeStamp: now,
    }) as PointerEvent
  const turn = () => {
    const angle = Number(
      els.card.value.style.transform!.match(/rotateY\((.+?)deg/)![1],
    )
    return angle - Math.round(angle / 360) * 360
  }
  return { els, spin, mouse, turn }
}

test('a card released under the mouse leans toward it, not toward where the drag began', () => {
  const { spin, mouse, turn } = setUp()

  spin.onPointerMove(mouse(135.5))
  runFor(500)
  spin.onPointerDown(mouse(135.5))
  spin.onPointerMove(mouse(455.5))
  runFor(200)
  spin.onPointerUp(mouse(455.5))
  runFor(4000)

  expect(turn()).toBeCloseTo(7.2, 1)
})

test('a card on a half pixel is moved to a whole one, and comes to rest straight', () => {
  const { els, spin, mouse, turn } = setUp()

  spin.onPointerMove(mouse(135.5))
  runFor(500)
  spin.onPointerLeave()
  runFor(4000)

  expect(els.stage.value.style.left).toBe('0.5px')
  expect(turn()).toBe(0)
})

test('the click that ends a turn opens nothing, a simple click does', () => {
  const { spin, mouse } = setUp()
  const click = () => {
    const preventDefault = vi.fn()
    spin.onClick({ detail: 1, preventDefault } as unknown as MouseEvent)
    return preventDefault
  }

  spin.onPointerDown(mouse(135.5))
  spin.onPointerMove(mouse(235.5))
  spin.onPointerUp(mouse(235.5))
  expect(click()).toHaveBeenCalled()

  spin.onPointerDown(mouse(135.5))
  spin.onPointerUp(mouse(135.5))
  expect(click()).not.toHaveBeenCalled()
})

test('a card says when it is taken, then when it faces the visitor again', () => {
  const onTake = vi.fn()
  const onFaceUp = vi.fn()
  const { spin, mouse } = setUp({ onTake, onFaceUp })

  spin.onPointerDown(mouse(135.5))
  spin.onPointerMove(mouse(455.5))
  runFor(200)
  spin.onPointerUp(mouse(455.5))
  runFor(500)
  expect(onTake).toHaveBeenCalledOnce()
  expect(onFaceUp).not.toHaveBeenCalled()

  runFor(4000)
  expect(onFaceUp).toHaveBeenCalled()
})
