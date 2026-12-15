<script setup lang="ts">
// The image has an empty alt: the name and number follow as text, a screen reader
// would read them twice.
import type { CardItem } from '#shared/schemas/card'

const props = defineProps<{ card: CardItem; eager?: boolean }>()

// The tile's info line, shortened to stay on one line (the card page shows it all): the
// language suffix of the id is the badge next to it, STANDARD is the plain DON!! version.
const shortId = (id: string) => id.replace(/-(CN|JP|FR)$/, '')
const shortRarity = (card: CardItem) =>
  rarityLabel(card)
    .split(' / ')
    .filter((r) => r !== 'STANDARD')
    .join('/')
/**
 * Characters on the info line: in monospace each is 0.6em wide, so the line's font shrinks
 * below 11px only on a tile too narrow for its own text (40px: dots, badge, gaps).
 */
const chars = computed(
  () =>
    shortId(props.card.id).length +
    shortRarity(props.card).length +
    (showsLanguage(props.card) ? props.card.language.length : 0),
)
</script>

<template>
  <NuxtLink
    :to="{
      path: `/cards/${card.code}`,
      query: card.artVariant ? { variant: card.artVariant } : {},
    }"
    class="group block rounded-[6px] focus-visible:outline-offset-4"
  >
    <TiltCard :max="7">
      <CardImage
        :src="cardImageUrl(card)"
        alt=""
        :eager="eager"
        class="shadow-[0_1px_0_rgb(255_255_255/0.04),0_12px_30px_-12px_rgb(0_0_0/0.8)] transition-shadow duration-500 group-hover:shadow-[0_1px_0_rgb(255_255_255/0.06),0_24px_50px_-16px_rgb(0_0_0/0.9)]"
      />
    </TiltCard>
    <div class="@container mt-3 space-y-1 px-0.5">
      <p
        class="truncate text-[0.9375rem] leading-snug font-medium transition-colors group-hover:text-yolk"
      >
        {{ card.name }}
      </p>
      <p
        class="flex items-center justify-between gap-2 font-mono text-[length:min(0.6875rem,calc((100cqi_-_40px)/(var(--chars)*0.6)))] text-muted"
        :style="{ '--chars': chars }"
      >
        <span class="flex items-center gap-2 truncate">
          <ColorDots :colors="card.colors" />
          <span :title="card.id">{{ shortId(card.id) }}</span>
        </span>
        <span class="flex shrink-0 items-center gap-1.5">
          <span
            v-if="showsLanguage(card)"
            class="rounded-sm bg-yolk/15 px-1 text-yolk"
            >{{ card.language }}</span
          >
          {{ shortRarity(card) }}
        </span>
      </p>
      <p class="sr-only">
        {{ cardValueLabel($t, 'type', card.type) }}
      </p>
    </div>
  </NuxtLink>
</template>
