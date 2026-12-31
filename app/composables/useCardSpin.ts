import type { ShallowRef } from 'vue'

/** Degrees of rotation per pixel dragged. */
const DRAG_RATIO = 0.45
/** Share of the fling speed kept every 16 ms. */
const FRICTION = 0.94
/** After a touch, the card glides freely this long, then springs back face up. */
const FREE_TIME = 900
/** Return spring: stiffness (1/ms²), critically damped, settles in about a second. */
const SPRING = 0.000036
/** Under the mouse the card leans toward the pointer, quicker, by at most this angle. */
const HOVER_SPRING = 0.00018
const HOVER_TILT = 9
const HOVER_SCALE = 1.02
/** Arrow keys turn the card by this many degrees. */
const KEY_STEP = 20

/** A finger moves this far (px) before it either scrolls the page or takes the card. */
const TOUCH_SLOP = 6
/** It takes the card from this share of sideways movement: a slanted swipe still turns it. */
export const SIDEWAYS_RATIO = 0.6
/** Resting this long (ms), it takes the card for any direction; a quicker swipe scrolls. */
const HOLD_TIME = 120
/** A press that went further than this (px) was turning the card: it does not open its link. */
const CLICK_SLOP = 6

type Element = Readonly<ShallowRef<HTMLElement | null>>

/** An angle brought back between -180 and 180, so a drag starts from a small number. */
function normalize(angle: number): number {
  return ((((angle + 180) % 360) + 360) % 360) - 180
}

/**
 * Each frame writes the transforms straight to the DOM, without Vue; the loop stops at rest
 * and wakes on the next interaction. Returns the stage's event handlers.
 */
