<script setup lang="ts">
withDefaults(defineProps<{ title: string; tone?: 'empty' | 'error' }>(), {
  tone: 'empty',
})
</script>

<template>
  <div
    :role="tone === 'error' ? 'alert' : undefined"
    class="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-16 text-center"
    :class="tone === 'error' ? 'border-danger/40' : 'border-line-strong'"
  >
    <AppLogo class="h-10 w-auto" />
    <p class="display text-lg">{{ title }}</p>
    <div v-if="$slots.default" class="max-w-md text-sm text-muted">
      <slot />
    </div>
    <div v-if="$slots.action" class="pt-2"><slot name="action" /></div>
  </div>
</template>
