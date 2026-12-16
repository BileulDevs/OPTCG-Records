<script setup lang="ts">
// Over the home video the header is clear; it turns solid once the page scrolls.
const { t } = useI18n()
const links = computed(() => [
  { to: '/cards', label: t('nav.cards') },
  { to: '/sets', label: t('nav.sets') },
  { to: '/sleeves', label: t('nav.sleeves') },
  { to: '/restrictions', label: t('nav.restrictions') },
  { to: '/api-docs', label: t('nav.api') },
])

const route = useRoute()
const isHome = computed(() => route.path === '/')

// The bar is clear only at the top of the home page, over the video.
const scrolled = ref(false)
const solid = computed(() => !isHome.value || scrolled.value)
function onScroll() {
  scrolled.value = window.scrollY > 24
}
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <a
      href="#main"
      class="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60]"
    >
      {{ t('nav.skip') }}
    </a>

    <header
      class="fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-300"
      :class="
        solid
          ? 'border-line bg-page/95'
          : 'border-transparent bg-gradient-to-b from-page/70 to-transparent bg-origin-border'
      "
    >
      <nav
        class="shell flex h-16 items-center justify-between gap-2 sm:gap-6"
        :aria-label="t('nav.label')"
      >
        <NuxtLink
          to="/"
          class="group flex items-center gap-2.5"
          :aria-label="t('nav.home')"
        >
          <AppLogo
            class="h-9 w-auto transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-115"
          />
          <!-- The logo alone on phones: the four links need the width. -->
          <span
            class="display hidden text-[0.95rem] tracking-[-0.02em] whitespace-nowrap sm:inline"
            >Punk-Records</span
          >
        </NuxtLink>

        <div class="flex items-center gap-2 sm:gap-4">
          <!-- Tighter on phones, so the five links leave the logo its width. -->
          <ul class="flex items-center text-[0.8125rem] sm:gap-2 sm:text-sm">
            <li v-for="link in links" :key="link.to">
              <NuxtLink
                :to="link.to"
                class="rounded-full px-[1.25vw] py-1.5 text-shell/75 transition-colors hover:text-shell sm:px-3"
                active-class="!text-shell"
              >
                {{ link.label }}
              </NuxtLink>
            </li>
          </ul>
          <!-- Phones lack the width next to the five links: the footer has it too. -->
          <div class="hidden sm:block"><LanguageSwitcher /></div>
        </div>
      </nav>
    </header>

    <main id="main" class="flex-1" :class="{ 'pt-16': !isHome }">
      <slot />
    </main>

    <footer class="mt-24 border-t border-line">
      <div class="shell grid gap-12 py-14 md:grid-cols-12">
        <div class="space-y-5 md:col-span-6">
          <p class="flex items-center gap-3">
            <AppLogo class="h-9 w-auto" />
            <span class="display text-2xl">Punk-Records</span>
          </p>
          <p class="max-w-md text-sm leading-relaxed text-muted">
            {{ t('footer.tagline') }}
          </p>
        </div>

        <nav
          :aria-label="t('footer.label')"
          class="grid grid-cols-2 gap-8 text-sm md:col-span-6 md:justify-items-end"
        >
          <div class="space-y-3">
            <p class="eyebrow">{{ t('footer.explore') }}</p>
            <ul class="space-y-2">
              <li v-for="link in links" :key="link.to">
                <NuxtLink :to="link.to" class="link">{{ link.label }}</NuxtLink>
              </li>
            </ul>
          </div>
          <div class="space-y-3">
            <p class="eyebrow">{{ t('footer.project') }}</p>
            <ul class="space-y-2">
              <li>
                <NuxtLink to="/about" class="link">{{
                  t('footer.about')
                }}</NuxtLink>
              </li>
              <li>
                <a
                  href="https://github.com/BileulDevs/Punk-Records"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="link"
                  >{{ t('footer.source') }}</a
                >
              </li>
              <li class="pt-1"><LanguageSwitcher /></li>
            </ul>
          </div>
        </nav>
      </div>
    </footer>
  </div>
</template>
