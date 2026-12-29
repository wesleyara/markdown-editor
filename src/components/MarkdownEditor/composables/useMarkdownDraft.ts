import { onBeforeUnmount, shallowRef, watch } from 'vue'

export interface MarkdownDraft { value: string, at: number }

const PREFIX = 'mde:draft:'
const DELAY = 400

/** Rascunho local: o texto ainda não salvo fica no navegador e é oferecido ao reabrir o documento.
 * Sem localStorage (modo privado, cota cheia) o editor segue funcionando, só sem o rascunho. */
export function useMarkdownDraft(options: {
  enabled: () => boolean
  documentId: () => string | undefined
  value: () => string
}) {
  const found = shallowRef<MarkdownDraft | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: (() => void) | undefined
  const key = () => (options.enabled() && options.documentId() ? PREFIX + options.documentId() : null)

  function flush() {
    clearTimeout(timer)
    pending?.()
    pending = undefined
  }

  function load() {
    found.value = null
    const k = key()
    if (!k) return
    try {
      const draft = JSON.parse(localStorage.getItem(k) ?? 'null') as MarkdownDraft | null
      if (typeof draft?.value !== 'string') return
      if (draft.value === options.value()) localStorage.removeItem(k)
      else found.value = draft
    } catch {
      // indisponível ou corrompido: segue sem rascunho
    }
  }

  function store(value: string) {
    const k = key()
    if (!k) return
    clearTimeout(timer)
    pending = () => {
      try {
        localStorage.setItem(k, JSON.stringify({ value, at: Date.now() } satisfies MarkdownDraft))
      } catch {
        // cota cheia ou bloqueado: não atrapalha a edição
      }
    }
    timer = setTimeout(flush, DELAY)
  }

  function clear() {
    clearTimeout(timer)
    pending = undefined
    found.value = null
    const k = key()
    if (!k) return
    try {
      localStorage.removeItem(k)
    } catch {
      // idem
    }
  }

  // `sync`: o rascunho pendente do documento anterior é gravado antes de a chave mudar de vez.
  watch([options.documentId, options.enabled], () => {
    flush()
    load()
  }, { flush: 'sync', immediate: true })
  onBeforeUnmount(flush)

  return { clear, found, store }
}
