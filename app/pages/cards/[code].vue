<script setup lang="ts">
import type { CardResponse } from '#shared/schemas/card'

// The template keeps a root <div> even without a card: the page transition needs an
// element, not the comment a lone v-if leaves.

// The id of a version is not an address of its own: OP01-001_p1 is /cards/OP01-001?variant=p1.
definePageMeta({
  middleware(to) {
    const [, code, version, language = ''] =
      /^([A-Z\d-]+)_([pr]\d+)(-(?:FR|JP|CN))?$/i.exec(String(to.params.code)) ??
      []
    if (!code || !version) return
    return navigateTo(
      {
        path: `/cards/${code.toUpperCase()}`,
        query: {
          ...to.query,
          variant: version.toLowerCase() + language.toUpperCase(),
        },
      },
      { redirectCode: 301 },
    )
  },
})

const route = useRoute()
const code = computed(() => String(route.params.code))
const variant = computed(() => queryValue(route.query, 'variant'))

const { data: card, error } = await useFetch<CardResponse>(
  () => `/api/cards/${encodeURIComponent(code.value)}`,
  { query: computed(() => (variant.value ? { variant: variant.value } : {})) },
)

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

/** "OP01-005_p3" reads "OP01-005 V3" and "_r1" reads "R1": a card can have both a p1 and an r1. */
const versionId = computed(() => {
  const { code, artVariant } = card.value ?? {}
  const version = artVariant?.replace('p', 'V').replace('-', ' ').toUpperCase()
  return [code, version].filter(Boolean).join(' ')
})

const breadcrumbs = computed(() =>
  card.value
    ? [
        { label: t('card.catalogue'), to: '/cards' },
        { label: card.value.set, to: `/sets/${card.value.set}` },
        { label: versionId.value },
      ]
    : [],
)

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
    title: `${c.name} (${versionId.value})`,
    description: t('card.seo.description', {
      name: c.name,
      id: versionId.value,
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
          <BackLink />
          <BreadcrumbTrail :items="breadcrumbs" />
        </div>

        <div class="mt-12 grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div class="lg:col-span-6 2xl:col-span-5">
            <div class="mx-auto max-w-md lg:sticky lg:top-24 lg:max-w-none">
              <CardViewer3D
                :key="shownImage"
                :src="shownImage"
                :back="cardBackUrl(card.type)"
                :alt="`${card.name} (${versionId})`"
              />
              <CardLinks :card="card" class="mt-2" />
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
