import type { Themes, UploadImgEvent } from 'md-editor-v3'
import type { Component } from 'vue'

import type { MarkdownEditorSettings } from '../utils/editor-settings'
import type { MarkdownEditorDropdownItem } from './markdown-editor-dropdown-menu.models'
import type {
  BuiltinTool,
  EditorCommand,
  ToolbarContext,
  ToolbarEntry,
  ToolbarMenuItem,
  ToolbarPlugin,
  ToolbarPluginPlacement
} from './markdown-toolbar.models'

export interface MarkdownEditorProps {
  modelValue: string
  /** Altura da área de edição/preview (qualquer valor CSS). */
  height?: string
  /** Recebe as imagens coladas/arrastadas e devolve as URLs pelo callback. Sem ele, o md-editor
   * não insere imagens coladas. */
  onUploadImg?: UploadImgEvent
  theme?: Themes
  /** Tema visual do editor inteiro (edição, Notion e preview): `'editorial'` (padrão), `'claude'` ou
   * `'vscode'`. Os temas nativos do md-editor-v3 (`'default'`, `'github'`, `'vuepress'`, `'mk-cute'`,
   * `'smart-blue'`, `'cyanosis'`) continuam valendo e afetam só o preview. */
  previewTheme?: MarkdownEditorPreviewTheme
  /** Cor de destaque (qualquer cor CSS). Sem ela, vale a do tema. */
  accent?: string
  /** Opções do CodeMirror (quebra de linha, números de linha, Tab, tamanho da fonte). Mudanças são
   * aplicadas ao editor aberto. */
  editorSettings?: Partial<MarkdownEditorSettings>
  /** Idioma da UI: 'en-US' (padrão), 'pt-BR' ou 'zh-CN' (este só nos textos internos do md-editor-v3;
   * a toolbar cai em inglês). */
  language?: string
  placeholder?: string
  /** Abre imagens do preview num lightbox com zoom/arrastar. */
  imageLightbox?: boolean
  /** Botões ou dropdowns extras, adicionados num grupo próprio após os nativos. */
  toolbarButtons?: ToolbarEntry[]
  /** Plugins de toolbar (ver `plugins/`). */
  plugins?: ToolbarPlugin[]
  /** Onde ficam os botões dos plugins: `'menu'` (padrão) junta todos num menu "More tools" (⋯),
   * com os dropdowns como submenus; `'toolbar'` dá a cada plugin um grupo próprio na toolbar.
   * Cada plugin pode sobrepor isso com `placement`. */
  pluginsPlacement?: ToolbarPluginPlacement
  /** Itens extras no final do menu "Heading". */
  headingMenuItems?: ToolbarMenuItem[]
  /** Itens extras no final do menu "Insert". */
  insertMenuItems?: ToolbarMenuItem[]
  /** Ferramentas nativas a esconder (botões, menus inteiros ou itens de menu). */
  hideTools?: BuiltinTool[]
  /** Formatação com Prettier (Ctrl+Shift+F). O md-editor baixa o Prettier do CDN, então fica
   * desligado por padrão; ligue se tiver internet ou configure a instância (ver README). */
  prettier?: boolean
  /** Blocos ```echarts. Também baixa do CDN, desligado por padrão. */
  echarts?: boolean
  /** Modo atual (`v-model:mode`). Sem ela, o editor controla o próprio modo. */
  mode?: MarkdownEditorViewMode
  /** Modo ao abrir, quando não há preferência salva. */
  defaultMode?: MarkdownEditorViewMode
  /** Modos oferecidos ao usuário, na ordem. */
  modes?: MarkdownEditorViewMode[]
  /** Chave do localStorage onde ficam o modo e o "markdown puro" escolhidos pelo usuário.
   * `false` não guarda nada. */
  preferencesKey?: false | string
  /** Barra inferior com contagem, posição do cursor e status do salvamento. */
  statusBar?: boolean
  /** Comandos extras para a paleta (Ctrl+Shift+P). */
  commands?: EditorCommand[]
  /** Troca ou desliga atalhos pelo id do comando: `{ 'edit.selectNext': 'Mod-j', 'format.bold': false }`. */
  shortcuts?: Record<string, false | string | string[]>
  /** Identifica o documento aberto. Ao mudar, o pendente do anterior é salvo e o histórico de desfazer
   * recomeça. É também a chave do rascunho local. */
  documentId?: string
  /** Salva o conteúdo. Chamado pelo Ctrl+S, pelo botão, por `ref.save()` e pelo autosave; se devolver
   * uma Promise, o status acompanha (rejeitou = erro). */
  onSave?: (value: string, context: MarkdownEditorSaveContext) => unknown
  /** Liga o autosave (`true` usa os padrões). */
  autosave?: boolean | MarkdownEditorAutosaveOptions
  /** Guarda no navegador o texto ainda não salvo e oferece restaurar ao reabrir. Exige `documentId`. */
  draft?: boolean
}

export type MarkdownEditorSaveReason = 'autosave' | 'manual' | 'switch'

export interface MarkdownEditorSaveContext {
  reason: MarkdownEditorSaveReason
  documentId?: string
}

export interface MarkdownEditorAutosaveOptions {
  /** Pausa na digitação antes de salvar, em ms (padrão 1000). */
  delay?: number
  /** Tempo máximo sem salvar enquanto se digita sem parar, em ms (padrão 10000). */
  maxWait?: number
  /** Salva ao sair do editor (padrão `true`). */
  onBlur?: boolean
}

/** `idle`: nada foi alterado ainda. */
export type MarkdownEditorSaveStatus = 'dirty' | 'error' | 'idle' | 'saved' | 'saving'

export interface MarkdownEditorEmits {
  'update:modelValue': [value: string]
  'update:mode': [mode: MarkdownEditorViewMode]
  'save-status': [status: MarkdownEditorSaveStatus]
}

/** Métodos expostos via `ref`: o mesmo contexto passado às ações da toolbar. */
export type MarkdownEditorExpose = ToolbarContext

export const MARKDOWN_EDITOR_PREVIEW_THEMES = [
  'editorial',
  'claude',
  'vscode',
  'default',
  'github',
  'vuepress',
  'mk-cute',
  'smart-blue',
  'cyanosis'
] as const

export type MarkdownEditorPreviewTheme = (typeof MARKDOWN_EDITOR_PREVIEW_THEMES)[number]

/** Temas próprios: valem para o editor inteiro, em claro e escuro. */
export const MARKDOWN_EDITOR_THEMES = ['editorial', 'claude', 'vscode'] as const

/** `editor`: markdown que se renderiza enquanto você digita (com a opção de markdown puro);
 * `notion`: página limpa, menu `/` e blocos; `preview`: só leitura. */
export type MarkdownEditorViewMode = 'editor' | 'notion' | 'preview'

/** Entrada já resolvida da toolbar (nativa, extra ou de plugin), pronta para renderizar. */
export type MarkdownEditorToolbarEntry
  = | {
    kind: 'button'
    key: string
    title: string
    /** Tooltip com o atalho, quando há um. */
    hint?: string
    icon?: Component
    label?: string
    action: () => void
  }
  | {
    kind: 'menu'
    key: string
    title: string
    icon?: Component
    label?: string
    items: MarkdownEditorDropdownItem[]
  }
