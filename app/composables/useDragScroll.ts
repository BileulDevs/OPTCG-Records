import type { Ref } from 'vue'

/** Pixels a press must move before it counts as a drag rather than a click. */
const DRAG_THRESHOLD = 6
/** Share of the glide speed kept every 16 ms: lower stops sooner. */
const FRICTION = 0.95
/** Glide speed (px/ms) below which the list stops and settles on a card. */
const MIN_SPEED = 0.05
/** Only the pointer moves of the last 100 ms count toward the release speed. */
const VELOCITY_WINDOW = 100

export function useDragScroll(el: Ref<HTMLElement | null>) {
  const grabbing = ref(false)
  /** Dragging or gliding: scroll snapping is off, or it would fight the motion. */
  const free = ref(false)
  const canPrev = ref(false)
  const canNext = ref(false)

  let startX = 0
  let startScroll = 0
  let moved = false
  let samples: { x: number; t: number }[] = []
  let frame = 0
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  function update() {
    const node = el.value
    if (!node) return
    canPrev.value = node.scrollLeft > 1
    canNext.value = node.scrollLeft + node.clientWidth < node.scrollWidth - 1
  }

  function stopMotion() {
    cancelAnimationFrame(frame)
    clearTimeout(settleTimer)
  }

  function settle() {
    const node = el.value
    if (!node) return
    const padding = parseFloat(getComputedStyle(node).scrollPaddingLeft) || 0
    const origin = node.getBoundingClientRect().left + padding
    const offsets = [...node.children].map(
      (child) => node.scrollLeft + child.getBoundingClientRect().left - origin,
    )
    const max = node.scrollWidth - node.clientWidth
    // The end is a stop too: the last card starts beyond it, the one before may start closer.
    const target = [...offsets, max].reduce((best, offset) =>
      Math.abs(offset - node.scrollLeft) < Math.abs(best - node.scrollLeft)
        ? offset
        : best,
    )
    node.scrollTo({
      left: Math.min(Math.max(target, 0), max),
      behavior: 'smooth',
    })
    settleTimer = setTimeout(() => (free.value = false), 450)
  }

  function glide(speed: number) {
    const node = el.value
    if (!node) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = now - last
      last = now
      node.scrollLeft -= speed * dt
      speed *= FRICTION ** (dt / 16)
      const atEdge =
        node.scrollLeft <= 0 ||
        node.scrollLeft >= node.scrollWidth - node.clientWidth
      if (Math.abs(speed) < MIN_SPEED || atEdge) settle()
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  function onPointerDown(event: PointerEvent) {
    const node = el.value
    if (!node || event.pointerType !== 'mouse' || event.button !== 0) return
    stopMotion()
    startX = event.clientX
    startScroll = node.scrollLeft
    moved = false
    samples = [{ x: event.clientX, t: event.timeStamp }]
    grabbing.value = true
  }

  function onPointerMove(event: PointerEvent) {
    const node = el.value
    if (!node || !grabbing.value) return
    const delta = event.clientX - startX
    if (!moved && Math.abs(delta) < DRAG_THRESHOLD) return
    if (!moved) {
      // Keeps the moves coming when the pointer leaves the list; optional, never fatal.
      try {
        node.setPointerCapture(event.pointerId)
      } catch {
        /* an untracked pointer id: the drag still works inside the list */
      }
      free.value = true
    }
    moved = true
    node.scrollLeft = startScroll - delta
    samples.push({ x: event.clientX, t: event.timeStamp })
    samples = samples.filter((s) => event.timeStamp - s.t <= VELOCITY_WINDOW)
  }

  function onPointerUp(event: PointerEvent) {
    if (!grabbing.value) return
    grabbing.value = false
    if (!moved) return
    const first = samples[0]
    const elapsed = first ? event.timeStamp - first.t : 0
    const speed = first && elapsed > 0 ? (event.clientX - first.x) / elapsed : 0
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduced && Math.abs(speed) > MIN_SPEED * 3) glide(speed)
    else settle()
  }

  // Swallow the click that ends a drag, so releasing over a card does not open it.
  function onClickCapture(event: MouseEvent) {
    if (!moved) return
    event.preventDefault()
    event.stopPropagation()
    moved = false
  }

  /** One step: most of a screen width, so a card stays in view for context. */
  function step(direction: -1 | 1) {
    const node = el.value
    if (!node) return
    node.scrollBy({
      left: direction * node.clientWidth * 0.8,
      behavior: 'smooth',
    })
  }

  let observer: ResizeObserver | undefined
  onMounted(() => {
    update()
    observer = new ResizeObserver(update)
    if (el.value) observer.observe(el.value)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    stopMotion()
  })

  return {
    grabbing,
    free,
    canPrev,
    canNext,
    step,
    update,
    listeners: {
      pointerdown: onPointerDown,
      pointermove: onPointerMove,
      pointerup: onPointerUp,
      pointercancel: onPointerUp,
      scroll: update,
      dragstart: (event: DragEvent) => event.preventDefault(),
    },
    onClickCapture,
  }
}
