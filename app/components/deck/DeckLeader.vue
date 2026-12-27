<script setup lang="ts">
// The Leader at the top of a deck list, with its art behind it.
import type { CardItem } from '#shared/schemas/card'

defineProps<{ leader: CardItem; titleId: string }>()
</script>

<template>
  <div class="relative isolate overflow-hidden p-4">
    <img
      :src="cardImageUrl(leader)"
      alt=""
      class="absolute inset-y-0 right-0 -z-10 h-full w-3/5 scale-115 object-cover object-[50%_18%]"
    />
    <div
      class="absolute -inset-px -z-10 bg-gradient-to-r from-raised from-40% via-raised/80 via-65% to-raised/10"
      aria-hidden="true"
    />
    <p class="flex items-center gap-2 font-mono text-xs text-muted">
      <ColorDots :colors="leader.colors" />{{ leader.id }}
    </p>
    <h2 :id="titleId" class="display mt-1 max-w-[70%] text-lg">
      {{ leader.name }}
    </h2>
    <slot />
  </div>
</template>
