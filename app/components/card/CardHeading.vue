<script setup lang="ts">
import type { CardItem } from '#shared/schemas/card'

const props = defineProps<{ card: CardItem }>()

/**
 * The name cut where a line may break. Names glue their words with dots, brackets, quotes
 * and capitals ("Marshall.D.Teach", "Miss.MerryChristmas(Drophy)", 'Eustass"Captain"Kid'),
 * so without these breaks the browser would cut a word anywhere ("Marshall.D.T" / "each").
 */
const nameParts = computed(() =>
  props.card.name.split(/(?<=[.)"])|(?=[("])|(?<=[a-z])(?=[A-Z])/),
)
</script>

<template>
  <header class="@container">
    <p class="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="text-yolk">{{ card.code }}</span>
      <span>{{ cardValueLabel($t, 'type', card.type) }}</span>
      <span>{{ rarityLabel(card) }}</span>
      <span v-if="showsLanguage(card)">{{ card.language }}</span>
    </p>
    <h1
      class="display mt-4 text-[clamp(2rem,11cqi,4.75rem)] leading-[0.95] break-words"
    >
      <template v-for="(part, i) in nameParts" :key="i"
        >{{ part }}<wbr
      /></template>
    </h1>
    <ul
      v-if="card.colors.length"
      class="mt-6 flex flex-wrap gap-2"
      :aria-label="$t('card.colors')"
    >
      <li
        v-for="color in card.colors"
        :key="color"
        class="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs"
      >
        <span
          class="size-2.5 rounded-full ring-1 ring-white/15"
          :class="COLOR_CLASSES[color]"
          aria-hidden="true"
        />
        {{ $t(`colors.${color}`) }}
      </li>
    </ul>
  </header>
</template>
