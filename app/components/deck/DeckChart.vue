<script setup lang="ts">
// Copies per value, as columns, or as rows when the values have long names.
const props = defineProps<{
  title: string
  /** The icon is only drawn in rows. */
  bars: { label: string; count: number; icon?: string | null }[]
  isRows?: boolean
}>()

const highest = computed(() => Math.max(...props.bars.map((b) => b.count), 1))
const share = (count: number) => count / highest.value
const titleId = useId()
</script>

<template>
  <div class="flex flex-col gap-2">
    <p :id="titleId" class="eyebrow">{{ title }}</p>
    <ol
      v-if="isRows"
      :aria-labelledby="titleId"
      class="grid flex-1 grid-cols-[auto_1fr_auto] content-evenly gap-x-3 text-xs"
    >
      <li
        v-for="{ label, count, icon } in bars"
        :key="label"
        class="col-span-3 grid grid-cols-subgrid items-center"
      >
        <span class="flex items-center gap-2 text-muted">
          <img
            v-if="icon"
            :src="icon"
            alt=""
            width="20"
            height="20"
            class="size-5"
          />{{ label }}
        </span>
        <span
          class="block h-2 rounded-r-[3px] transition-[width] duration-500 ease-[var(--ease-out-expo)]"
          :class="count ? 'bg-yolk' : 'bg-line-strong'"
          :style="{ width: count ? `${share(count) * 100}%` : '2px' }"
          aria-hidden="true"
        />
        <span class="text-right font-mono tabular-nums">{{ count }}</span>
      </li>
    </ol>
    <ol
      v-else
      :aria-labelledby="titleId"
      class="flex min-h-20 flex-1 items-stretch gap-1"
    >
      <li
        v-for="{ label, count } in bars"
        :key="label"
        class="flex min-w-0 flex-1 flex-col items-center justify-end gap-1 text-center font-mono text-[0.625rem] leading-none whitespace-nowrap"
      >
        <span class="sr-only">{{ label }}:</span>
        <span :class="!count && 'sr-only'">{{ count }}</span>
        <span
          class="block w-full max-w-7 rounded-t-[3px] transition-[height] duration-500 ease-[var(--ease-out-expo)]"
          :class="count ? 'bg-yolk' : 'bg-line-strong'"
          :style="{
            height: count ? `calc((100% - 1.75rem) * ${share(count)})` : '2px',
          }"
          aria-hidden="true"
        />
        <span class="text-muted" aria-hidden="true">{{ label }}</span>
      </li>
    </ol>
  </div>
</template>
