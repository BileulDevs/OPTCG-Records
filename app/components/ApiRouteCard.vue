<script setup lang="ts">
import type { ApiRoute } from '~/utils/api-routes'

defineProps<{ route: ApiRoute }>()
</script>

<template>
  <article
    :id="route.anchor"
    class="scroll-mt-24 space-y-6 rounded-xl border border-line bg-raised p-6 sm:p-8"
  >
    <header class="space-y-2">
      <h3 class="flex flex-wrap items-center gap-3 font-mono text-[0.9375rem]">
        <span
          class="rounded-[4px] bg-yolk px-2 py-0.5 text-xs font-medium text-on-yolk"
        >
          GET
        </span>
        <span class="break-all">{{ route.path }}</span>
      </h3>
      <p class="font-medium">{{ route.summary }}</p>
      <p v-if="route.description" class="text-sm leading-relaxed text-muted">
        {{ route.description }}
      </p>
    </header>

    <ScrollArea
      v-if="route.parameters.length"
      :label="$t('api.route.parametersOf', { path: route.path })"
    >
      <table class="w-full min-w-[36rem] text-left text-sm">
        <caption class="sr-only">
          {{
            $t('api.route.parametersOf', { path: route.path })
          }}
        </caption>
        <thead>
          <tr class="border-b border-line">
            <th scope="col" class="eyebrow py-2 pr-4 font-normal">
              {{ $t('api.route.parameter') }}
            </th>
            <th scope="col" class="eyebrow py-2 pr-4 font-normal">
              {{ $t('api.route.values') }}
            </th>
            <th scope="col" class="eyebrow py-2 font-normal">
              {{ $t('api.route.description') }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line">
          <tr v-for="param in route.parameters" :key="param.name">
            <td class="py-2.5 pr-4 align-top font-mono whitespace-nowrap">
              {{ param.name
              }}<span v-if="param.in === 'path'" class="text-yolk">*</span>
            </td>
            <td class="py-2.5 pr-4 align-top font-mono text-xs text-muted">
              {{ param.values }}
            </td>
            <td class="py-2.5 align-top text-shell/85">
              {{ param.description }}
            </td>
          </tr>
        </tbody>
      </table>
    </ScrollArea>

    <div v-if="route.example" class="space-y-3">
      <CodeBlock
        :code="route.example"
        :label="$t('api.route.exampleOf', { path: route.path })"
      />
      <a
        :href="route.exampleUrl"
        target="_blank"
        rel="noopener"
        class="link text-sm text-muted"
      >
        {{ $t('api.route.tryInBrowser') }}
      </a>
    </div>
  </article>
</template>
