import { reactive, watch } from 'vue'

import type { MarkdownEditorViewMode } from '../models/markdown-editor.models'

export interface EditorPreferences {
  mode?: MarkdownEditorViewMode
  outline: boolean
  source: boolean
}

/** Última escolha do usuário (modo, markdown puro, sumário), no localStorage. Outros editores já
 * abertos na página não mudam junto: a preferência vale para os próximos. */
export function useEditorPreferences(key: () => false | string): EditorPreferences {
  const storageKey = () => (key() ? `mde:preferences:${key()}` : null)
  const preferences = reactive<EditorPreferences>({ mode: undefined, outline: false, source: false })
  const k = storageKey()
  try {
    const saved = k && JSON.parse(localStorage.getItem(k) ?? 'null') as null | Partial<EditorPreferences>
    if (saved) {
      if (['editor', 'notion', 'preview'].includes(saved.mode as string)) preferences.mode = saved.mode
      preferences.outline = saved.outline === true
      preferences.source = saved.source === true
    }
  } catch {
    // indisponível ou corrompido: valem os padrões
  }
  watch(preferences, (value) => {
    const target = storageKey()
    if (!target) return
    try {
      localStorage.setItem(target, JSON.stringify(value))
    } catch {
      // sem espaço ou bloqueado
    }
  })
  return preferences
}
