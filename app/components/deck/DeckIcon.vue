<script setup lang="ts">
const PATHS = {
  link: 'M8.5 11.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1m1 4a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1',
  copy: 'M7.5 7.5h9v9h-9zM12.5 7.5v-4h-9v9h4',
  paste:
    'M7 4H4.2v13h11.6V4H13M7 2.6h6v3H7zM10 8.4v5.2m-2.2-2.2 2.2 2.2 2.2-2.2',
  check: 'm4 10.5 4 4 8-9',
  add: 'M10 4v12M4 10h12',
  picture: 'M3 4h14v12H3zm0 9 4-4 3.5 3.5L13 10l4 4M13 7.2h.01',
  keep: 'M5.5 3h9v14L10 13.4 5.5 17z',
  cards:
    'M4.2 6h6.1a1.2 1.2 0 0 1 1.2 1.2v8.6a1.2 1.2 0 0 1-1.2 1.2H4.2A1.2 1.2 0 0 1 3 15.8V7.2A1.2 1.2 0 0 1 4.2 6zM7.6 3l7.9 1.9a1.2 1.2 0 0 1 .9 1.45l-1.9 8.1',
}
defineProps<{ name: keyof typeof PATHS }>()
</script>

<template>
  <svg
    viewBox="0 0 20 20"
    class="size-4 shrink-0"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="PATHS[name]" />
  </svg>
</template>
