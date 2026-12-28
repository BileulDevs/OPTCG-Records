<script setup lang="ts">
const router = useRouter()
// Read once: while this page fades out, the state is already the one of the next page.
const entry = useState<PageEntry | null>('page-entry', () => null).value

function back() {
  const position = Number(window.history.state?.position ?? 0)
  router.go((entry?.pageStart ?? position) - position - 1)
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
