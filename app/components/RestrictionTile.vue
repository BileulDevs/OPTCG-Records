<script setup lang="ts">
// A card of the banlist or of the block exceptions: its base print, linked to its page. The image has an empty alt:
// the name and number follow as text.
import type { RestrictionCard } from '#shared/schemas/restrictions'

defineProps<{ card: RestrictionCard }>()
</script>

<template>
  <NuxtLink
    :to="`/cards/${card.code}`"
    class="group block rounded-[6px] focus-visible:outline-offset-4"
  >
    <TiltCard :max="7">
      <CardImage
        :src="cardImageUrl({ id: card.code, type: card.type })"
        alt=""
        class="shadow-[0_12px_30px_-12px_rgb(0_0_0/0.8)]"
      />
    </TiltCard>
    <p
      class="mt-3 truncate text-[0.9375rem] leading-snug font-medium transition-colors group-hover:text-yolk"
    >
      {{ card.name ?? card.code }}
    </p>
    <p
      class="mt-1 flex items-center gap-2 font-mono text-[0.6875rem] text-muted"
    >
      <ColorDots :colors="card.colors" />
      {{ card.code }}
    </p>
  </NuxtLink>
</template>
