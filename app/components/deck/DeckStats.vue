<script setup lang="ts">
const props = defineProps<{ lines: DeckLine[] }>()

const stats = computed(() => deckStats(props.lines))
const highest = computed(() => Math.max(...stats.value.curve, 1))
const isLast = (cost: number) => cost === stats.value.curve.length - 1
const figures = computed(() => [
  { key: 'counter2000', value: stats.value.counter2000 },
  { key: 'counter1000', value: stats.value.counter1000 },
  { key: 'bricks', value: stats.value.bricks },
])
</script>

<template>
  <div class="space-y-5">
    <dl class="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-line">
      <div
        v-for="{ key, value } in figures"
        :key="key"
        class="flex flex-col-reverse justify-end bg-page/60 px-3 py-2.5"
        :title="key === 'bricks' ? $t('deck.bricksHint') : undefined"
      >
        <dt class="text-[0.6875rem] text-muted">{{ $t(`deck.${key}`) }}</dt>
        <dd class="display text-xl tabular-nums">{{ value }}</dd>
      </div>
    </dl>
    <div>
      <p class="eyebrow">{{ $t('deck.curve') }}</p>
      <ol class="mt-2 flex h-20 items-end gap-1">
        <li
          v-for="(count, cost) in stats.curve"
          :key="cost"
          class="flex h-full flex-1 flex-col justify-end gap-1 text-center font-mono text-[0.625rem] leading-none"
        >
          <span class="sr-only">{{
            $t('deck.costCount', { cost: isLast(cost) ? `${cost}+` : cost })
          }}</span>
          <span :class="!count && 'sr-only'">{{ count }}</span>
          <span
            class="block rounded-t-[3px] transition-[height] duration-500 ease-[var(--ease-out-expo)]"
            :class="count ? 'bg-yolk' : 'bg-line-strong'"
            :style="{ height: count ? `${(count / highest) * 60}%` : '2px' }"
            aria-hidden="true"
          />
          <span class="text-muted" aria-hidden="true"
            >{{ cost }}{{ isLast(cost) ? '+' : '' }}</span
          >
        </li>
      </ol>
    </div>
  </div>
</template>
