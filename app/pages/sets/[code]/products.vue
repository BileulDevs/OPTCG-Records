<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'
import type { ProductResponse } from '#shared/schemas/product'

// The products holding booster packs of a set, under its header (pages/sets/[code].vue).
const props = defineProps<{ set: SetResponse }>()

const { data: products, error } = await useFetch<ProductResponse[]>(
  () => `/api/sets/${encodeURIComponent(props.set.code)}/products`,
)

const setName = useSetName()
const name = computed(() => setName(props.set))

const { t } = useI18n()
usePageSeo(() => ({
  title: t('set.products.seo.title', {
    code: props.set.code,
    title: name.value.title ?? t('set.fallbackTitle'),
  }),
  description: t('set.products.seo.description', { code: props.set.code }),
}))
</script>

<template>
  <section :aria-label="$t('set.products.label')" class="pt-10">
    <StatePanel v-if="error" tone="error" :title="$t('set.products.loadError')">
      <p>{{ $t('common.retryLater') }}</p>
    </StatePanel>
    <StatePanel v-else-if="!products?.length" :title="$t('set.products.empty')">
      <p>{{ $t('set.products.emptyHint') }}</p>
    </StatePanel>
    <template v-else>
      <p class="max-w-2xl text-sm text-muted">
        {{ $t('set.products.intro', { code: set.code }) }}
      </p>
      <ul class="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <li v-for="product in products" :key="product.slug">
          <ProductCard :product="product" :current-set="set.code" />
        </li>
      </ul>
    </template>
  </section>
</template>
