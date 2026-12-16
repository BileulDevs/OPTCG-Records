<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

const props = defineProps<{
  items: { label: string; to?: RouteLocationRaw }[]
}>()

const site = useSiteUrl()
const router = useRouter()
useJsonLd(() => ({
  '@type': 'BreadcrumbList',
  itemListElement: props.items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.label,
    ...(item.to && index < props.items.length - 1
      ? { item: site + router.resolve(item.to).fullPath }
      : {}),
  })),
}))
</script>

<template>
  <nav :aria-label="$t('breadcrumb')" class="relative z-10">
    <ol class="flex flex-wrap items-center gap-2 font-mono text-xs text-muted">
      <template v-for="(item, index) in items" :key="item.label">
        <li v-if="index > 0" aria-hidden="true">/</li>
        <li v-if="item.to && index < items.length - 1">
          <NuxtLink :to="item.to" class="link">{{ item.label }}</NuxtLink>
        </li>
        <li v-else class="text-shell" aria-current="page">{{ item.label }}</li>
      </template>
    </ol>
  </nav>
</template>
