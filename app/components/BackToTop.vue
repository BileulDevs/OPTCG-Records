<script setup lang="ts">
const isShown = ref(false)
function onScroll() {
  isShown.value = window.scrollY > window.innerHeight
}
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))

function toTop() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  // The button is about to hide: without this, the next Tab would go on from the end of the page.
  const title = document.querySelector('h1')
  if (!title) return
  title.tabIndex = -1
  title.focus({ preventScroll: true })
}
</script>

<template>
  <button
    type="button"
    class="fixed right-4 bottom-4 z-20 flex size-11 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-raised transition-[border-color,background-color,color,opacity,visibility] hover:border-yolk hover:bg-yolk hover:text-on-yolk lg:right-2.5"
    :class="{ 'invisible opacity-0': !isShown }"
    :aria-label="$t('common.backToTop')"
    @click="toTop"
  >
    <span aria-hidden="true">↑</span>
  </button>
</template>
