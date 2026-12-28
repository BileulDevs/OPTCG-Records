<script setup lang="ts">
import type { CardItem } from '#shared/schemas/card'
import type { CSSProperties } from 'vue'

const props = defineProps<{ cards: CardItem[] }>()
const { t } = useI18n()

/** Pixels a press must move before it counts as a drag rather than a click. */
const DRAG_THRESHOLD = 6
/** Share of the way to the chosen card covered every 16 ms: higher turns quicker. */
const EASE = 0.14
/** Released faster than this (px/ms), the ring goes on to the next card, however short the drag. */
const FLICK_SPEED = 0.2
/** A pointer still for this long (ms) before its release is not a flick. */
const REST_TIME = 80

/** The newest card in front, the next two at its sides: they start and end the ring. */
const ring = computed(() => [
  ...props.cards.slice(0, 1),
  ...props.cards.slice(2),
  ...props.cards.slice(1, 2),
])

const stage = useTemplateRef('stage')
/** Which card is in front. It grows or shrinks without end, as the ring turns. */
const position = ref(0)
let target = 0
let frame = 0
let last = 0
let moved = false
let drag: {
  startX: number
  startY: number
  startPosition: number
  x: number
  time: number
  speed: number
} | null = null

const wrap = (index: number) => {
  const count = ring.value.length
  return ((index % count) + count) % count
}
/** Steps from a place of the ring to a card, by the shorter way: negative to the left. */
const stepsTo = (index: number, from: number) => {
  const half = ring.value.length / 2
  return wrap(index - from + half) - half
}
const front = computed(() => wrap(Math.round(position.value)))

/** A turntable: one step is a quarter turn, so a card two steps away is hidden at the back. */
const styles = computed(() =>
  ring.value.map((_, index): CSSProperties => {
    const steps = stepsTo(index, position.value)
    const side = Math.sin((steps * Math.PI) / 2)
    const depth = Math.cos((steps * Math.PI) / 2)
    return {
      transform: `translate(${(side * 62).toFixed(2)}%, ${((1 - depth) * 5).toFixed(2)}%) rotate(${(side * 9).toFixed(2)}deg) scale(${(0.86 + depth * 0.14).toFixed(4)})`,
      zIndex: Math.round(depth * 100),
      visibility: Math.abs(steps) < 2 ? 'visible' : 'hidden',
    }
  }),
)

function glide(now: number) {
  position.value +=
    (target - position.value) * (1 - (1 - EASE) ** ((now - last) / 16))
  last = now
  if (Math.abs(target - position.value) < 0.001) position.value = target
  else frame = requestAnimationFrame(glide)
}

function turnTo(place: number) {
  target = place
  cancelAnimationFrame(frame)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    position.value = target
    return
  }
  last = performance.now()
  frame = requestAnimationFrame(glide)
}

const cardWidth = () =>
  stage.value?.querySelector<HTMLElement>('li')?.offsetWidth || 1

function onPointerDown(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  cancelAnimationFrame(frame)
  moved = false
  drag = {
    startX: event.clientX,
    startY: event.clientY,
    startPosition: position.value,
    x: event.clientX,
    time: event.timeStamp,
    speed: 0,
  }
}

function onPointerMove(event: PointerEvent) {
  if (!drag || !event.isPrimary || !event.buttons) return
  const distance = event.clientX - drag.startX
  if (!moved) {
    const height = Math.abs(event.clientY - drag.startY)
    const isScroll =
      event.pointerType !== 'mouse' &&
      Math.abs(distance) < height * SIDEWAYS_RATIO
    if (isScroll || Math.abs(distance) < DRAG_THRESHOLD) return
    stage.value?.setPointerCapture(event.pointerId)
    moved = true
  }
  position.value = drag.startPosition - distance / cardWidth()
  const elapsed = event.timeStamp - drag.time
  if (elapsed <= 0) return
  drag.speed = (drag.speed + (event.clientX - drag.x) / elapsed) / 2
  drag.x = event.clientX
  drag.time = event.timeStamp
}

/** Once the finger turns the ring, the page stays still; two fingers still zoom. */
function onTouchMove(event: TouchEvent) {
  if (drag && moved && event.touches.length === 1 && event.cancelable)
    event.preventDefault()
}

function onPointerUp(event: PointerEvent) {
  if (!drag || !event.isPrimary) return
  const speed = event.timeStamp - drag.time < REST_TIME ? drag.speed : 0
  drag = null
  if (speed < -FLICK_SPEED) turnTo(Math.ceil(position.value))
  else if (speed > FLICK_SPEED) turnTo(Math.floor(position.value))
  else turnTo(Math.round(position.value))
}

/** A press on a card at the side brings it to the front; the keyboard opens any card. */
function onClick(event: MouseEvent, index: number) {
  const isPress = event.detail > 0
  if (!isPress || (!moved && index === front.value)) return
  event.preventDefault()
  event.stopPropagation()
  if (!moved) turnTo(target + stepsTo(index, target))
}

onBeforeUnmount(() => cancelAnimationFrame(frame))

const arrows = computed(() => [
  { icon: '←', label: t('home.added.previous'), step: -1 },
  { icon: '→', label: t('home.added.next'), step: 1 },
])
</script>

<template>
  <div class="mx-auto w-full max-w-[25rem] md:mx-0 md:max-w-[20rem]">
    <ul
      id="new-cards"
      ref="stage"
      class="relative isolate aspect-[320/205] cursor-grab touch-pan-y touch-pinch-zoom select-none active:cursor-grabbing"
      :aria-label="$t('home.added.title')"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @touchmove="onTouchMove"
      @dragstart.prevent
    >
      <li
        v-for="(card, index) in ring"
        :key="card.id"
        class="absolute top-0 left-[28%] w-[44%]"
        :style="styles[index]"
        @click.capture="onClick($event, index)"
      >
        <NuxtLink
          :to="{
            path: `/cards/${card.code}`,
            query: card.artVariant ? { variant: card.artVariant } : {},
          }"
          class="block rounded-[6px]"
        >
          <span class="sr-only">{{ card.name }}</span>
          <CardImage
            :src="cardImageUrl(card)"
            alt=""
            class="shadow-[0_16px_40px_-10px_rgb(0_0_0/0.9)]"
          />
        </NuxtLink>
      </li>
    </ul>
    <div class="mt-3 flex items-center gap-3">
      <template v-for="({ icon, label, step }, side) in arrows" :key="icon">
        <p v-if="side" class="min-w-0 flex-1 text-center" aria-live="polite">
          <span class="block truncate text-sm font-medium">{{
            ring[front]?.name
          }}</span>
          <span class="block font-mono text-[0.6875rem] text-muted">{{
            ring[front]?.id
          }}</span>
        </p>
        <button
          type="button"
          class="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-line-strong text-sm leading-none transition-[border-color,background-color,color] hover:border-yolk hover:bg-yolk hover:text-on-yolk"
          :aria-label="label"
          aria-controls="new-cards"
          @click="turnTo(target + step)"
        >
          <span aria-hidden="true">{{ icon }}</span>
        </button>
      </template>
    </div>
    <p class="mt-3 flex items-center justify-between gap-4 text-sm">
      <span class="eyebrow">{{ $t('home.added.eyebrow') }}</span>
      <NuxtLink to="/cards?sort=added&order=desc" class="link">
        {{ $t('home.added.seeAll') }} <span aria-hidden="true">→</span>
      </NuxtLink>
    </p>
  </div>
</template>
