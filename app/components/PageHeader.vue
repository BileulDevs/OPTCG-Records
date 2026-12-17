<script setup lang="ts">
defineProps<{ eyebrow: string; title: string }>()
</script>

<template>
  <header
    class="grid gap-6 border-b border-line pb-8 lg:grid-cols-12 lg:items-end"
  >
    <div class="lg:col-span-7">
      <p class="eyebrow">{{ eyebrow }}</p>
      <h1 class="display mt-3 text-5xl wrap-anywhere sm:text-7xl">
        {{ title }}
      </h1>
      <div
        v-if="$slots.lead"
        class="mt-6 max-w-2xl text-lg leading-relaxed text-muted"
      >
        <slot name="lead" />
      </div>
    </div>
    <div v-if="$slots.aside" class="lg:col-span-5 lg:justify-self-end">
      <slot name="aside" />
    </div>
  </header>
</template>
