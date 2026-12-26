<script setup lang="ts">
const props = defineProps<{ code: string; label: string }>()

const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  try {
    await navigator.clipboard.writeText(props.code)
    copied.value = true
    clearTimeout(timer)
    timer = setTimeout(() => (copied.value = false), 1800)
  } catch {
    // Clipboard refused (insecure context, permission): the text stays selectable.
    copied.value = false
  }
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div
    class="group relative overflow-hidden rounded-lg border border-line bg-page"
  >
    <ScrollArea :label="label">
      <pre
        class="w-max p-4 pr-24 font-mono text-[0.8125rem] leading-relaxed text-shell/90"
      ><code>{{ code }}</code></pre>
    </ScrollArea>
    <button
      type="button"
      class="absolute top-2.5 right-2.5 rounded-full border border-line-strong bg-raised px-3 py-1 font-mono text-[0.6875rem] text-muted transition-colors hover:border-shell hover:text-shell"
      @click="copy"
    >
      <span aria-live="polite">{{
        copied ? $t('common.copied') : $t('common.copy')
      }}</span>
    </button>
  </div>
</template>
