<script setup lang="ts">
import { cleanName } from '#shared/deck-name'
import type { CardListResponse } from '#shared/schemas/card-list'

const route = useRoute()
const { t } = useI18n()
const { decks, isReady, isBlocked, change } = useMyDecks()

const leaderIds = computed(() =>
  [...new Set(decks.value.flatMap((d) => d.leader ?? []))]
    .slice(0, MAX_ENTRIES)
    .join(','),
)
// Without them, a deck still shows its name and the number of its Leader.
const { data: leaders } = await useAsyncData(
  'my-decks-leaders',
  async () => {
    if (!leaderIds.value) return []
    const { data } = await $fetch<CardListResponse>('/api/cards', {
      query: { id: leaderIds.value, limit: MAX_ENTRIES },
    })
    return data
  },
  { server: false, watch: [leaderIds], default: () => [] },
)
const tiles = computed(() =>
  decks.value.map((deck) => {
    const leader = leaders.value.find((c) => c.id === deck.leader)
    return {
      deck,
      leader,
      title: deck.name || leader?.name || deck.leader || t('deck.mine.list'),
    }
  }),
)

/** The deck whose removal waits for an answer. */
const asked = shallowRef<KeptDeck | null>(null)
function remove(deck: KeptDeck) {
  change((all) => withoutDeck(all, deck))
  asked.value = null
}
function duplicate(deck: KeptDeck, title: string) {
  const name = cleanName(t('deck.mine.copyOf', { name: title }))
  change((all) => keepDeck(all, { ...deck, name }))
}

/** The deck being built goes from tab to tab in the address. */
const current = computed(() => ({
  deck: queryValue(route.query, 'deck') || undefined,
  name: cleanName(String([route.query.name].flat()[0] ?? '')) || undefined,
}))

usePageSeo(() => ({
  title: t('deck.mine.title'),
  description: t('deck.mine.lead'),
}))
useSeoMeta({ robots: 'noindex' })
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('deck.eyebrow')" :title="$t('deck.mine.title')">
      <template #lead>
        <p>{{ $t('deck.mine.lead') }}</p>
      </template>
    </PageHeader>
    <DeckTabs current="mine" :query="current">
      <NuxtLink v-if="decks.length" to="/decklist" class="tool tool-main">
        <DeckIcon name="add" />{{ $t('deck.mine.new') }}
      </NuxtLink>
    </DeckTabs>

    <p v-if="isBlocked" role="alert" class="pt-6 text-sm text-danger">
      {{ $t('deck.mine.blocked') }}
    </p>
    <StatePanel
      v-else-if="isReady && !decks.length"
      :title="$t('deck.mine.empty')"
      class="mt-10"
    >
      <p>{{ $t('deck.mine.emptyHint') }}</p>
      <template #action>
        <NuxtLink to="/decklist" class="btn btn-primary">{{
          $t('deck.mine.new')
        }}</NuxtLink>
      </template>
    </StatePanel>

    <ul class="grid gap-4 pt-10 sm:grid-cols-2 xl:grid-cols-3">
      <li
        v-for="({ deck, leader, title }, index) in tiles"
        :key="index"
        class="group relative isolate flex min-h-44 flex-col overflow-hidden rounded-2xl border border-line bg-raised p-5 transition-colors hover:border-line-strong"
      >
        <template v-if="leader">
          <img
            :src="cardImageUrl(leader)"
            alt=""
            class="absolute inset-y-0 right-0 -z-10 h-full w-3/5 object-cover object-[50%_18%] transition-transform duration-500 group-hover:scale-105"
          />
          <span
            class="absolute -inset-px -z-10 bg-gradient-to-r from-raised from-40% via-raised/80 via-65% to-raised/10"
            aria-hidden="true"
          />
        </template>
        <p class="flex items-center gap-2 font-mono text-xs text-muted">
          <ColorDots v-if="leader" :colors="leader.colors" />{{
            deck.leader ?? $t('deck.mine.list')
          }}
        </p>
        <h2 class="display mt-1 max-w-[75%] text-lg wrap-anywhere">
          <NuxtLink
            :to="{
              path: '/decklist',
              query: { deck: deck.deck, name: deck.name || undefined },
            }"
            class="transition-colors after:absolute after:inset-0 group-hover:text-yolk"
            >{{ title }}</NuxtLink
          >
        </h2>
        <p class="mt-1 font-mono text-xs text-muted">
          {{ deck.leader ? `${deck.total} / ` : ''
          }}{{
            $t(
              'common.cardCount',
              { count: deck.leader ? DECK_SIZE : deck.total },
              deck.leader ? DECK_SIZE : deck.total,
            )
          }}
        </p>
        <p
          class="relative mt-auto flex w-fit flex-wrap gap-x-4 gap-y-2 pt-5 text-sm"
        >
          <template v-if="asked === deck">
            {{ $t('deck.mine.removeAsk') }}
            <button
              type="button"
              class="link cursor-pointer text-danger"
              @click="remove(deck)"
            >
              {{ $t('deck.mine.removeYes') }}
            </button>
            <button
              type="button"
              class="link cursor-pointer"
              @click="asked = null"
            >
              {{ $t('deck.clearNo') }}
            </button>
          </template>
          <template v-else>
            <button
              type="button"
              class="link cursor-pointer"
              @click="duplicate(deck, title)"
            >
              {{ $t('deck.mine.duplicate')
              }}<span class="sr-only"> {{ title }}</span>
            </button>
            <button
              type="button"
              class="link cursor-pointer"
              @click="asked = deck"
            >
              {{ $t('deck.mine.remove')
              }}<span class="sr-only"> {{ title }}</span>
            </button>
          </template>
        </p>
      </li>
    </ul>
  </div>
</template>
