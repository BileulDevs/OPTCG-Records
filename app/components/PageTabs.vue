<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  label: string
  tabs: { to: RouteLocationRaw; label: string }[]
}>()
</script>

<template>
  <div
    class="flex flex-wrap-reverse items-center justify-between gap-x-4 border-b border-line"
  >
    <nav :aria-label="label">
      <ul class="flex gap-8 font-mono text-xs">
        <li v-for="tab in tabs" :key="tab.label">
          <!-- replace: switching tabs adds no history entry, as on a set page. -->
          <NuxtLink
            :to="tab.to"
            replace
            class="-mb-px flex border-b-2 border-transparent py-4 text-muted transition-colors hover:text-shell"
            exact-active-class="!border-yolk !text-shell"
          >
            {{ tab.label }}
          </NuxtLink>
        </li>
      </ul>
    </nav>
    <slot />
  </div>
</template>
