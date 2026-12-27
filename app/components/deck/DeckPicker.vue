<script setup lang="ts">
// Every card, or the Leaders. With a Leader: the cards of its colors, or only those that go
// with it, its own set first.
import { COLORS } from '#shared/card-values'
import { leaderTraits } from '#shared/leader-traits'
import type { CardItem } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'

const props = defineProps<{
  leader: CardItem | null
  /** Copies in the deck, by card number. */
  counts: Map<string, number>
  canAdd: (card: CardItem) => boolean
}>()
const scope = defineModel<DeckScope>('scope', { required: true })
const emit = defineEmits<{
  add: [card: CardItem]
  remove: [card: CardItem]
  open: [card: CardItem]
}>()

const PAGE_SIZE = 30
const SEARCH_DELAY_MS = 250
const DECK_TYPES = ['Character', 'Event', 'Stage'] as const
const LAST_COST = 10
const COSTS = Array.from({ length: LAST_COST + 1 }, (_, cost) => cost)
const PRESSED = 'border-yolk bg-yolk/10 text-yolk'

const { number } = useFormat()
const traitName = useTraitName()

const search = ref('')
const q = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(timer)
  timer = setTimeout(() => (q.value = value.trim()), SEARCH_DELAY_MS)
})
onBeforeUnmount(() => clearTimeout(timer))

const colors = ref<string[]>([])
function toggleColor(value: string) {
  colors.value = colors.value.includes(value)
    ? colors.value.filter((c) => c !== value)
    : [...colors.value, value]
}
const type = ref('')
const cost = ref('')
const traits = computed(() => (props.leader ? leaderTraits(props.leader) : []))
const scopes = computed<DeckScope[]>(() =>
  traits.value.length > 0
    ? ['suggested', 'all', 'leaders']
    : ['all', 'leaders'],
)
/** A search looks beyond the suggestions. */
const shownScope = computed<DeckScope>(() =>
  scope.value === 'suggested' && (q.value || !traits.value.length)
    ? 'all'
    : scope.value,
)
const isLeaders = computed(() => shownScope.value === 'leaders')
const isSuggested = computed(() => shownScope.value === 'suggested')
function show(value: DeckScope) {
  clearTimeout(timer)
  if (value === 'suggested') search.value = q.value = ''
  scope.value = value
}

const filters = computed(() =>
  !isLeaders.value
    ? {
        q: q.value || undefined,
        type: type.value || DECK_TYPES.join(','),
        color: (props.leader?.colors ?? colors.value).join(',') || undefined,
        suggestedFor: isSuggested.value ? props.leader?.code : undefined,
        costMin: cost.value || undefined,
        costMax:
          Number(cost.value) < LAST_COST ? cost.value || undefined : undefined,
        sort: 'release',
        order: 'desc',
        firstSet: props.leader?.set,
      }
    : {
        q: q.value || undefined,
        type: 'Leader',
        color: colors.value.join(',') || undefined,
        sort: 'release',
        order: 'desc',
      },
)
const page = ref(1)
const previous = shallowRef<CardItem[]>([])
watch(
  filters,
  () => {
    page.value = 1
    previous.value = []
  },
  { flush: 'sync' },
)
watch(
  () => props.leader?.code,
  () => {
    search.value = q.value = type.value = cost.value = ''
  },
)

const { data, status, error } = useFetch<CardListResponse>('/api/cards', {
  key: 'deck-picker',
  query: computed(() => ({
    ...filters.value,
    variant: 'none',
    limit: PAGE_SIZE,
    page: page.value,
  })),
})
// While a page loads the list still holds the one before: each card once.
const cards = computed(() => [
  ...new Map(
    [...previous.value, ...(data.value?.data ?? [])].map((c) => [c.id, c]),
  ).values(),
])
const total = computed(() => data.value?.meta.total ?? 0)
function showMore() {
  previous.value = cards.value
  page.value += 1
}

const countOf = (card: CardItem) => props.counts.get(card.code) ?? 0
</script>

