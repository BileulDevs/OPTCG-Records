<script setup lang="ts">
defineProps<{ label: string }>()

const area = useTemplateRef('area')
/** A stop of the Tab key only when there is something to scroll to. */
const isScrollable = ref(false)
let observer: ResizeObserver | undefined

onMounted(() => {
  const el = area.value!
  observer = new ResizeObserver(() => {
    isScrollable.value = el.scrollWidth > el.clientWidth
  })
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div
    ref="area"
    class="overflow-x-auto"
    :role="isScrollable ? 'region' : undefined"
    :aria-label="isScrollable ? label : undefined"
    :tabindex="isScrollable ? 0 : undefined"
  >
    <slot />
  </div>
</template>
