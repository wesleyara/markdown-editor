import { Copy } from '@lucide/vue'

import { copyText } from '../utils/clipboard'
import { bilingual } from '../utils/localize'
import { defineToolbarPlugin } from '../utils/toolbar'

/** Exemplo de botão simples que não mexe no texto: copia o markdown para a área de transferência. */
export function copyMarkdownPlugin(
  options: { onCopied?: () => void, onError?: (error: unknown) => void } = {}
) {
  return defineToolbarPlugin({
    name: 'copy-markdown',
    buttons: [
      {
        key: 'copy',
        title: bilingual('Copiar Markdown', 'Copy Markdown'),
        icon: Copy,
        onClick: async ({ getValue }) => {
          try {
            await copyText(getValue())
            options.onCopied?.()
          } catch (error) {
            options.onError?.(error)
          }
        }
      }
    ]
  })
}
