<script setup lang="ts">
// Back to the page the visitor came from (the banlist, a filtered list…), at the scroll
// position they left it (app/router.options.ts); only when it is on this site
// (plugins/previous-page.client.ts). On a direct visit the breadcrumb is the way out.
const router = useRouter()
const canGoBack = useState('has-previous-page', () => false)
</script>

<template>
  <template v-if="canGoBack">
    <button
      type="button"
      class="group flex cursor-pointer items-center gap-1.5 font-mono text-xs text-muted transition-colors hover:text-yolk"
      @click="router.back()"
    >
      <span
        class="transition-transform group-hover:-translate-x-0.5"
        aria-hidden="true"
        >←</span
      >
      {{ $t('card.back') }}
    </button>
    <span class="h-3 w-px bg-line" aria-hidden="true" />
  </template>
</template>
