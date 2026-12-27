<script setup lang="ts">
import type { CardItem } from '#shared/schemas/card'

const props = defineProps<{
  total: number
  /** Colors of the Leader. Without one it is a list of cards, not a deck of a given size. */
  colors?: CardItem['colors']
}>()

const isOver = computed(() => !!props.colors && props.total > DECK_SIZE)
/** From one color of the Leader to the next. The black of the cards is lost on the dark page. */
const fill = computed(() => {
  const stops = (props.colors ?? []).map((color) =>
    color === 'Black' ? 'var(--color-faint)' : COLOR_VALUES[color],
  )
  return stops.length > 1
    ? `linear-gradient(90deg, ${stops.join(', ')})`
    : stops[0]
})
</script>

<template>
  <div>
    <p class="flex items-baseline gap-1.5" aria-live="polite">
      <span
        class="display text-3xl tabular-nums"
        :class="{ 'text-danger': isOver }"
        >{{ total }}</span
      >
      <span class="font-mono text-sm text-muted">{{
        colors
          ? `/ ${$t('common.cardCount', { count: DECK_SIZE }, DECK_SIZE)}`
          : $t('deck.cardUnit', total)
      }}</span>
    </p>
    <div v-if="colors" class="mt-2 h-1 overflow-hidden rounded-full bg-line">
      <div
        class="h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-expo)]"
        :style="{
          width: `${Math.min(total / DECK_SIZE, 1) * 100}%`,
          background: isOver ? 'var(--color-danger)' : fill,
        }"
      />
    </div>
  </div>
</template>
