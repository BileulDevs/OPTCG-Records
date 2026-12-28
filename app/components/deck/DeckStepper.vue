<script setup lang="ts">
defineProps<{ count: number; name: string; canAdd: boolean }>()
const emit = defineEmits<{ add: []; remove: [] }>()

const BUTTON =
  'grid size-7 cursor-pointer place-items-center rounded-full border border-line-strong bg-page/70 text-base leading-none text-shell transition-colors hover:border-yolk hover:text-yolk disabled:cursor-default disabled:border-line disabled:text-faint'
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-0.5 select-none">
    <button
      type="button"
      :class="BUTTON"
      :disabled="count === 0"
      :aria-label="$t('deck.removeOne', { name })"
      @click="emit('remove')"
    >
      −
    </button>
    <span
      class="w-5 text-center font-mono text-sm tabular-nums"
      :class="count ? 'text-shell' : 'text-faint'"
      >{{ count }}</span
    >
    <button
      type="button"
      :class="BUTTON"
      :disabled="!canAdd"
      :aria-label="$t('deck.addOne', { name })"
      @click="emit('add')"
    >
      +
    </button>
  </span>
</template>
