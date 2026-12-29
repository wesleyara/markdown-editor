import type { Themes } from 'md-editor-v3'

import { shallowRef } from 'vue'

export interface EditorAppearance {
  accent?: string
  previewTheme: string
  theme: Themes
}

/** Aparência do último editor usado. Os diálogos abertos por plugins vivem fora da árvore dele e leem
 * daqui para sair com o mesmo tema e a mesma cor de destaque. */
export const activeAppearance = shallowRef<EditorAppearance>({ previewTheme: 'editorial', theme: 'light' })

const OWN_THEMES = ['editorial', 'claude', 'vscode']

/** Classes, atributos e variáveis que aplicam uma aparência à raiz de um editor, visualização ou diálogo. */
export function appearanceAttrs(a: EditorAppearance) {
  const own = OWN_THEMES.includes(a.previewTheme)
  return {
    'class': { 'mde-dark': a.theme === 'dark', 'mde-styled': own },
    'data-mde-theme': own ? a.previewTheme : 'editorial',
    'style': a.accent ? { '--mde-accent': a.accent } : undefined
  }
}

/** Tema aceito pelo md-editor: os nossos usam o `default` dele como base. */
export const nativePreviewTheme = (previewTheme: string) =>
  OWN_THEMES.includes(previewTheme) ? 'default' : previewTheme

/** Aparência para um diálogo aberto fora do editor: a do último editor usado, no claro/escuro pedido. */
export const dialogAttrs = (theme: Themes) => appearanceAttrs({ ...activeAppearance.value, theme })
