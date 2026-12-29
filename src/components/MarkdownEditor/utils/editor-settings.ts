import type { Extension } from '@codemirror/state'

import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'

/** Opções do CodeMirror que o `MarkdownEditor` aceita por instância (prop `editorSettings`). */
export interface MarkdownEditorSettings {
  /** Tamanho do texto da área de edição, em px. */
  fontSize: number
  /** Números de linha na lateral. */
  lineNumbers: boolean
  /** Mostra o diagrama ou a fórmula embaixo do markdown enquanto ele é editado (padrão: sim). */
  previewWhileEditing?: boolean
  /** Largura com que um caractere Tab é exibido, em espaços. */
  tabSize: number
  /** Quebra linhas longas em vez de rolar na horizontal. */
  wordWrap: boolean
}

export const DEFAULT_EDITOR_SETTINGS: MarkdownEditorSettings = {
  fontSize: 14,
  lineNumbers: true,
  previewWhileEditing: true,
  tabSize: 2,
  wordWrap: true
}

const compartments = {
  fontSize: new Compartment(),
  lineNumbers: new Compartment(),
  tabSize: new Compartment(),
  wordWrap: new Compartment()
}

const build = {
  fontSize: (s: MarkdownEditorSettings): Extension =>
    EditorView.theme({ '&': { '--mde-font-size': `${s.fontSize}px` } }),
  lineNumbers: (s: MarkdownEditorSettings): Extension => (s.lineNumbers ? lineNumbers() : []),
  tabSize: (s: MarkdownEditorSettings): Extension => EditorState.tabSize.of(s.tabSize),
  wordWrap: (s: MarkdownEditorSettings): Extension => (s.wordWrap ? EditorView.lineWrapping : [])
}

/** As extensões configuráveis, já dentro dos seus compartments (usado em `setup.ts`). */
export function settingsExtensions(s: MarkdownEditorSettings): { extension: Extension, type: string }[] {
  return (Object.keys(compartments) as (keyof typeof compartments)[]).map(key => ({
    type: `mde-${key}`,
    extension: compartments[key].of(build[key](s))
  }))
}

/** Aplica novas opções a um editor já montado. */
export function applyEditorSettings(view: EditorView, settings: MarkdownEditorSettings) {
  view.dispatch({
    effects: (Object.keys(compartments) as (keyof typeof compartments)[]).map(key =>
      compartments[key].reconfigure(build[key](settings))
    )
  })
}
