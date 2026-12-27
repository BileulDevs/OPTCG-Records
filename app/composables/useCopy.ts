const SHOWN_MS = 1800

/** Copies a text. `copied` holds its name for a moment; `refused`, a text the browser refused. */
export function useCopy() {
  const copied = ref('')
  const refused = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  function show(name: string) {
    clearTimeout(timer)
    copied.value = name
    timer = setTimeout(() => (copied.value = ''), SHOWN_MS)
  }
  async function copy(name: string, text: string) {
    refused.value = ''
    try {
      await navigator.clipboard.writeText(text)
      show(name)
    } catch {
      // Insecure context or permission refused: the page shows the text, to copy by hand.
      refused.value = text
    }
  }
  onBeforeUnmount(() => clearTimeout(timer))
  return { copied, refused, copy, show }
}
