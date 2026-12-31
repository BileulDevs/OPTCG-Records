<script setup lang="ts">
import type { CardItem, SetResponse } from '#shared/schemas/card'

const props = defineProps<{ card: CardItem }>()
const { t, locale } = useI18n()
const { data: sets } = await useFetch<SetResponse[]>('/api/sets', {
  key: 'sets',
})

/**
 * The page of the card on an official Bandai site (English, French, Japanese, Chinese list).
 * A variant taken from elsewhere (TCGplayer) links to the English list searched by its card
 * number, which shows the card and its official prints; a card the list lacks gets no link.
 */
const officialSource = computed(() => {
  const { sourceUrl, artVariant, code } = props.card
  if (!sourceUrl) return null
  const host = new URL(sourceUrl).hostname
  if (/(^|\.)onepiece-cardgame\.(com|cn)$/.test(host)) return sourceUrl
  return artVariant
    ? `https://en.onepiece-cardgame.com/cardlist/?freewords=${code}`
    : null
})

/**
 * Cardmarket finds neither our own numbers (DON!! and trophy cards) nor a card whose set is not
 * out: no link for them. The set of the promos has no release date: they keep theirs.
 */
const cardmarketUrl = computed(() => {
  const { type, code, set } = props.card
  if (type === 'DON' || type === 'Trophy') return null
  const releasedAt = sets.value?.find((s) => s.code === set)?.releasedAt
  if (releasedAt && isUpcoming(releasedAt)) return null
  const language = locale.value === 'fr' ? 'fr' : 'en'
  return `https://www.cardmarket.com/${language}/OnePiece/Products/Search?category=-1&searchString=${code}&searchMode=v2`
})

const links = computed(() =>
  [
    { label: t('card.officialList'), url: officialSource.value },
    { label: 'Cardmarket ↗', url: cardmarketUrl.value },
  ].flatMap(({ label, url }) => (url ? [{ label, url }] : [])),
)
</script>

<template>
  <ul v-if="links.length" class="flex justify-center text-xs text-muted">
    <li v-for="(link, index) in links" :key="link.url">
      <span v-if="index" class="mx-3" aria-hidden="true">·</span>
      <a
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer"
        class="link"
        >{{ link.label }}</a
      >
    </li>
  </ul>
</template>
