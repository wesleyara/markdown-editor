import { Smile, SmilePlus } from '@lucide/vue'

import type { LocalizedText } from '../models/markdown-toolbar.models'

import { mountDialog } from '../utils/mount-dialog'
import { bilingual, localize } from '../utils/localize'
import { defineToolbarPlugin } from '../utils/toolbar'
import EmojiPickerDialog from './EmojiPickerDialog.vue'
import { text } from './helpers'

const defaultEmojis = [
  { emoji: '✅', label: bilingual('Feito', 'Done') },
  { emoji: '🚧', label: bilingual('Em andamento', 'In progress') },
  { emoji: '⚠️', label: bilingual('Atenção', 'Warning') },
  { emoji: '❌', label: bilingual('Bloqueado', 'Blocked') },
  { emoji: '🐛', label: bilingual('Bug', 'Bug') },
  { emoji: '💡', label: bilingual('Ideia', 'Idea') },
  { emoji: '🚀', label: bilingual('Deploy', 'Deploy') },
  { emoji: '👀', label: bilingual('Revisar', 'Review') },
  { emoji: '🔴', label: bilingual('Prioridade alta', 'High priority') },
  { emoji: '🟡', label: bilingual('Prioridade média', 'Medium priority') },
  { emoji: '🟢', label: bilingual('Prioridade baixa', 'Low priority') }
]

/** Emojis: o menu "Inserir" ganha o item "Emoji…" (seletor com abas por categoria e busca) e o menu
 * próprio mantém os atalhos de status e prioridade; a lista dos atalhos vem por opção. */
export function emojiPlugin(options: { emojis?: Array<{ emoji: string, label: LocalizedText }> } = {}) {
  const emojis = options.emojis ?? defaultEmojis

  return defineToolbarPlugin({
    name: 'emoji',
    insertMenuItems: [
      {
        key: 'picker',
        label: 'Emoji…',
        icon: SmilePlus,
        onSelect: ({ insert, getTheme }) =>
          mountDialog(EmojiPickerDialog, {
            theme: getTheme(),
            onPick: (emoji: string) => insert(text(emoji))
          })
      }
    ],
    buttons: [
      {
        key: 'menu',
        title: 'Emoji',
        icon: Smile,
        items: emojis.map(({ emoji, label }) => ({
          key: emoji,
          label: language => `${emoji}  ${localize(label, language)}`,
          onSelect: ({ insert }) => insert(text(`${emoji} `))
        }))
      }
    ]
  })
}