export function useCardSpin(
  els: {
    stage: Element
    card: Element
    glare: Element
    glareBack: Element
    shadow?: Element
  },
  showBack: () => boolean | undefined,
  {
    opening = true,
    onTake,
    onFaceUp,
  }: {
    /** A full turn as the card arrives. */
    opening?: boolean
    onTake?: () => void
    /** Called at each frame the card, let go, faces the visitor. */
    onFaceUp?: () => void
  } = {},
) {
  // Rotation (deg) and fling speed (deg/ms); x tilts forward and back, y turns sideways.
  let rx = 0
  let ry = 0
  let vx = 0
  let vy = 0
  let dragging = false
  /** A finger is down, and has not yet chosen between the page and the card. */
  let undecided = false
  /** A finger has the card: it stands out a little, to show that it is taken. */
  let held = false
  let holdTimer: ReturnType<typeof setTimeout> | undefined
  let lastX = 0
  let lastY = 0
  let lastT = 0
  let lastTouch = -Infinity
  let travel = 0
  let reduced = false
  let frame = 0
  let previous = 0
  // Hover (mouse over, no button): where the pointer is (0..1), and the lean it asks for.
  let hovering = false
  let px = 0.5
  let py = 0.5
  let scale = 1

  function render() {
    const card = els.card.value
    const glare = els.glare.value
    const glareBack = els.glareBack.value
    const shadow = els.shadow?.value
    if (!card || !glare) return
    // Rounded: no "1e-15deg" residue in the style, which keeps a blurry 3D layer.
    card.style.transform = `rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) scale(${scale.toFixed(4)})`
    const gx = hovering ? px * 100 : 50 + Math.sin((ry * Math.PI) / 180) * 60
    const gy = hovering ? py * 100 : 50 - Math.sin((rx * Math.PI) / 180) * 60
    const light = hovering ? 0.32 : 0.18
    const shine = `radial-gradient(circle at ${gx}% ${gy}%, rgb(255 255 255 / ${light}), transparent 55%)`
    glare.style.background = shine
    // The back is turned over with the card, so on screen it takes the same light.
    if (glareBack) glareBack.style.background = shine
    if (!shadow) return
    const facing = Math.abs(Math.cos((ry * Math.PI) / 180))
    const lift = Math.abs(Math.cos((rx * Math.PI) / 180))
    shadow.style.transform = `scaleX(${0.25 + 0.75 * facing}) scaleY(${0.6 + 0.4 * lift})`
    shadow.style.opacity = String(0.35 + 0.5 * facing * lift)
  }

  /** Back face up, by the nearest way: a card shown from behind keeps turning forward. */
  function springBack(dt: number) {
    const lean = hovering && !reduced
    const tx =
      Math.round(rx / 360) * 360 + (lean ? (0.5 - py) * 2 * HOVER_TILT : 0)
    const rest = showBack() ? 180 : 0
    const ty =
      Math.round((ry - rest) / 360) * 360 +
      rest +
      (lean ? (px - 0.5) * 2 * HOVER_TILT : 0)
    if (reduced) {
      rx = tx
      ry = ty
      vx = vy = 0
      onFaceUp?.()
      return
    }
    const k = lean ? HOVER_SPRING : SPRING
    const c = 2 * Math.sqrt(k)
    vx += (-k * (rx - tx) - c * vx) * dt
    vy += (-k * (ry - ty) - c * vy) * dt
    rx += vx * dt
    ry += vy * dt
    if (Math.abs(rx - tx) + Math.abs(ry - ty) < HOVER_TILT) onFaceUp?.()
    // Close enough: rest exactly face up, not a hair off forever.
    const settled =
      !lean &&
      Math.abs(rx - tx) < 0.05 &&
      Math.abs(ry - ty) < 0.05 &&
      Math.abs(vx) + Math.abs(vy) < 0.001
    if (settled) {
      rx = 0
      ry = rest
      vx = vy = 0
    }
  }

  function tick(now: number) {
    const dt = Math.min(now - previous, 48)
    previous = now
    if (!dragging) {
      if (now - lastTouch < FREE_TIME) {
        rx += vx * dt
        ry += vy * dt
        vx *= FRICTION ** (dt / 16)
        vy *= FRICTION ** (dt / 16)
      } else {
        springBack(dt)
      }
    }
    const raised = held || (hovering && !dragging)
    const lifted = raised && !reduced ? HOVER_SCALE : 1
    scale += (lifted - scale) * Math.min(dt / 120, 1)
    if (Math.abs(lifted - scale) < 0.0005) scale = lifted
    render()
    const resting =
      !dragging &&
      !hovering &&
      now - lastTouch >= FREE_TIME &&
      vx === 0 &&
      vy === 0 &&
      scale === 1
    frame = resting ? 0 : requestAnimationFrame(tick)
  }

  /**
   * The browser forgets the fraction of a pixel in the place of a turning card, and counts it
   * again once straight: a stage at 95.5px would jump aside as it comes to rest. Moved with
   * left and top: a translate would keep the fraction.
   */
  function alignToPixels() {
    const stage = els.stage.value
    if (!stage) return
    stage.style.left = stage.style.top = '0px'
    const { left, top } = stage.getBoundingClientRect()
    const gap = (at: number) =>
      Math.round(at * devicePixelRatio) / devicePixelRatio - at
    stage.style.left = `${gap(left)}px`
    stage.style.top = `${gap(top)}px`
  }

  function wake() {
    if (frame) return
    alignToPixels()
    previous = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary) return
    travel = 0
    if (event.pointerType !== 'mouse') {
      undecided = true
      lastX = event.clientX
      lastY = event.clientY
      holdTimer = setTimeout(takeCard, HOLD_TIME, event)
    } else {
      startDrag(event)
    }
  }

  function startDrag(event: PointerEvent) {
    wake()
    onTake?.()
    dragging = true
    vx = vy = 0
    rx = normalize(rx)
    ry = normalize(ry)
    lastX = event.clientX
    lastY = event.clientY
    lastT = event.timeStamp
    lastTouch = performance.now()
    try {
      els.stage.value?.setPointerCapture(event.pointerId)
    } catch {
      /* an untracked pointer id: the drag still works over the card */
    }
  }

  function takeCard(event: PointerEvent) {
    giveUpChoice()
    held = true
    startDrag(event)
  }

  function giveUpChoice() {
    undecided = false
    clearTimeout(holdTimer)
  }

  function chooseGesture(event: PointerEvent) {
    const dx = Math.abs(event.clientX - lastX)
    const dy = Math.abs(event.clientY - lastY)
    if (Math.max(dx, dy) < TOUCH_SLOP) return
    if (dx > dy * SIDEWAYS_RATIO) takeCard(event)
    else giveUpChoice()
  }

  /** Once the finger has the card, the page stays still until it is lifted. */
  function onTouchMove(event: TouchEvent) {
    if (dragging && event.cancelable) event.preventDefault()
  }

  /** Holding the card must not open the menu of its image. */
  function onContextMenu(event: MouseEvent) {
    if (dragging) event.preventDefault()
  }

  function onPointerMove(event: PointerEvent) {
    if (!event.isPrimary) return
    if (undecided) return chooseGesture(event)
    const stage = els.stage.value
    if (event.pointerType === 'mouse' && stage) {
      // Also while dragging: once released, the card leans toward where the mouse is now.
      const box = stage.getBoundingClientRect()
      px = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1)
      py = Math.min(Math.max((event.clientY - box.top) / box.height, 0), 1)
      hovering = true
      wake()
    }
    if (!dragging) return
    const dx = event.clientX - lastX
    const dy = event.clientY - lastY
    const dt = Math.max(event.timeStamp - lastT, 1)
    travel += Math.hypot(dx, dy)
    ry += dx * DRAG_RATIO
    rx -= dy * DRAG_RATIO
    // Speed of the last move, smoothed so one jittery event cannot fling the card.
    vy = vy * 0.6 + ((dx * DRAG_RATIO) / dt) * 0.4
    vx = vx * 0.6 - ((dy * DRAG_RATIO) / dt) * 0.4
    lastX = event.clientX
    lastY = event.clientY
    lastT = event.timeStamp
    lastTouch = performance.now()
  }

  function onPointerUp(event: PointerEvent) {
    if (!event.isPrimary) return
    giveUpChoice()
    if (!dragging) return
    dragging = held = false
    lastTouch = performance.now()
    // A pause before letting go means no fling.
    if (event.timeStamp - lastT > 80 || reduced) vx = vy = 0
  }

  function onPointerLeave() {
    hovering = false
    wake()
  }

  /** For a card in a link; the keyboard, whose clicks have no detail, always opens it. */
  function onClick(event: MouseEvent) {
    if (event.detail && travel > CLICK_SLOP) event.preventDefault()
  }

  function onKey(event: KeyboardEvent) {
    const turns: Record<string, [number, number]> = {
      ArrowLeft: [0, -KEY_STEP],
      ArrowRight: [0, KEY_STEP],
      ArrowUp: [KEY_STEP, 0],
      ArrowDown: [-KEY_STEP, 0],
    }
    const turn = turns[event.key]
    if (!turn) return
    event.preventDefault()
    rx += turn[0]
    ry += turn[1]
    lastTouch = performance.now()
    wake()
  }

  watch(showBack, wake)

  onMounted(() => {
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!opening) return
    if (!reduced) ry = 360
    wake()
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    clearTimeout(holdTimer)
  })

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerLeave,
    onTouchMove,
    onContextMenu,
    onClick,
    onKey,
  }
}
