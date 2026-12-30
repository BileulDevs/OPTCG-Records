<script setup lang="ts">
import type { CardItem } from '#shared/schemas/card'

withDefaults(
  defineProps<{
    cards?: CardItem[] | null
    placeholders?: number
    /** The grid is below the first screen: no picture is urgent. */
    lazy?: boolean
  }>(),
  { cards: null, placeholders: 12 },
)

// The first row (two on mobile) is on screen at once: fetch it before layout, first.
const EAGER_TILES = 4
</script>

<template>
  <ul
    class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-6 lg:grid-cols-4 2xl:grid-cols-5"
  >
    <template v-if="cards">
      <li
        v-for="(card, index) in cards"
        :key="card.id"
        class="animate-rise"
        :style="{ animationDelay: `${Math.min(index, 12) * 35}ms` }"
      >
        <CardTile :card="card" :eager="!lazy && index < EAGER_TILES" />
      </li>
    </template>
    <template v-else>
      <li v-for="n in placeholders" :key="n" aria-hidden="true">
        <div class="card-corners skeleton aspect-[600/838]" />
        <div class="skeleton mt-3 h-4 w-3/4 rounded" />
        <div class="skeleton mt-2 h-3 w-1/2 rounded" />
      </li>
    </template>
  </ul>
</template>
