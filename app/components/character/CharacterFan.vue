<script setup lang="ts">
import type { CharacterResponse } from '#shared/schemas/character'

const props = defineProps<{ cards: CharacterResponse['highlights'] }>()

/** From left to right, with the best card in the middle and in front. */
const hand = computed(() => {
  const cards = props.cards.map((card, rank) => ({ ...card, rank }))
  const left = cards.filter(({ rank }) => rank % 2 === 1).toReversed()
  const right = cards.filter(({ rank }) => rank % 2 === 0)
  return [...left, ...right].map((card, index) => ({
    ...card,
    offset: index - (cards.length - 1) / 2,
  }))
})

/** The last card taken stays in front of the others until it is face up again. */
const taken = ref<string>()
</script>

<template>
  <ul
    class="relative isolate aspect-[100/66] touch-pan-y touch-pinch-zoom select-none [-webkit-touch-callout:none]"
    :aria-label="$t('character.highlights')"
  >
    <CharacterFanCard
      v-for="card in hand"
      :key="card.id"
      v-model:taken="taken"
      :card="card"
    />
  </ul>
</template>
