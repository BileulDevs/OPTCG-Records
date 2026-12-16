<script setup lang="ts">
// Back to the page the visitor came from (the sets, the restrictions, a filtered list…), at the
// scroll position they left it (app/router.options.ts), whatever tab or page of this one
// they opened since (plugins/previous-page.client.ts); only when it is on this site.
// On a direct visit the breadcrumb is the way out.
const router = useRouter()
const entry = useState<PageEntry | null>('page-entry', () => null)

function back() {
  const position = Number(window.history.state?.position ?? 0)
  router.go((entry.value?.pageStart ?? position) - position - 1)
}
</script>

<template>
  <template v-if="entry?.pageHasBack">
    <button
      type="button"
      class="group flex cursor-pointer items-center gap-1.5 font-mono text-xs text-muted transition-colors hover:text-yolk"
      @click="back"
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
