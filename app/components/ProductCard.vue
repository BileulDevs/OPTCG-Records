<script setup lang="ts">
import type { ProductResponse } from '#shared/schemas/product'

const props = defineProps<{ product: ProductResponse; currentSet: string }>()

const { locale } = useI18n()
const { date } = useFormat()
const releaseDate = computed(() =>
  props.product.releasedAt ? date(props.product.releasedAt) : null,
)
const otherSets = computed(() =>
  props.product.sets.filter((code) => code !== props.currentSet),
)
</script>

<template>
  <article class="flex h-full flex-col border border-line">
    <div class="aspect-[990/480] overflow-hidden bg-white">
      <img
        v-if="product.image"
        :src="product.image"
        alt=""
        loading="lazy"
        decoding="async"
        class="h-full w-full object-contain p-2 hover:scale-110 transition-transform duration-300 ease-in-out"
      />
      <div
        v-else
        class="flex h-full items-center justify-center bg-raised font-mono text-xs text-faint"
      >
        {{ $t('product.noImage') }}
      </div>
    </div>
    <div class="flex flex-1 flex-col gap-3 p-5">
      <p class="eyebrow text-yolk">{{ $t(`product.kind.${product.kind}`) }}</p>
      <h3 class="text-lg leading-snug font-medium">{{ product.name }}</h3>
      <p class="text-sm leading-relaxed text-muted">
        {{ productContents(product.contents, locale) }}
      </p>
      <p
        v-if="otherSets.length"
        class="flex flex-wrap items-center gap-2 font-mono text-[0.6875rem] text-muted"
      >
        {{ $t('product.alsoIn') }}
        <NuxtLink
          v-for="code in otherSets"
          :key="code"
          :to="`/sets/${code}/products`"
          class="chip"
          >{{ code }}</NuxtLink
        >
      </p>
      <p
        class="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 font-mono text-[0.6875rem] text-faint"
      >
        <span>
          <template v-if="releaseDate">{{ releaseDate }}</template>
          <template v-if="releaseDate && product.price"> · </template>
          <template v-if="product.price">{{ product.price }}</template>
        </span>
        <a
          :href="product.sourceUrl"
          class="link text-muted"
          target="_blank"
          rel="noopener noreferrer"
          >{{ $t('product.officialPage') }}</a
        >
      </p>
    </div>
  </article>
</template>
