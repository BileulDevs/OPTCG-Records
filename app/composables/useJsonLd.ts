import type { MaybeRefOrGetter } from 'vue'

/** "<" is escaped so no value (a card name, say) can close the script element. */
export function useJsonLd(
  data: MaybeRefOrGetter<Record<string, unknown>>,
): void {
  useHead({
    script: [
      {
        type: 'application/ld+json',
        innerHTML: () =>
          JSON.stringify({
            '@context': 'https://schema.org',
            ...toValue(data),
          }).replace(/</g, '\\u003c'),
      },
    ],
  })
}
