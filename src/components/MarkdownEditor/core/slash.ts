/** Detecção do menu `/`: abre ao digitar `/` no começo da linha ou depois de um espaço, acompanha o que
 * vem em seguida como busca e fecha quando o cursor sai dali. A lista em si é um componente Vue. */
import type { EditorState } from '@codemirror/state'

import { syntaxTree } from '@codemirror/language'
import { Prec } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'

import type { EditorRuntime } from './runtime'

const TRIGGER = /(?:^|\s)\/([\p{L}\p{N}][\p{L}\p{N} -]{0,30})?$/u

/** O trecho `/busca` antes do cursor, ou `null`. */
export function slashMatch(state: EditorState): { from: number, query: string, to: number } | null {
  const { empty, head } = state.selection.main
  if (!empty || state.selection.ranges.length > 1) return null
  const line = state.doc.lineAt(head)
  const match = TRIGGER.exec(state.sliceDoc(line.from, head))
  if (!match) return null
  for (let node = syntaxTree(state).resolveInner(head, -1); node.parent; node = node.parent) {
    if (/Code|Math/.test(node.name)) return null
  }
  const query = match[1] ?? ''
  return { from: head - query.length - 1, query, to: head }
}

export function slashMenu(runtime: EditorRuntime) {
  const { slash } = runtime
  return [
    EditorView.updateListener.of((update) => {
      if (!update.docChanged && !update.selectionSet) return
      const match = slashMatch(update.state)
      if (!match) {
        slash.open = false
        return
      }
      // Só abre quando o `/` acabou de ser digitado; passar o cursor por um `/` do texto não conta.
      let typed = false
      if (!slash.open && update.transactions.some(tr => tr.isUserEvent('input.type'))) {
        update.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
          if (fromB <= match.from && toB > match.from) typed = true
        })
      }
      if (!slash.open && !typed) return
      Object.assign(slash, match, { open: true })
    }),
    // Um `/` esquecido não deve deixar o menu aberto ao sair do editor.
    EditorView.domEventHandlers({ blur: () => { slash.open = false } }),
    // `stopPropagation` só vale quando a tecla foi tratada: o Esc fecha o menu, não o modal por baixo.
    Prec.highest(keymap.of(['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].map(key => ({
      key,
      run: () => slash.open && !!runtime.onSlashKey?.(key),
      stopPropagation: true
    }))))
  ]
}
