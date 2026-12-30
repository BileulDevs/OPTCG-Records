<script setup lang="ts">
const props = defineProps<{
  label: string
  sections: { id: string; label: string; count?: number }[]
}>()

const { number } = useFormat()

// Reading line: under the header and this bar, where a jump puts a title (scroll-mt-32).
const { active, select } = useScrollSpy(
  () => props.sections.map(({ id }) => id),
  140,
)

const bar = useTemplateRef('bar')
// The bar is wider than a phone: it follows the section being read.
watch(
  active,
  () => {
    const nav = bar.value
    const link = nav?.querySelector<HTMLElement>('[aria-current]')
    if (nav && link)
      nav.scrollTo({
        left: link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2,
        behavior: 'smooth',
      })
  },
  { flush: 'post' },
)

function jump(id: string) {
  select(id)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
  // The hash, without a jump; vue-router's entry state is kept.
  history.replaceState(history.state, '', `#${id}`)
}
</script>

<template>
  <nav
    ref="bar"
    :aria-label="label"
    class="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
  >
    <!-- Not -mx-3: the bar would have 12 px to scroll on the right, even when everything fits. -->
    <ul class="-ml-3 flex font-mono text-xs whitespace-nowrap">
      <li v-for="section in sections" :key="section.id">
        <a
          :href="`#${section.id}`"
          class="block px-3 py-4 transition-colors hover:text-yolk focus-visible:-outline-offset-2"
          :class="active === section.id ? 'text-yolk' : 'text-muted'"
          :aria-current="active === section.id ? 'location' : undefined"
          @click.prevent="jump(section.id)"
        >
          {{ section.label }}
          <span v-if="section.count" class="text-faint">{{
            number(section.count)
          }}</span>
        </a>
      </li>
    </ul>
  </nav>
</template>
