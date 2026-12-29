/** Estado de cada editor que precisa ser visto de fora do componente: pelas extensões do CodeMirror
 * (criadas pelo md-editor a partir do `editorId`) e pelas regras do markdown-it. */
import type { EditorView } from '@codemirror/view'

import { Compartment, type Extension } from '@codemirror/state'
import { shallowReactive } from 'vue'

import type { ToolbarContext, ToolbarPlugin } from '../models/markdown-toolbar.models'
import type { EditorAppearance } from '../utils/appearance'
import type { MarkdownEditorSettings } from '../utils/editor-settings'

import { DEFAULT_EDITOR_SETTINGS } from '../utils/editor-settings'

export type LiveMode = 'live' | 'notion' | 'source'

export interface SlashState {
  open: boolean
  query: string
  /** Início do `/` e posição do cursor. */
  from: number
  to: number
}

export interface CodeMenuState {
  /** Botão do cabeçalho que abriu a lista; `null` = fechada. */
  anchor: HTMLElement | null
  /** Posição da linha de abertura do bloco. */
  from: number
  language: string
}

export interface RuntimeState extends EditorAppearance {
  language: string
  plugins: ToolbarPlugin[]
  settings: MarkdownEditorSettings
}

export interface EditorRuntime {
  id: string
  state: RuntimeState
  slash: SlashState
  /** Seletor de linguagem do bloco de código. */
  codeMenu: CodeMenuState
  /** Preenchidos pelo componente. */
  ctx?: ToolbarContext
  /** Tecla com o menu `/` aberto; `true` = tratada. */
  onSlashKey?: (key: string) => boolean
  /** Abre o editor visual do bloco clicado; `false` = mostrar o markdown. */
  editBlock?: (view: EditorView, block: { from: number, kind: string, source: string, to: number }) => boolean
  onUpdate?: (view: EditorView) => void
  /** Extensões iniciais, na ordem dos compartments abaixo. */
  initial: { keymap: Extension, live: Extension, plugins: Extension }
  compartments: { keymap: Compartment, live: Compartment, plugins: Compartment }
}

/** Ids derivados (preview, blocos) usam `<id>__sufixo` e enxergam o mesmo runtime. */
const SEPARATOR = '__'
export const derivedId = (id: string, suffix: string) => `${id}${SEPARATOR}${suffix}`

const runtimes = new Map<string, EditorRuntime>()
let globalPlugins: ToolbarPlugin[] = []

export const setGlobalPlugins = (plugins: ToolbarPlugin[]) => {
  globalPlugins = plugins
}
export const getGlobalPlugins = () => globalPlugins

export function createRuntime(id: string, state: Partial<RuntimeState> = {}): EditorRuntime {
  const runtime: EditorRuntime = {
    id,
    state: shallowReactive({
      language: 'en-US', plugins: [], previewTheme: 'editorial', settings: DEFAULT_EDITOR_SETTINGS, theme: 'light', ...state
    }),
    slash: shallowReactive({ open: false, query: '', from: 0, to: 0 }),
    codeMenu: shallowReactive({ anchor: null, from: 0, language: '' }),
    initial: { keymap: [], live: [], plugins: [] },
    compartments: { keymap: new Compartment(), live: new Compartment(), plugins: new Compartment() }
  }
  runtimes.set(id, runtime)
  return runtime
}

export const getRuntime = (editorId: string) => runtimes.get(editorId.split(SEPARATOR)[0]!)
export const removeRuntime = (id: string) => runtimes.delete(id)
