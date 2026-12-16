import type { Ref } from 'vue'

export interface MediaSize {
  /** Media query, widest first; the last one should be "all". */
  media: string
  size: number
}

/**
 * The server cannot know the screen: it renders the first (widest) size, and the browser
 * corrects it on mount.
 */
export function useMediaSize(sizes: MediaSize[]): Ref<number> {
  const size = ref(sizes[0]!.size)
  let queries: (MediaSize & { list: MediaQueryList })[] = []
  const update = () => {
    size.value = queries.find((q) => q.list.matches)?.size ?? sizes[0]!.size
  }
  onMounted(() => {
    queries = sizes.map((s) => ({ ...s, list: matchMedia(s.media) }))
    update()
    for (const q of queries) q.list.addEventListener('change', update)
  })
  onBeforeUnmount(() => {
    for (const q of queries) q.list.removeEventListener('change', update)
  })
  return size
}
