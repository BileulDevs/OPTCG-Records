<template>
  <PageTabs
    :label="$t('banlist.tabs.label')"
    :tabs="[
      { to: '/restrictions', label: $t('banlist.tabs.cards') },
      { to: '/restrictions/blocks', label: $t('banlist.tabs.blocks') },
    ]"
  >
    <NuxtLink to="/decklist/check" class="tool -mx-2.5 my-2"
      >{{ $t('banlist.checkDeck') }}<span aria-hidden="true">→</span></NuxtLink
    >
  </PageTabs>
</template>
