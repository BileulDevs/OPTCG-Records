<script setup lang="ts">
defineProps<{ src: string; alt: string; eager?: boolean }>()

// On the page a visitor lands on, an urgent picture shows as it arrives: it does not wait for
// the scripts to fade in.
const isFirstPage = import.meta.server || useNuxtApp().isHydrating

const failed = ref(false)
const loaded = ref(false)
const image = useTemplateRef('image')

// An image that loaded or failed before hydration fired its event too early for Vue to see it.
onMounted(() => {
  const img = image.value
  if (!img?.complete) return
  if (img.naturalWidth === 0) failed.value = true
  else loaded.value = true
})
</script>

<template>
  <div
    class="card-corners relative aspect-[600/838] w-full overflow-hidden bg-raised-2"
    :class="{ skeleton: !loaded && !failed }"
  >
    <img
      v-if="!failed"
      ref="image"
      :src="src"
      :alt="alt"
      width="600"
      height="838"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : undefined"
      decoding="async"
      class="h-full w-full object-cover transition-opacity duration-500"
      :class="loaded || (eager && isFirstPage) ? 'opacity-100' : 'opacity-0'"
      @load="loaded = true"
      @error="failed = true"
    />
    <div
      v-else
      class="flex h-full flex-col items-center justify-center gap-2 p-3 text-center"
    >
      <AppLogo class="h-7 w-auto" />
      <span
        class="font-mono text-[0.625rem] tracking-wider text-muted uppercase"
      >
        {{ $t('card.imageUnavailable') }}
      </span>
    </div>
  </div>
</template>
