<script setup lang="ts">
// The deck lives in the address (?deck=, app/utils/decklist.ts). One that is changed here is also
// kept in the browser, for the My decks tab.
import type { DeckView } from '~/components/deck/DeckTabs.vue'
import { cleanName } from '#shared/deck-name'
import type { CardItem } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const entries = ref(decodeDeck(queryValue(route.query, 'deck')))
/** As written: queryValue() would cut a name at its first comma. */
const linkName = () => String([route.query.name].flat()[0] ?? '')
const name = ref(cleanName(linkName()))
/** A shared deck opens as a sheet; an empty one, or the Edit tab of another page, ready to be
 *  filled. */
const isEditing = ref(
  entries.value.length === 0 ||
    (import.meta.client &&
      !useNuxtApp().isHydrating &&
      history.state?.isEditing === true),
)
const scope = ref<DeckScope>('leaders')
const isAskingClear = ref(false)
const opened = shallowRef<CardItem | null>(null)

const {
  data: loaded,
  error,
  refresh,
} = await useAsyncData('decklist', async () => {
  const ids = entries.value.map((e) => e.id)
  if (!ids.length) return []
  const { data } = await $fetch<CardListResponse>('/api/cards', {
    query: { id: ids.join(','), limit: ids.length },
  })
  return data
})
/** Cards picked since the page was opened: already known, not asked for again. */
const picked = shallowRef<CardItem[]>([])
const cards = computed(
  () =>
    new Map([...(loaded.value ?? []), ...picked.value].map((c) => [c.id, c])),
)

const known = computed<DeckLine[]>(() =>
  entries.value.flatMap(({ id, count }) => {
    const card = cards.value.get(id)
    return card ? [{ card, count }] : []
  }),
)
const leader = computed(
  () => known.value.find((l) => l.card.type === 'Leader')?.card ?? null,
)
const lines = computed(() =>
  sortLines(known.value.filter((l) => l.card.type !== 'Leader')),
)
const defaultScope = (): DeckScope =>
  leader.value ? 'suggested' : lines.value.length ? 'all' : 'leaders'
scope.value = defaultScope()
const total = computed(() => lines.value.reduce((n, l) => n + l.count, 0))
const prints = computed(
  () => new Map(entries.value.map((e) => [e.id, e.count])),
)
const counts = computed(() => {
  const byCode = new Map<string, number>()
  for (const { card, count } of known.value)
    byCode.set(card.code, (byCode.get(card.code) ?? 0) + count)
  return byCode
})

const isLoading = ref(false)
const unknown = computed(() =>
  isLoading.value || error.value
    ? []
    : entries.value.filter((e) => !cards.value.has(e.id)),
)
const offColor = computed(() => {
  const colors = leader.value?.colors
  return colors
    ? lines.value.filter((l) => !l.card.colors.some((c) => colors.includes(c)))
    : []
})

/** Without a Leader it is a list of cards, of any length a link can hold. */
const hasRoom = (card: CardItem) =>
  leader.value
    ? total.value < DECK_SIZE
    : prints.value.has(card.id) || entries.value.length < MAX_ENTRIES
const canAdd = (card: CardItem) =>
  hasRoom(card) && (counts.value.get(card.code) ?? 0) < maxCopies(card)

function setCount(id: string, count: number) {
  const others = entries.value.filter((e) => e.id !== id)
  entries.value = count > 0 ? [...others, { id, count }] : others
}
function add(card: CardItem) {
  if (card.type !== 'Leader' && !canAdd(card)) return
  picked.value = [...picked.value, card]
  if (card.type !== 'Leader')
    return setCount(card.id, (prints.value.get(card.id) ?? 0) + 1)
  entries.value = [{ id: card.id, count: 1 }, ...withoutLeader()]
  scope.value = 'suggested'
}
const withoutLeader = () =>
  entries.value.filter((e) => cards.value.get(e.id)?.type !== 'Leader')
