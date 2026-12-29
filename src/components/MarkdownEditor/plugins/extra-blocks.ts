import { Highlighter, Keyboard, ListCollapse, SeparatorHorizontal } from '@lucide/vue'

import { bilingual } from '../utils/localize'
import { defineToolbarPlugin } from '../utils/toolbar'
import { block, text, wrap } from './helpers'

/** Exemplo de plugin sem botões: só acrescenta itens ao menu nativo "Insert". Usa HTML inline,
 * que o md-editor-v3 renderiza (como o `<u>` do sublinhado). */
export function extraBlocksPlugin() {
  return defineToolbarPlugin({
    name: 'extra-blocks',
    insertMenuItems: [
      {
        key: 'details',
        label: bilingual('Bloco recolhível', 'Collapsible block'),
        icon: ListCollapse,
        onSelect: ({ insert }) =>
          insert(
            wrap('\n<details>\n<summary>Detalhes</summary>\n\n', '\n\n</details>\n', 'conteúdo')
          )
      },
      {
        key: 'mark',
        label: bilingual('Marca-texto', 'Highlight'),
        icon: Highlighter,
        onSelect: ({ insert }) => insert(wrap('<mark>', '</mark>', 'destaque'))
      },
      {
        key: 'kbd',
        label: bilingual('Tecla', 'Key'),
        icon: Keyboard,
        onSelect: ({ insert }) => insert(wrap('<kbd>', '</kbd>', 'Ctrl'))
      },
      {
        key: 'hr',
        label: bilingual('Linha divisória', 'Divider'),
        icon: SeparatorHorizontal,
        onSelect: ({ insert }) => insert(text(block('---')))
      }
    ]
  })
}
