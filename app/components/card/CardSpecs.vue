<script setup lang="ts">
import type { CardItem } from '#shared/schemas/card'

const props = defineProps<{ card: CardItem }>()
const { t } = useI18n()

const dash = (value: number | string | null) => value ?? '—'

/**
 * The stats printed on the card, the game ones first in large numerals. A Leader shows
 * its life where other cards show their cost; a DON!! card has no stat, only its version,
 * and a trophy card only its rarity.
 */
const specs = computed(() => {
  const c = props.card
  if (c.type === 'DON')
    return [{ label: t('card.specs.version'), value: c.rarity, big: true }]
  if (c.type === 'Trophy')
    return [{ label: t('card.specs.rarity'), value: rarityLabel(c), big: true }]
  return [
    c.type === 'Leader'
      ? { label: t('card.specs.life'), value: dash(c.life), big: true }
      : { label: t('card.specs.cost'), value: dash(c.cost), big: true },
    { label: t('card.specs.power'), value: dash(c.power), big: true },
    {
      label: t('card.specs.counter'),
      // As printed on the card: "+1000".
      value: c.counter === null ? '—' : `+${c.counter}`,
      big: true,
    },
    {
      label: t('card.specs.attribute'),
      value:
        c.attribute.map((a) => cardValueLabel(t, 'attribute', a)).join(' / ') ||
        '—',
      big: false,
      // The printed icon, as in the filters; a pair has its own split icon.
      icon: attributesIcon(c.attribute),
    },
    {
      label: t('card.specs.block'),
      value: dash(c.block),
      big: false,
      // Drawn as printed on the card: the number inside its Devil Fruit.
      block: c.block,
    },
    { label: t('card.specs.rarity'), value: rarityLabel(c), big: false },
  ]
})

/** A DON!! or trophy card has a single spec: its box fits the word, never cut. */
const single = computed(() => specs.value.length === 1)
</script>

<template>
  <dl
    class="grid border-t border-l border-line"
    :class="single ? 'w-fit grid-cols-1' : 'grid-cols-2 sm:grid-cols-3'"
  >
    <div
      v-for="spec in specs"
      :key="spec.label"
      class="border-r border-b border-line p-5"
      :class="{ '@container': !single }"
    >
      <dt class="eyebrow">{{ spec.label }}</dt>
      <!-- With an icon, the text wraps instead of being cut: "Strike / Wisdom" needs the
           room the icon takes. -->
      <dd
        v-if="'icon' in spec && spec.icon"
        class="mt-2 flex items-center gap-2 text-lg leading-snug font-medium"
      >
        <!-- Its name follows as text, so no alt. Pair icons are not all square. -->
        <img
          :src="spec.icon"
          alt=""
          width="24"
          height="24"
          class="size-6 shrink-0 object-contain"
        />
        <span class="min-w-0">{{ spec.value }}</span>
      </dd>
      <!-- One text line high, like its neighbors: the stem rises into the margin. -->
      <dd v-else-if="'block' in spec && spec.block" class="mt-2 h-7">
        <BlockIcon :block="spec.block" class="relative -top-1.5 h-8 w-auto" />
      </dd>
      <dd
        v-else
        class="mt-2 tabular-nums"
        :class="
          single
            ? 'display text-4xl whitespace-nowrap'
            : spec.big
              ? 'display truncate text-[clamp(1.25rem,24cqi,2.25rem)]'
              : 'text-lg font-medium'
        "
        :title="String(spec.value)"
      >
        {{ spec.value }}
      </dd>
    </div>
  </dl>
</template>
