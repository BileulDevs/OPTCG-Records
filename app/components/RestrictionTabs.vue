<script setup lang="ts">
// The two sides of deck legality: the official banlist and the block rotation.
const TABS = [
  { to: '/restrictions', label: 'banlist.tabs.cards' },
  { to: '/restrictions/blocks', label: 'banlist.tabs.blocks' },
]
</script>

<template>
  <nav :aria-label="$t('banlist.tabs.label')" class="border-b border-line">
    <ul class="flex gap-8 font-mono text-xs">
      <li v-for="tab in TABS" :key="tab.to">
        <!-- replace: switching tabs adds no history entry, as on a set page. -->
        <NuxtLink
          :to="tab.to"
          replace
          class="-mb-px flex border-b-2 border-transparent py-4 text-muted transition-colors hover:text-shell"
          exact-active-class="!border-yolk !text-shell"
        >
          {{ $t(tab.label) }}
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