function removeLeader() {
  entries.value = withoutLeader()
  scope.value = 'all'
}
/** This print, else another one of the card: the picker only shows the base prints. */
function remove(card: CardItem) {
  const line =
    lines.value.find((l) => l.card.id === card.id) ??
    lines.value.find((l) => l.card.code === card.code)
  if (line) setCount(line.card.id, line.count - 1)
}
/** On a phone the picker is far above the deck. */
function chooseLeader() {
  scope.value = 'leaders'
  document.getElementById('picker')?.scrollIntoView({ block: 'start' })
}
const typedName = computed({
  get: () => name.value,
  set: (value: string) => (name.value = cleanName(value)),
})
/** The other tabs are pages of their own: this one stays as it is while it leaves. */
function show(view: DeckView) {
  if (view === 'preview' || view === 'edit') isEditing.value = view === 'edit'
}
function clear() {
  entries.value = []
  name.value = ''
  scope.value = 'leaders'
  isAskingClear.value = false
  isEditing.value = true
}

const address = computed(() => ({
  deck: encodeDeck(entries.value) || undefined,
  name: name.value || undefined,
}))
const isShown = () =>
  queryValue(route.query, 'deck') === (address.value.deck ?? '') &&
  linkName() === (address.value.name ?? '')
const { decks, isReady, isBlocked, change } = useMyDecks()
const isKept = computed(() =>
  decks.value.some((deck) => isSameDeck(deck, address.value)),
)
/** In place of the deck it was before a change; a deck without cards is not kept. */
function keep(before?: DeckAddress) {
  const { deck, name = '' } = address.value
  if (!deck || error.value) return
  const kept = {
    deck,
    name,
    leader: leader.value?.id ?? null,
    total: total.value,
  }
  change((all) => keepDeck(all, kept, before))
}
watch(address, (query, before) => {
  if (isShown()) return
  router.replace({ query: { ...route.query, ...query } })
  // Its cards are not known yet.
  if (!isLoading.value) keep(before)
})
async function load(deck: DeckEntry[]) {
  isLoading.value = true
  entries.value = deck
  await refresh()
  scope.value = defaultScope()
  isLoading.value = false
}
async function paste(deck: DeckEntry[]) {
  const before = address.value
  await load(deck)
  keep(before)
}
// Another deck opened on the same page: a link, or back and forward.
watch(
  () => [queryValue(route.query, 'deck'), linkName()],
  async ([deck = '', title = '']) => {
    if (route.path !== '/decklist' || isShown()) return
    const next = decodeDeck(deck)
    name.value = cleanName(title)
    isEditing.value = next.length === 0
    await load(next)
  },
)

const site = useSiteUrl()
const { copied, refused, copy } = useCopy()
const copyLink = () =>
  copy(
    'link',
    site + router.resolve({ path: '/decklist', query: address.value }).fullPath,
  )
const copyExport = () => copy('export', exportDeck(leader.value, lines.value))

