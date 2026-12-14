<script setup lang="ts">
import type { COLORS } from '#shared/card-values'

const props = defineProps<{ colors: (typeof COLORS)[number][] }>()
const { t } = useI18n()
const label = computed(() =>
  props.colors.map((c) => t(`colors.${c}`)).join(' / '),
)
</script>

<template>
  <span
    v-if="colors.length"
    class="inline-flex items-center gap-1"
    :title="label"
  >
    <span
      v-for="color in colors"
      :key="color"
      class="ml-px size-2 shrink-0 rounded-full ring-1 ring-white/15 ring-inset"
      :class="COLOR_CLASSES[color]"
      aria-hidden="true"
    />
    <span class="sr-only">{{ label }}</span>
  </span>
</template>
