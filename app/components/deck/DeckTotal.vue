<script setup lang="ts">
/** `isList`: cards without a Leader, not a deck of a given size. */
defineProps<{ total: number; isList?: boolean }>()
</script>

<template>
  <div>
    <p class="flex items-baseline gap-1.5" aria-live="polite">
      <span
        class="display text-3xl tabular-nums"
        :class="{
          'text-yolk': !isList && total === DECK_SIZE,
          'text-danger': !isList && total > DECK_SIZE,
        }"
        >{{ total }}</span
      >
      <span class="font-mono text-sm text-muted">{{
        isList
          ? $t('deck.cardUnit', total)
          : `/ ${$t('common.cardCount', { count: DECK_SIZE }, DECK_SIZE)}`
      }}</span>
    </p>
    <div v-if="!isList" class="mt-2 h-1 overflow-hidden rounded-full bg-line">
      <div
        class="h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-expo)]"
        :class="total > DECK_SIZE ? 'bg-danger' : 'bg-yolk'"
        :style="{ width: `${Math.min(total / DECK_SIZE, 1) * 100}%` }"
      />
    </div>
  </div>
</template>