const heading = computed(
  () =>
    name.value ||
    (leader.value
      ? t('deck.seo.titleLeader', { name: leader.value.name })
      : t('deck.title')),
)
const imageName = computed(() => name.value || leader.value?.name)
usePageSeo(() => ({
  title: heading.value,
  description: known.value.length
    ? [
        ...(leader.value ? [{ card: leader.value, count: 1 }] : []),
        ...lines.value,
      ]
        .map(({ card, count }) => `${count}× ${card.name}`)
        .join(', ')
    : t('deck.seo.description'),
  image: `/images/decklist.jpg${imageName.value ? `?${new URLSearchParams({ name: imageName.value })}` : ''}`,
  imageSize: PREVIEW_SIZE,
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('deck.eyebrow')" :title="name || $t('deck.title')">
      <template v-if="isEditing" #lead>
        <p v-if="!entries.length" class="mb-6">{{ $t('deck.lead') }}</p>
        <input
          v-model.lazy="typedName"
          type="text"
          maxlength="60"
          autocomplete="off"
          :placeholder="$t('deck.name')"
          :aria-label="$t('deck.name')"
          class="field max-w-md"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
        />
      </template>
    </PageHeader>
    <DeckTabs
      :current="isEditing ? 'edit' : 'preview'"
      :query="address"
      @show="show"
    >
      <template v-if="isEditing || entries.length" #default>
        <DeckPasteButton v-if="isEditing" :entries="entries" @paste="paste" />
        <template v-if="entries.length">
          <button
            v-if="isReady && !isKept && !isBlocked"
            type="button"
            class="tool"
            @click="keep()"
          >
            <DeckIcon name="keep" />{{ $t('deck.mine.keep') }}
          </button>
          <button type="button" class="tool" @click="copyExport">
            <DeckIcon :name="copied === 'export' ? 'check' : 'copy'" />
            <span aria-live="polite">{{
              $t(copied === 'export' ? 'common.copied' : 'deck.export')
            }}</span>
          </button>
          <DeckPictureButton
            v-if="known.length"
            :title="name || leader?.name || $t('deck.mine.list')"
            :leader="leader"
            :lines="lines"
            :total="total"
          />
          <button type="button" class="tool tool-main" @click="copyLink">
            <DeckIcon :name="copied === 'link' ? 'check' : 'link'" />
            <span aria-live="polite">{{
              $t(copied === 'link' ? 'deck.linkCopied' : 'deck.copyLink')
            }}</span>
          </button>
        </template>
      </template>
    </DeckTabs>

    <div v-if="refused" class="pt-6">
      <p class="mb-2 text-sm text-muted">{{ $t('deck.copyByHand') }}</p>
      <CodeBlock :code="refused" :label="$t('deck.copyByHand')" />
    </div>
    <p v-if="isBlocked && isEditing" class="pt-6 text-sm text-danger">
      {{ $t('deck.mine.blocked') }}
    </p>
    <ul
      v-if="unknown.length || offColor.length"
      class="space-y-1 pt-6 text-sm text-danger"
    >
      <li v-if="unknown.length">
        {{ $t('deck.unknown', { ids: unknown.map((e) => e.id).join(', ') }) }}
      </li>
      <li v-if="offColor.length">
        {{
          $t('deck.offColor', {
            names: offColor.map((l) => l.card.name).join(', '),
          })
        }}
      </li>
    </ul>

    <StatePanel
      v-if="error"
      tone="error"
      :title="$t('deck.loadError')"
      class="mt-10"
    >
      <p>{{ $t('common.retryLater') }}</p>
    </StatePanel>
    <DeckSheet
      v-else-if="!isEditing"
      class="pt-10"
      :leader="leader"
      :lines="lines"
      :total="total"
      @open="opened = $event"
    />
    <div
      v-else
      class="grid grid-cols-1 gap-10 pt-10 lg:grid-cols-[minmax(0,1fr)_22rem] xl:gap-14"
    >
      <div id="picker" class="min-w-0 scroll-mt-24">
        <DeckPicker
          v-model:scope="scope"
          :leader="leader"
          :counts="counts"
          :can-add="canAdd"
          @add="add"
          @remove="remove"
          @open="opened = $event"
        />
        <a
          v-if="entries.length"
          href="#deck"
          class="btn btn-primary sticky bottom-4 z-20 mx-auto mt-8 flex w-fit shadow-2xl lg:hidden"
        >
          {{ $t('deck.seeDeck') }} ·
          {{ leader ? `${total}/${DECK_SIZE}` : total }}
        </a>
      </div>
      <div id="deck" class="scroll-mt-20">
        <div class="lg:sticky lg:top-20">
          <DeckPanel
            :leader="leader"
            :lines="lines"
            :total="total"
            :can-add="canAdd"
            @add="add"
            @remove="remove"
            @open="opened = $event"
            @choose-leader="chooseLeader"
            @remove-leader="removeLeader"
          />
          <p v-if="entries.length" class="mt-3 text-center text-sm text-muted">
            <template v-if="isAskingClear">
              {{ $t('deck.clearAsk') }}
              <button
                type="button"
                class="link ml-2 cursor-pointer text-danger"
                @click="clear"
              >
                {{ $t('deck.clearYes') }}
              </button>
              <button
                type="button"
                class="link ml-2 cursor-pointer"
                @click="isAskingClear = false"
              >
                {{ $t('deck.clearNo') }}
              </button>
            </template>
            <button
              v-else
              type="button"
              class="link cursor-pointer"
              @click="isAskingClear = true"
            >
              {{ $t('deck.clear') }}
            </button>
          </p>
        </div>
      </div>
    </div>

    <DeckCardDialog
      v-if="opened"
      :key="opened.code"
      :card="opened"
      :prints="prints"
      :can-edit="isEditing"
      :can-add="canAdd"
      @add="add"
      @remove="remove"
      @close="opened = null"
    />
  </div>
</template>
