<script setup lang="ts">
import type { CardResponse } from '#shared/schemas/card'
import { LANGUAGES, type Language } from '#shared/card-values'

/** language: that of the image shown on the page. */
const props = defineProps<{ card: CardResponse; language: string }>()

/**
 * Every print of the card number, once per language it has an image in, as a thumbnail
 * link; the one shown marked as current.
 */
const prints = computed(() => {
  const c = props.card
  return c.prints.flatMap((p) => {
    const languages = p.imageLanguages.length ? p.imageLanguages : [p.language]
    return languages.map((lang) => ({
      key: `${p.id}-${lang}`,
      lang,
      id: p.id,
      // What tells the prints apart: the version, and the language under "All".
      rarity: rarityLabel(p),
      image: cardImageUrl({ id: p.id, type: c.type, language: lang }),
      to: {
        path: `/cards/${c.code}`,
        query: {
          ...(p.artVariant ? { variant: p.artVariant } : {}),
          ...(lang === p.language ? {} : { lang: lang.toLowerCase() }),
        },
      },
      current: p.artVariant === c.artVariant && lang === props.language,
    }))
  })
})

/**
 * Language shown in the list, starting with that of the image on the page: a card has a
 * version per language, the list would repeat each art. null shows them all.
 */
const shownLanguage = ref<string | null>(props.language)
const languages = computed(() =>
  LANGUAGES.filter((lang) => prints.value.some((p) => p.lang === lang)),
)
/** The language the list is narrowed to; null when it shows them all. */
const pickedLanguage = computed(() =>
  languages.value.includes(shownLanguage.value as Language)
    ? shownLanguage.value
    : null,
)
/** One language, or all of them grouped by language (English first), each in print order. */
const shown = computed(() =>
  (pickedLanguage.value ? [pickedLanguage.value] : languages.value).flatMap(
    (lang) => prints.value.filter((p) => p.lang === lang),
  ),
)
</script>

<template>
  <section aria-labelledby="variants-title" class="border-t border-line pt-10">
    <div class="flex items-baseline justify-between gap-4">
      <h2 id="variants-title" class="display text-2xl sm:text-3xl">
        {{ $t('card.versions') }}
      </h2>
      <p class="font-mono text-xs text-muted">
        {{ $t('common.versionCount', { count: shown.length }, shown.length) }}
      </p>
    </div>
    <div
      v-if="languages.length > 1"
      class="mt-5 flex flex-wrap gap-2"
      role="group"
      :aria-label="$t('card.printLanguages')"
    >
      <button
        v-for="lang in [null, ...languages]"
        :key="lang ?? 'all'"
        type="button"
        class="rounded-full border px-3 py-1 font-mono text-xs transition-colors"
        :class="
          shownLanguage === lang
            ? 'border-yolk bg-yolk/15 text-yolk'
            : 'border-line text-muted hover:text-shell'
        "
        :aria-pressed="shownLanguage === lang"
        @click="shownLanguage = lang"
      >
        {{ lang ?? $t('card.allLanguages') }}
        <span :class="shownLanguage === lang ? 'text-muted' : 'text-faint'">{{
          lang ? prints.filter((p) => p.lang === lang).length : prints.length
        }}</span>
      </button>
    </div>
    <ul
      class="mt-8 grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8"
    >
      <li v-for="print in shown" :key="print.key">
        <!-- replace: switching prints adds no history entry, so "Retour" leaves the card. -->
        <NuxtLink
          :to="print.to"
          replace
          class="group block"
          :aria-current="print.current ? 'page' : undefined"
        >
          <span
            class="card-corners block ring-offset-4 ring-offset-page transition-[box-shadow,opacity]"
            :class="
              print.current
                ? 'ring-2 ring-yolk'
                : 'opacity-70 group-hover:opacity-100'
            "
          >
            <CardImage :src="print.image" alt="" />
          </span>
          <span
            class="mt-3 block font-mono text-[0.6875rem]"
            :class="print.current ? 'text-yolk' : 'text-muted'"
          >
            {{ print.id }}
          </span>
          <span
            class="flex items-center gap-1.5 font-mono text-[0.6875rem] text-faint"
          >
            {{ print.rarity }}
            <!-- The same badge as on the card tiles, under "All" only: a language
                 picked already says it. -->
            <span
              v-if="!pickedLanguage"
              class="rounded-sm bg-yolk/15 px-1 text-yolk"
              >{{ print.lang }}</span
            >
          </span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
