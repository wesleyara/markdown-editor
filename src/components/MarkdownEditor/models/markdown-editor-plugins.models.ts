/** Tipos das opções dos plugins de exemplo (`plugins/`). */
import type { Component } from 'vue'

import type { LocalizedText } from './markdown-toolbar.models'

export type CalloutType = 'danger' | 'info' | 'tip' | 'warn'

export interface MarkdownTemplate {
  key: string
  label: LocalizedText
  icon?: Component
  content: string
  /** `replace` troca todo o conteúdo; `insert` (padrão) insere no cursor. */
  mode?: 'insert' | 'replace'
}
