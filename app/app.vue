<script setup lang="ts">
useHead({ meta: [{ name: 'theme-color', content: '#0b0c10' }] })

useSiteHead()
</script>

<template>
  <NuxtLoadingIndicator color="var(--color-yolk)" :height="2" />
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
