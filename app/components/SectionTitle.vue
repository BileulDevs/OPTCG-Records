<script setup lang="ts">
defineProps<{ title: string; count: string }>()
</script>

<template>
  <h2 class="flex flex-wrap items-baseline gap-x-4">
    <span class="display text-2xl sm:text-3xl">{{ title }}</span>
    <span class="font-mono text-xs text-muted">{{ count }}</span>
  </h2>
</template>
