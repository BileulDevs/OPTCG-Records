<script setup lang="ts">
const { siteName, repoUrl } = useRuntimeConfig().public
const { t } = useI18n()
const links = computed(() => [
  { to: '/cards', label: t('nav.cards') },
  { to: '/sets', label: t('nav.sets') },
  { to: '/characters', label: t('nav.characters') },
  { to: '/decklist', label: t('nav.decklist') },
  { to: '/sleeves', label: t('nav.sleeves') },
  { to: '/restrictions', label: t('nav.restrictions') },
  { to: '/api-docs', label: t('nav.api') },
])

const route = useRoute()
const inSection = (to: string) => `${route.path}/`.startsWith(`${to}/`)
const isHome = computed(() => route.path === '/')

const menu = useTemplateRef('menu')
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
          ? 'border-line bg-page/95 has-[#site-menu:popover-open]:bg-page'
          : 'border-transparent bg-gradient-to-b from-page/70 to-transparent bg-origin-border has-[#site-menu:popover-open]:from-page has-[#site-menu:popover-open]:to-page'
      "
    >
      <nav
        class="shell flex h-16 items-center justify-between gap-6"
        :aria-label="t('nav.label')"
      >
        <NuxtLink
          to="/"
          class="group flex shrink-0 items-center gap-2.5"
          :aria-label="t('nav.home', { siteName })"
        >
          <AppLogo
            class="h-9 w-auto transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-115"
          />
          <span
            class="display text-[0.95rem] tracking-[-0.02em] whitespace-nowrap"
            >{{ siteName }}</span
          >
        </NuxtLink>

        <div class="hidden items-center gap-4 lg:flex">
          <ul class="flex items-center gap-2 text-sm">
            <li v-for="link in links" :key="link.to">
              <NuxtLink
                :to="link.to"
                class="rounded-full px-3 py-1.5 text-shell/75 transition-colors hover:text-yolk"
                :class="{ '!text-shell': inSection(link.to) }"
              >
                {{ link.label }}
              </NuxtLink>
            </li>
          </ul>
          <LanguageSwitcher />
        </div>

        <button
          type="button"
          popovertarget="site-menu"
          class="-mr-2 grid size-11 cursor-pointer place-items-center lg:hidden"
          :aria-label="t('nav.menu')"
        >
          <svg
            viewBox="0 0 24 24"
            class="size-6"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <div
          id="site-menu"
          ref="menu"
          popover
          class="inset-x-0 top-16 bottom-auto m-0 w-full max-w-none border-b border-line bg-page text-shell backdrop:top-16 backdrop:bg-black/60 lg:hidden"
        >
          <ul class="shell divide-y divide-line py-2">
            <li v-for="link in links" :key="link.to">
              <NuxtLink
                :to="link.to"
                class="display block py-4 text-xl transition-colors hover:text-yolk"
                :class="{ 'text-yolk': inSection(link.to) }"
                @click="menu?.hidePopover()"
              >
                {{ link.label }}
              </NuxtLink>
            </li>
            <li class="py-4"><LanguageSwitcher /></li>
          </ul>
        </div>
      </nav>
    </header>

    <main id="main" class="flex-1 pt-16">
      <slot />
    </main>

    <footer class="mt-24 border-t border-line">
      <div class="shell grid gap-12 py-14 md:grid-cols-12">
        <div class="space-y-5 md:col-span-6">
          <p class="flex items-center gap-3">
            <AppLogo class="h-9 w-auto" />
            <span class="display text-2xl">{{ siteName }}</span>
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
                  :href="repoUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="link"
                  >{{ t('footer.source') }}</a
                >
              </li>
              <li>
                <a
                  href="https://www.instagram.com/optcg.records/"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="link"
                  >Instagram ↗</a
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
