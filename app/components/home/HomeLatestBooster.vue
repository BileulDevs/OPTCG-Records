<script setup lang="ts">
import type { CardItem, SetResponse } from '#shared/schemas/card'

const props = defineProps<{ set: SetResponse; cards: CardItem[] }>()

const setName = useSetName()
const title = computed(() => setName(props.set).title ?? props.set.code)
</script>

<template>
  <TileRail
    id="latest"
    :previous="$t('home.latest.previous')"
    :next="$t('home.latest.next')"
    :more="{
      to: `/sets/${set.code}`,
      label: $t('home.latest.wholeSet'),
      count: $t(
        'common.cardCount',
        { count: set.releasedCount },
        set.releasedCount,
      ),
    }"
    class="space-y-12 [--tile:min(58vw,15rem)]"
  >
    <template #title>
      <div>
        <p class="eyebrow">
          {{ $t('home.latest.eyebrow') }}
          <span class="text-yolk">{{ set.code }}</span>
        </p>
        <h2 id="latest-title" class="display mt-4 text-3xl sm:text-5xl">
          {{ title }}
        </h2>
      </div>
    </template>
    <template #action>
      <NuxtLink :to="`/sets/${set.code}`" class="btn btn-ghost">
        {{ $t('home.latest.seeAll', { count: set.releasedCount }) }}
        <span aria-hidden="true">→</span>
      </NuxtLink>
    </template>
    <li v-for="card in cards" :key="card.id">
      <CardTile :card="card" />
    </li>
  </TileRail>
</template>
