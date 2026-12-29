import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type {
  MarkdownEditorAutosaveOptions, MarkdownEditorSaveContext, MarkdownEditorSaveReason, MarkdownEditorSaveStatus
} from '../models/markdown-editor.models'

export interface UseMarkdownSaveOptions {
  value: () => string
  documentId: () => string | undefined
  onSave: () => ((value: string, context: MarkdownEditorSaveContext) => unknown) | undefined
  autosave: () => boolean | MarkdownEditorAutosaveOptions | undefined
  onStatus?: (status: MarkdownEditorSaveStatus) => void
}

const RETRY_DELAYS = [2000, 5000, 15000]

/**
 * Salvamento do editor: um único caminho para Ctrl+S, botão, `ref.save()` e autosave.
 *
 * - nunca roda dois `onSave` ao mesmo tempo; o que mudou durante um salvamento entra no próximo;
 * - ao trocar de documento, o pendente do anterior é salvo com o id e o texto dele;
 * - no autosave, uma falha é tentada de novo com espera crescente, sem perder o texto.
 */
export function useMarkdownSave(options: UseMarkdownSaveOptions) {
  const status = ref<MarkdownEditorSaveStatus>('idle')
  const savedAt = ref<number | null>(null)
  /** Último texto que sabemos estar salvo. */
  let baseline = options.value()
  let documentId = options.documentId()
  let latest = baseline
  let running: Promise<boolean> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let dirtySince = 0
  let attempts = 0

  const auto = computed(() => {
    const value = options.autosave()
    if (!value || !options.onSave()) return null
    return { delay: 1000, maxWait: 10000, onBlur: true, ...(value === true ? {} : value) }
  })
  const isDirty = () => latest !== baseline

  function setStatus(next: MarkdownEditorSaveStatus) {
    if (status.value === next) return
    status.value = next
    options.onStatus?.(next)
  }

  function schedule(delay?: number) {
    clearTimeout(timer)
    if (!auto.value || !isDirty()) return
    const remaining = Math.max(0, auto.value.maxWait - (Date.now() - dirtySince))
    timer = setTimeout(() => void save('autosave'), delay ?? Math.min(auto.value.delay, remaining))
  }

  async function run(reason: MarkdownEditorSaveReason): Promise<boolean> {
    const handler = options.onSave()
    if (!handler) return false
    const value = latest
    const id = documentId
    setStatus('saving')
    try {
      await handler(value, { reason, documentId: id })
    } catch (error) {
      if (id !== documentId) return false
      setStatus('error')
      if (auto.value && attempts < RETRY_DELAYS.length) schedule(RETRY_DELAYS[attempts++])
      else if (!auto.value) console.error('[MarkdownEditor] onSave failed', error)
      return false
    }
    // O documento foi trocado enquanto salvava: o resultado é do anterior.
    if (id !== documentId) return true
    attempts = 0
    baseline = value
    savedAt.value = Date.now()
    if (isDirty()) {
      dirtySince = Date.now()
      setStatus('dirty')
      schedule()
    } else {
      setStatus('saved')
    }
    return true
  }

  async function save(reason: MarkdownEditorSaveReason = 'manual'): Promise<boolean> {
    clearTimeout(timer)
    while (running) await running
    if (!options.onSave() || !isDirty()) return false
    running = run(reason)
    try {
      return await running
    } finally {
      running = null
    }
  }

  /** Mudança feita no editor (digitação, toolbar, plugin). */
  function edited(value: string) {
    const wasDirty = isDirty()
    latest = value
    if (!isDirty()) {
      clearTimeout(timer)
      if (status.value !== 'saving') setStatus(savedAt.value ? 'saved' : 'idle')
      return
    }
    if (!wasDirty) dirtySince = Date.now()
    attempts = 0
    if (status.value !== 'saving') setStatus('dirty')
    schedule()
  }

  /** O app trocou o documento: descarrega o pendente do anterior e recomeça do novo. */
  function flushAndReset(nextId: string | undefined, value: string) {
    clearTimeout(timer)
    const handler = options.onSave()
    if (isDirty() && auto.value && handler) {
      const context = { reason: 'switch' as const, documentId }
      const pending = latest
      void (async () => {
        try {
          await handler(pending, context)
        } catch (error) {
          console.error('[MarkdownEditor] onSave failed while switching documents', error)
        }
      })()
    }
    documentId = nextId
    baseline = latest = value
    savedAt.value = null
    attempts = 0
    setStatus('idle')
  }

  watch([options.documentId, options.value], ([id, value]) => {
    if (id !== documentId) flushAndReset(id, value)
    // Texto trocado por fora (outra aba, sincronização): passa a ser o ponto de partida.
    else if (value !== latest) {
      clearTimeout(timer)
      baseline = latest = value
      setStatus(savedAt.value ? 'saved' : 'idle')
    }
  }, { flush: 'sync' })

  watch(auto, () => schedule())

  function onBlur() {
    if (auto.value?.onBlur && isDirty()) void save('autosave')
  }
  function onHidden() {
    if (document.visibilityState === 'hidden' && auto.value && isDirty()) void save('autosave')
  }
  function onBeforeUnload(event: BeforeUnloadEvent) {
    if (options.onSave() && isDirty()) event.preventDefault()
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('beforeunload', onBeforeUnload)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onHidden)
    window.removeEventListener('beforeunload', onBeforeUnload)
    clearTimeout(timer)
    if (auto.value && isDirty()) void save('autosave')
  })

  return { edited, isDirty, onBlur, save, savedAt, status }
}
