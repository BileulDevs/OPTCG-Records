<script setup lang="ts">
// The figures of a deck, one chart at a time: swiped, or moved with the arrows.
const props = defineProps<{ lines: DeckLine[] }>()
const { t } = useI18n()

const stats = computed(() => deckStats(props.lines))
const figures = computed(() => [
  { key: 'counter2000', value: stats.value.counter2000 },
  { key: 'counter1000', value: stats.value.counter1000 },
  { key: 'bricks', value: stats.value.bricks },
])
/** The last column holds everything above it. */
const columns = (counts: number[], unit = '') =>
  counts.map((count, i) => ({
    label: `${i}${i ? unit : ''}${i === counts.length - 1 ? '+' : ''}`,
    count,
  }))
const values = (group: 'type' | 'attribute', counts: Record<string, number>) =>
  Object.entries(counts).map(([value, count]) => ({
    label: cardValueLabel(t, group, value),
    count,
    icon: group === 'attribute' ? attributesIcon([value]) : null,
  }))
const charts = computed(() => [
  { title: t('deck.curve'), bars: columns(stats.value.cost) },
  { title: t('deck.powerCurve'), bars: columns(stats.value.power, 'k') },
  {
    title: t('filters.type'),
    bars: values('type', stats.value.type),
    isRows: true,
  },
  {
    title: t('filters.rarity'),
    bars: Object.entries(stats.value.rarity).map(([label, count]) => ({
      label,
      count,
    })),
  },
  {
    title: t('filters.attribute'),
    bars: values('attribute', stats.value.attribute),
    isRows: true,
  },
])

/** Without a scroll event for this long, a swipe is over. */
const SETTLED_MS = 120
const rail = useTemplateRef('rail')
const railId = useId()
const shown = ref(0)
let settled: ReturnType<typeof setTimeout> | undefined
function show(index: number) {
  shown.value = index
  rail.value?.scrollTo({ left: index * rail.value.clientWidth })
}
function onScroll() {
  clearTimeout(settled)
  settled = setTimeout(() => {
    if (rail.value?.clientWidth)
      shown.value = Math.round(rail.value.scrollLeft / rail.value.clientWidth)
  }, SETTLED_MS)
}
onBeforeUnmount(() => clearTimeout(settled))
const arrows = computed(() => [
  { icon: '←', label: t('deck.previousChart'), to: shown.value - 1 },
  { icon: '→', label: t('deck.nextChart'), to: shown.value + 1 },
])
</script>

<template>
  <div>
    <ul
      :id="railId"
      ref="rail"
      class="relative -mx-1 flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      tabindex="0"
      :aria-label="$t('deck.charts')"
      @scroll.passive="onScroll"
    >
      <li
        v-for="(chart, index) in charts"
        :key="chart.title"
        class="flex w-full shrink-0 snap-start snap-always flex-col gap-5 px-1"
      >
        <dl
          v-if="index === 0"
          class="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-line"
        >
          <div
            v-for="{ key, value } in figures"
            :key="key"
            class="flex flex-col-reverse justify-end gap-0.5 bg-page/60 px-1 py-2.5 text-center"
            :title="key === 'bricks' ? $t('deck.bricksHint') : undefined"
          >
            <dt class="text-[0.6875rem] text-muted">{{ $t(`deck.${key}`) }}</dt>
            <dd class="display text-xl tabular-nums">{{ value }}</dd>
          </div>
        </dl>
        <DeckChart v-bind="chart" class="flex-1" />
      </li>
    </ul>
    <div class="mt-3 flex items-center justify-center gap-3">
      <template v-for="({ icon, label, to }, side) in arrows" :key="icon">
        <span v-if="side" class="flex gap-1.5" aria-hidden="true">
          <span
            v-for="(chart, index) in charts"
            :key="chart.title"
            class="h-1.5 rounded-full transition-[width,background-color] duration-300"
            :class="index === shown ? 'w-4 bg-yolk' : 'w-1.5 bg-line-strong'"
          />
        </span>
        <button
          type="button"
          class="grid size-8 cursor-pointer place-items-center rounded-full border border-line-strong text-sm leading-none transition-[border-color,background-color,color,opacity] hover:border-yolk hover:bg-yolk hover:text-on-yolk disabled:pointer-events-none disabled:opacity-30"
          :disabled="!charts[to]"
          :aria-label="label"
          :aria-controls="railId"
          @click="show(to)"
        >
          <span aria-hidden="true">{{ icon }}</span>
        </button>
      </template>
    </div>
  </div>
</template>
