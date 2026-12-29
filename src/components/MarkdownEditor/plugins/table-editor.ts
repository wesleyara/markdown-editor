import { Table } from '@lucide/vue'

import type { ToolbarContext } from '../models/markdown-toolbar.models'

import { getMessages } from '../utils/i18n'
import { mountDialog } from '../utils/mount-dialog'
import { bilingual } from '../utils/localize'
import { defineToolbarPlugin } from '../utils/toolbar'
import { insertBlock } from './helpers'
import TableEditorDialog from './TableEditorDialog.vue'

/** Troca o item "Tabela" do menu Inserir por um editor visual: escolhe colunas/linhas, preenche as
 * células e insere a tabela pronta. Clicar numa tabela renderizada abre o mesmo editor com ela. */
export function tableEditorPlugin() {
  const open = (ctx: ToolbarContext, onInsert: (markdown: string) => void, source?: string) =>
    mountDialog(TableEditorDialog, {
      theme: ctx.getTheme(),
      messages: getMessages(ctx.getLanguage()),
      source,
      onInsert
    })

  return defineToolbarPlugin({
    name: 'table-editor',
    hideTools: ['table'],
    blockEditors: {
      Table: (ctx, block) => open(ctx, block.replace, block.source)
    },
    insertMenuItems: [
      {
        key: 'table',
        label: bilingual('Tabela', 'Table'),
        icon: Table,
        onSelect: ctx => open(ctx, markdown => insertBlock(ctx, markdown))
      }
    ]
  })
}