<template>
  <section aria-labelledby="deck-picker-title">
    <div class="flex flex-wrap items-baseline justify-between gap-3">
      <h2 id="deck-picker-title" class="display text-2xl sm:text-3xl">
        {{ $t(isLeaders ? 'deck.chooseLeader' : 'deck.addCards') }}
      </h2>
      <p class="font-mono text-xs text-muted" aria-live="polite">
        {{ $t('common.cardCount', { count: number(total) }, total) }}
      </p>
    </div>

    <div
      class="mt-5 grid gap-3"
      :class="{ 'sm:grid-cols-[1fr_auto_auto]': !isLeaders }"
    >
      <input
        v-model="search"
        type="search"
        maxlength="100"
        :placeholder="$t('deck.search')"
        :aria-label="$t('deck.search')"
        class="field"
      />
      <div v-if="!isLeaders" class="grid grid-cols-2 gap-3 sm:contents">
        <select v-model="type" class="field" :aria-label="$t('filters.type')">
          <option value="">{{ $t('deck.allTypes') }}</option>
          <option v-for="value in DECK_TYPES" :key="value" :value="value">
            {{ cardValueLabel($t, 'type', value) }}
          </option>
        </select>
        <select v-model="cost" class="field" :aria-label="$t('deck.cost')">
          <option value="">{{ $t('deck.allCosts') }}</option>
          <option v-for="value in COSTS" :key="value" :value="String(value)">
            {{ $t('deck.cost') }} {{ value
            }}{{ value === LAST_COST ? '+' : '' }}
          </option>
        </select>
      </div>
    </div>

    <div
      class="mt-3 flex flex-wrap gap-2"
      role="group"
      :aria-label="$t('deck.scope')"
    >
      <button
        v-for="value in scopes"
        :key="value"
        type="button"
        class="chip"
        :class="shownScope === value && PRESSED"
        :aria-pressed="shownScope === value"
        @click="show(value)"
      >
        {{ $t(`deck.scopes.${value}`)
        }}<template v-if="value === 'suggested'">
          · {{ traits.map(traitName).join(', ') }}</template
        >
        <ColorDots
          v-else-if="value === 'all' && leader"
          :colors="leader.colors"
        />
      </button>
    </div>
    <div
      v-if="!leader || isLeaders"
      class="mt-3 flex flex-wrap gap-2"
      role="group"
      :aria-label="$t('filters.color')"
    >
      <button
        v-for="value in COLORS"
        :key="value"
        type="button"
        class="chip"
        :class="colors.includes(value) && PRESSED"
        :aria-pressed="colors.includes(value)"
        @click="toggleColor(value)"
      >
        <span
          class="size-2 rounded-full ring-1 ring-white/15 ring-inset"
          :class="COLOR_CLASSES[value]"
          aria-hidden="true"
        />{{ $t(`colors.${value}`) }}
      </button>
    </div>

    <StatePanel
      v-if="error"
      tone="error"
      :title="$t('deck.loadError')"
      class="mt-8"
    >
      <p>{{ $t('common.retryLater') }}</p>
    </StatePanel>
    <StatePanel
      v-else-if="!cards.length && status === 'success'"
      :title="$t('deck.noMatch')"
      class="mt-8"
    />
    <ul
      v-else
      class="mt-6 grid grid-cols-2 gap-x-3 min-[360px]:grid-cols-3 gap-y-5 transition-opacity sm:grid-cols-4 xl:grid-cols-5"
      :class="status === 'pending' && 'opacity-50'"
    >
      <li v-for="card in cards" :key="card.id">
        <div class="relative">
          <button
            type="button"
            class="card-corners block w-full cursor-pointer overflow-hidden ring-2 transition-shadow disabled:cursor-default"
            :class="
              countOf(card)
                ? 'ring-yolk'
                : 'ring-transparent hover:ring-line-strong'
            "
            :disabled="!isLeaders && !canAdd(card)"
            @click="emit('add', card)"
          >
            <span class="sr-only">{{
              $t(isLeaders ? 'deck.chooseOne' : 'deck.addOne', {
                name: `${card.name} (${card.id})`,
              })
            }}</span>
            <CardImage :src="cardImageUrl(card)" alt="" />
          </button>
          <div
            v-if="!isLeaders && countOf(card)"
            class="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center"
          >
            <DeckStepper
              class="pointer-events-auto rounded-full bg-page/90 p-1 ring-1 ring-line-strong"
              :count="countOf(card)"
              :name="card.name"
              :can-add="canAdd(card)"
              @add="emit('add', card)"
              @remove="emit('remove', card)"
            />
          </div>
        </div>
        <button
          type="button"
          class="group mt-2 block w-full cursor-pointer text-left"
          :title="$t('deck.details')"
          @click="emit('open', card)"
        >
          <span
            class="block truncate text-xs font-medium transition-colors group-hover:text-yolk"
            >{{ card.name }}</span
          >
          <span
            class="flex items-center justify-between font-mono text-[0.625rem] text-muted"
            >{{ card.id }}
            <DeckIcon
              name="cards"
              class="transition-colors group-hover:text-yolk"
          /></span>
        </button>
      </li>
    </ul>
    <div v-if="cards.length < total && !error" class="mt-8 text-center">
      <button
        type="button"
        class="btn btn-ghost cursor-pointer"
        :disabled="status === 'pending'"
        @click="showMore"
      >
        {{ $t('deck.more') }}
      </button>
    </div>
  </section>
</template>
