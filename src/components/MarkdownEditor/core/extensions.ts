import type { Extension } from '@codemirror/state'

import { autocompletion } from '@codemirror/autocomplete'
import { highlightSelectionMatches, search } from '@codemirror/search'
import { EditorState } from '@codemirror/state'
import { EditorView, rectangularSelection } from '@codemirror/view'

import type { EditorRuntime } from './runtime'

import { settingsExtensions } from '../utils/editor-settings'
import { getSearchPhrases } from '../utils/i18n'
import { themedHighlighting } from './highlight'
import { markdownSupport } from './language'
import { slashMenu } from './slash'

/** Tudo o que o editor acrescenta ao CodeMirror criado pelo md-editor. A ordem define a precedência:
 * vem antes das extensões originais, então os nossos atalhos ganham dos dele. */
export function baseExtensions(runtime: EditorRuntime): { extension: Extension, type: string }[] {
  const { compartments, initial } = runtime
  return [
    { type: 'mde-keymap', extension: compartments.keymap.of(initial.keymap) },
    { type: 'mde-slash', extension: slashMenu(runtime) },
    { type: 'mde-highlight', extension: themedHighlighting },
    { type: 'mde-markdown', extension: markdownSupport() },
    { type: 'mde-live', extension: compartments.live.of(initial.live) },
    { type: 'mde-plugins', extension: compartments.plugins.of(initial.plugins) },
    {
      type: 'mde-editing',
      extension: [
        // Vários cursores como no VS Code: Alt+clique adiciona, Shift+Alt+arrastar seleciona em coluna.
        EditorState.allowMultipleSelections.of(true),
        EditorView.clickAddsSelectionRange.of(event => event.altKey && !event.shiftKey),
        rectangularSelection({ eventFilter: event => event.altKey && event.shiftKey }),
        highlightSelectionMatches({ highlightWordAroundCursor: false, minSelectionLength: 2 }),
        search({ top: true }),
        // As sugestões nativas do md-editor (`!!! tipo`, `##`…) só com Ctrl+Espaço; no dia a dia é o menu `/`.
        autocompletion({ activateOnTyping: false }),
        EditorState.phrases.of(getSearchPhrases(runtime.state.language)),
        EditorView.contentAttributes.of({ spellcheck: 'true', autocorrect: 'on', autocapitalize: 'on', lang: runtime.state.language }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged || update.selectionSet || update.geometryChanged || update.focusChanged) runtime.onUpdate?.(update.view)
        })
      ]
    },
    ...settingsExtensions(runtime.state.settings)
  ]
}
