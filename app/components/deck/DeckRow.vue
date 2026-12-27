<script setup lang="ts">
// A thin row of a deck list, with the art of the card behind it.
import type { CardItem } from '#shared/schemas/card'

defineProps<{ card: CardItem }>()
</script>

<template>
  <li
    class="relative isolate flex items-center gap-3 overflow-hidden py-2 pr-3 pl-4"
  >
    <img
      :src="cardImageUrl(card)"
      alt=""
      loading="lazy"
      class="absolute inset-y-0 right-0 -z-10 h-full w-3/5 scale-115 object-cover object-[50%_22%] opacity-50"
    />
    <span
      class="absolute -inset-px -z-10 bg-gradient-to-r from-raised from-45% to-raised/40"
      aria-hidden="true"
    />
    <span
      class="grid size-6 shrink-0 place-items-center rounded-full font-mono text-xs"
      :class="costClass(card)"
      ><span class="sr-only">{{ $t('deck.cost') }}</span
      >{{ card.cost }}</span
    >
    <slot />
  </li>
</template>
