<script setup lang="ts">
const TABS = [
  { to: '/restrictions', label: 'banlist.tabs.cards' },
  { to: '/restrictions/blocks', label: 'banlist.tabs.blocks' },
]
</script>

<template>
  <div
    class="flex flex-wrap-reverse items-center justify-between gap-x-8 border-b border-line"
  >
    <nav :aria-label="$t('banlist.tabs.label')">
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
    <NuxtLink to="/decklist/check" class="tool -mx-2.5 my-2"
      >{{ $t('banlist.checkDeck') }}<span aria-hidden="true">→</span></NuxtLink
    >
  </div>
</template>
