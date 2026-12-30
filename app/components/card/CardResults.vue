<script setup lang="ts">
import type { CardListResponse } from '#shared/schemas/card-list'
import type { ApiErrorBody } from '#shared/schemas/error'
import type { FetchError } from 'ofetch'
import type { RouteLocationRaw } from 'vue-router'

/** `resetTo` adds a link that clears the filters; `lazy`, see CardGrid. */
const props = defineProps<{
  list: CardListResponse | null | undefined
  pending: boolean
  error: FetchError<ApiErrorBody> | null | undefined
  resetTo?: RouteLocationRaw
  lazy?: boolean
}>()

const invalid = computed(() => props.error?.statusCode === 400)
const details = computed(() => props.error?.data?.error.details ?? [])
</script>

<template>
  <section
    id="results"
    :aria-label="$t('results.label')"
    class="min-w-0 scroll-mt-28"
  >
    <StatePanel
      v-if="error"
      tone="error"
      :title="invalid ? $t('results.invalid') : $t('results.loadError')"
    >
      <ul v-if="details.length" class="space-y-1 text-left">
        <li v-for="detail in details" :key="detail.path">
          <code class="font-mono text-shell">{{ detail.path }}</code> :
          {{ detail.message }}
        </li>
      </ul>
      <p v-else>{{ $t('common.retryLater') }}</p>
      <template v-if="resetTo" #action>
        <NuxtLink :to="resetTo" class="btn btn-ghost" aria-current="false">{{
          $t('common.resetFilters')
        }}</NuxtLink>
      </template>
    </StatePanel>

    <StatePanel
      v-else-if="list && list.data.length === 0"
      :title="$t('results.empty')"
    >
      <p>{{ $t('results.emptyHint') }}</p>
      <template v-if="resetTo" #action>
        <NuxtLink :to="resetTo" class="btn btn-ghost" aria-current="false">{{
          $t('common.resetFilters')
        }}</NuxtLink>
      </template>
    </StatePanel>

    <div v-else class="space-y-12">
      <CardGrid
        :cards="list?.data"
        :lazy="lazy"
        class="transition-opacity duration-300"
        :class="{ 'opacity-40': pending && list }"
        :aria-busy="pending"
      />
      <PaginationNav v-if="list" v-bind="list.meta" />
    </div>
  </section>
</template>
