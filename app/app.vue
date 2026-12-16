<script setup lang="ts">
// "Cartes" becomes "Cartes · Punk-Records"; a page without a title is just the site name.
useHead({
  titleTemplate: (title) =>
    title ? `${title} · Punk-Records` : 'Punk-Records',
  meta: [{ name: 'theme-color', content: '#0b0c10' }],
})

useLanguageHead()
</script>

<template>
  <NuxtLoadingIndicator color="var(--color-yolk)" :height="2" />
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
