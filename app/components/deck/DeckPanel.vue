<script setup lang="ts">
// The deck while it is being built: its Leader, figures and one thin row per print.
import type { CardItem } from '#shared/schemas/card'

defineProps<{
  leader: CardItem | null
  lines: DeckLine[]
  total: number
  canAdd: (card: CardItem) => boolean
}>()
const emit = defineEmits<{
  add: [card: CardItem]
  remove: [card: CardItem]
  open: [card: CardItem]
  chooseLeader: []
  removeLeader: []
}>()
</script>

<template>
  <section
    aria-labelledby="deck-panel-title"
    class="overflow-hidden rounded-2xl border border-line bg-raised"
  >
    <div v-if="leader" class="relative isolate overflow-hidden p-4">
      <img
        :src="cardImageUrl(leader)"
        alt=""
        class="absolute inset-y-0 right-0 -z-10 h-full w-3/5 object-cover object-[50%_18%]"
      />
      <div
        class="absolute inset-0 -z-10 bg-gradient-to-r from-raised from-40% via-raised/80 via-65% to-raised/10"
        aria-hidden="true"
      />
      <p class="flex items-center gap-2 font-mono text-xs text-muted">
        <ColorDots :colors="leader.colors" />{{ leader.id }}
      </p>
      <h2 id="deck-panel-title" class="display mt-1 max-w-[70%] text-lg">
        {{ leader.name }}
      </h2>
      <p class="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs">
        <button
          type="button"
          class="link cursor-pointer"
          @click="emit('chooseLeader')"
        >
          {{ $t('deck.changeLeader') }}
        </button>
        <button
          type="button"
          class="link cursor-pointer"
          @click="emit('open', leader)"
        >
          {{ $t('deck.versions') }}
        </button>
        <button
          type="button"
          class="link cursor-pointer"
          @click="emit('removeLeader')"
        >
          {{ $t('deck.removeLeader') }}
        </button>
      </p>
    </div>
    <div v-else class="p-4 pb-0">
      <h2 id="deck-panel-title" class="display text-lg">
        {{ $t('deck.yours') }}
      </h2>
      <button
        type="button"
        class="link mt-2 cursor-pointer text-xs"
        @click="emit('chooseLeader')"
      >
        {{ $t('deck.chooseLeader') }}
      </button>
    </div>

    <div class="space-y-5 p-4">
      <DeckTotal :total="total" :is-list="!leader" />
      <DeckStats v-if="leader" :lines="lines" />
    </div>

    <p v-if="!lines.length" class="px-4 pb-6 text-sm text-muted">
      {{ $t('deck.empty') }}
    </p>
    <ul
      v-else
      class="divide-y divide-line overflow-y-auto border-t border-line"
      :class="
        leader
          ? 'lg:max-h-[max(14rem,calc(100dvh-32rem))]'
          : 'lg:max-h-[max(14rem,calc(100dvh-18rem))]'
      "
      tabindex="0"
      :aria-label="$t('deck.cards')"
    >
      <li
        v-for="{ card, count } in lines"
        :key="card.id"
        class="relative isolate flex items-center gap-3 overflow-hidden py-2 pr-3 pl-4"
      >
        <img
          :src="cardImageUrl(card)"
          alt=""
          loading="lazy"
          class="absolute inset-y-0 right-0 -z-10 h-full w-3/5 object-cover object-[50%_22%] opacity-50"
        />
        <span
          class="absolute inset-0 -z-10 bg-gradient-to-r from-raised from-45% to-raised/40"
          aria-hidden="true"
        />
        <span
          class="grid size-6 shrink-0 place-items-center rounded-full font-mono text-xs"
          :class="costClass(card)"
          ><span class="sr-only">{{ $t('deck.cost') }}</span
          >{{ card.cost }}</span
        >
        <button
          type="button"
          class="group min-w-0 flex-1 cursor-pointer text-left"
          @click="emit('open', card)"
        >
          <span
            class="block truncate text-sm font-medium transition-colors group-hover:text-yolk"
            >{{ card.name }}</span
          >
          <span class="block truncate font-mono text-[0.6875rem] text-muted">{{
            card.id
          }}</span>
        </button>
        <DeckStepper
          :count="count"
          :name="card.name"
          :can-add="canAdd(card)"
          @add="emit('add', card)"
          @remove="emit('remove', card)"
        />
      </li>
    </ul>
  </section>
</template>
