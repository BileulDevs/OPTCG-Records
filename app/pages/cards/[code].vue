<script setup lang="ts">
import type { CardResponse } from '#shared/schemas/card'

// The template keeps a root <div> even without a card: the page transition needs an
// element, not the comment a lone v-if leaves.

const route = useRoute()
const code = computed(() => String(route.params.code))
const variant = computed(() => queryValue(route.query, 'variant'))

const { data: card, error } = await useFetch<CardResponse>(
  () => `/api/cards/${encodeURIComponent(code.value)}`,
  { query: computed(() => (variant.value ? { variant: variant.value } : {})) },
)
/**
 * The page of the card on an official Bandai site (English, French, Japanese, Chinese list).
 * A variant taken from elsewhere (TCGplayer) links to the English list searched by its card
 * number, which shows the card and its official prints; a card the list lacks gets no link.
 */
const officialSource = computed(() => {
  const found = card.value
  if (!found?.sourceUrl) return null
  const host = new URL(found.sourceUrl).hostname
  if (/(^|\.)onepiece-cardgame\.(com|cn)$/.test(host)) return found.sourceUrl
  return found.artVariant
    ? `https://en.onepiece-cardgame.com/cardlist/?freewords=${found.code}`
    : null
})

/** Language of the image shown: ?lang=jp when the print has an image in it, else its own. */
const imageLanguage = computed(() => {
  const found = card.value
  if (!found) return 'EN'
  const asked = queryValue(route.query, 'lang')?.toUpperCase()
  const own = found.prints.find((p) => p.id === found.id)
  return asked && own?.imageLanguages.some((l) => l === asked)
    ? asked
    : found.language
})
const shownImage = computed(() =>
  card.value
    ? cardImageUrl({ ...card.value, language: imageLanguage.value })
    : '',
)

const { t } = useI18n()
useNotFoundError(error, t('error.cardNotFound'))

const breadcrumbs = computed(() =>
  card.value
    ? [
        { label: t('card.catalogue'), to: '/cards' },
        { label: card.value.set, to: `/sets/${card.value.set}` },
        { label: card.value.id },
      ]
    : [],
)

// Back to the page the visitor came from (the banlist, a filtered list…), with its scroll
// position; only when it is on this site (plugins/previous-page.client.ts). On a direct
// visit the breadcrumb is the way out.
const router = useRouter()
const canGoBack = useState('has-previous-page', () => false)

/** A glow behind the card, drawn from its own colors (yolk for a colorless DON!!). */
const glow = computed(() => {
  const colors = card.value?.colors.map((c) => COLOR_VALUES[c]) ?? []
  const [first = 'var(--color-yolk)', second = first] = colors
  return {
    background: `radial-gradient(40% 50% at 22% 30%, color-mix(in srgb, ${first} 35%, transparent), transparent 70%), radial-gradient(35% 45% at 35% 45%, color-mix(in srgb, ${second} 25%, transparent), transparent 70%)`,
  }
})

usePageSeo(() => {
  const c = card.value
  if (!c) return { title: t('card.seo.title'), description: '' }
  return {
    title: `${c.name} (${c.id})`,
    description: t('card.seo.description', {
      name: c.name,
      id: c.id,
      type: c.type,
      colors: c.colors.map((color) => t(`colors.${color}`)).join('/'),
      set: c.set,
      effect: c.effectText ?? t('card.seo.noEffect'),
    }),
    image: cardImageUrl(c),
  }
})
</script>

<template>
  <div>
    <article v-if="card" class="relative isolate">
      <div
        class="pointer-events-none absolute inset-x-0 -top-16 -z-10 h-[46rem] opacity-50"
        :style="glow"
        aria-hidden="true"
      />

      <div class="shell pt-8 sm:pt-12">
        <div class="flex items-center gap-4">
          <button
            v-if="canGoBack"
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
          <span v-if="canGoBack" class="h-3 w-px bg-line" aria-hidden="true" />
          <BreadcrumbTrail :items="breadcrumbs" />
        </div>

        <div class="mt-12 grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div class="lg:col-span-6 2xl:col-span-5">
            <div class="mx-auto max-w-md lg:sticky lg:top-24 lg:max-w-none">
              <CardViewer3D
                :key="shownImage"
                :src="shownImage"
                :back="cardBackUrl(card.type)"
                :alt="`${card.name} (${card.id})`"
              />
              <p v-if="officialSource" class="mt-2 text-center">
                <a
                  :href="officialSource"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="link text-xs text-muted"
                >
                  {{ $t('card.officialList') }}
                </a>
              </p>
            </div>
          </div>

          <div class="min-w-0 lg:col-span-6 2xl:col-span-7">
            <CardHeading :card="card" class="animate-rise" />
            <CardSpecs
              :card="card"
              class="mt-10 animate-rise [animation-delay:100ms]"
            />
            <CardEffects
              :card="card"
              class="mt-14 animate-rise [animation-delay:200ms]"
            />
            <CardOrigins :card="card" class="mt-14" />
          </div>
        </div>

        <CardPrints
          v-if="
            card.prints.length > 1 ||
            (card.prints[0]?.imageLanguages.length ?? 0) > 1
          "
          :card="card"
          :language="imageLanguage"
          class="mt-24"
        />
      </div>
    </article>
  </div>
</template>
